#!/usr/bin/env node
// Reads walkthrough.json and writes, next to it:
//   walkthrough.svg        the one animated loop (the README shows it)
//   step-1.svg ... step-N.svg   one still per move: the end state of that move
//   readme-picture.html   the picture and the link line, as the README holds them (absolute addresses at the release tag)
//   readme-stills.html    the fold-out of the five stills, as the README holds it
//   preview.html           with --preview: the page as the README shows it (not committed)
//   preview/light, preview/dark   with --scheme: the same files with one colour scheme forced (not committed)
// No dependency, no network, no date, no random id: two runs are byte-identical.
// Flags: none writes the committed files; --check also requires both README blocks to sit, word for word, in ../../README.md
// (nothing is written); --preview writes preview.html; --scheme=light|dark writes the forced-scheme copies into preview/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const checkReadme = args.includes('--check');
const preview = args.includes('--preview');
const scheme = (args.find((a) => a.startsWith('--scheme=')) || '').slice(9);
const bad = (where, msg) => { throw new Error(`walkthrough.json, ${where}: ${msg}`); };
const num = (v) => String(Math.round(v * 1000) / 1000);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const data = JSON.parse(readFileSync(path.join(here, 'walkthrough.json'), 'utf8'));
const { layout: L, sizes: SZ, timing: TM, moves } = data;
const N = moves.length, last = N - 1;
const KINDS = new Set(['given', 'when', 'then', 'pass', 'fail', 'fg', 'muted', 'code']);
const MOVE_KINDS = new Set(['stack', 'interview', 'scenario', 'binding', 'lanes']);

// Which entries of `timing` are holds and which are movement (a fade or a slide, about 0.8 s; codeFade is the quick fade of the step code).
const MOVEMENT = ['fade', 'loopFade', 'plainOut', 'travelAt', 'travel', 'furnitureGap', 'keywordStep', 'slide', 'overlap', 'bindAt', 'codeFade'];
const HOLDS = ['captionGap', 'bindStep', 'bindCaptionGap'];
for (const k of [...MOVEMENT, ...HOLDS]) if (typeof TM[k] !== 'number') bad(`timing.${k}`, 'missing');
for (const k of ['fade', 'travel', 'loopFade', 'plainOut']) if (TM[k] < 0.6 || TM[k] > 1.0) bad(`timing.${k}`, 'a transition must last about 0.8 seconds (0.6 to 1.0)');
for (const [name, s] of Object.entries(SZ)) if (s.font < 14) bad(`sizes.${name}`, 'font under 14 px');
moves.forEach((m, i) => {
  if (!MOVE_KINDS.has(m.kind)) bad(`move ${i + 1} "${m.id}"`, `unknown kind "${m.kind}"`);
  if (typeof m.stillCaption !== 'string' || !m.stillCaption) bad(`move ${i + 1} "${m.id}"`, 'needs a stillCaption (the one line shown above its still)');
  if (/[^\x20-\x7e]/.test(m.stillCaption)) bad(`move ${i + 1} "${m.id}"`, 'non-ASCII character in the stillCaption');
});
if (N < 2) bad('moves', 'at least two moves');

const M = L.margin, W = L.width, H = L.height, limit = W - M, dy = L.shiftY || 0;
const rowY = (r) => L.top + r * L.rowHeight + dy;
const SC = L.scenario, scx = M + SC.col * SZ.body.cell, stepY = (n) => SC.y0 + dy + SC.stepDy + n * SC.stepPitch;
const cw = (W - 2 * M) / N, ulw = 128;
const cellOf = (size, where) => { if (!SZ[size]) bad(where, `unknown size "${size}"`); return SZ[size].cell; };
const base = (size) => size || 'body';

// text placement on a character grid
function place(where, segs, x0, cell, lim = limit) {
  let col = 0; const out = [];
  for (const s of segs) {
    if (typeof s.t !== 'string') bad(where, 'segment without text');
    if (s.k && !KINDS.has(s.k)) bad(where, `unknown kind "${s.k}"`);
    if (/[^\x20-\x7e]/.test(s.t)) bad(where, `non-ASCII character in "${s.t}"`);
    const body = s.t.trim(), lead = s.t.length - s.t.trimStart().length;
    col += lead;
    if (body) {
      if (/ {2}/.test(body)) bad(where, `double space in "${body}"`);
      out.push({ ...s, t: body, col, x: x0 + col * cell }); col += body.length;
    }
    col += s.t.length - lead - body.length;
  }
  if (x0 + col * cell > lim + 0.01) bad(where, `line is ${col} characters, ${num(x0 + col * cell - lim)} px past the panel edge`);
  return out;
}
function textSvg(seg, y, size) {
  const c = SZ[size].cell;
  const cls = (size === 'small' ? 's' : 'b') + ' ' + (seg.k || 'fg') + (seg.bold ? ' w' : '');
  return `<text x="${num(seg.x)}" y="${num(y)}" class="${cls}" textLength="${num(seg.t.length * c)}" lengthAdjust="spacingAndGlyphs">${esc(seg.t)}</text>`;
}

// One pass over the data: the elements, each with its times and the moves in which it is shown.
function compose() {
  const sc = (x) => x, f = 1;
  const holds = moves.map((m, i) => { if (!(sc(m.hold) >= 4)) bad(`move ${i + 1} "${m.id}"`, `hold ${num(sc(m.hold))} s is under 4 seconds`); return sc(m.hold); });
  const S = []; let T = 0;
  holds.forEach((h) => { S.push(T); T += h; });
  const OUT = (i) => (i >= last ? [T - TM.loopFade, T] : [S[i + 1] - TM.fade + TM.overlap, S[i + 1] + TM.overlap]);
  const els = []; // paint order
  let where = '';
  // a: time the element starts to appear; out: [start, end] of its fade out; vis: the moves whose still shows it; tf: still-only transforms by move
  function add(inner, a, out, vis, o = {}) {
    if (a + (o.fade ?? TM.fade) > out[0] + 0.01) bad(where, `an element appears at ${num(a)} s and is not fully there before its move starts to fade out at ${num(out[0])} s ; shorten its "at" or lengthen the hold`);
    els.push({ inner, a, out, vis, fade: o.fade ?? TM.fade, tf: o.tf || {}, tracks: o.tracks || {} });
  }
  const phrases = new Map();
  let interviewIdx = -1;
  const reading = []; // for the pacing report: { move, group, at, chars }
  const rd = (move, group, at, chars) => reading.push({ move, group, at, chars });

  moves.forEach((m, i) => {
    where = `move ${i + 1} "${m.id}"`;
    const out = OUT(i);

    if (m.kind === 'stack') {
      m.items.forEach((it, n) => {
        const w = `${where}, item ${n + 1}`; const size = base(it.size); cellOf(size, w);
        const segs = place(w, it.segs, M + (it.col || 0) * SZ[size].cell, SZ[size].cell);
        for (const s of segs) add(textSvg(s, rowY(it.row), size), S[i] + sc(s.at ?? it.at ?? 0), out, [i]);
        rd(i, 'main', it.segs[0].at ?? it.at ?? 0, it.segs.reduce((q, s) => q + s.t.length, 0));
      });
    }

    if (m.kind === 'interview') {
      interviewIdx = i;
      m.lines.forEach((ln, n) => {
        const w = `${where}, line ${n + 1}`; const cb = SZ.body.cell;
        const segs = place(w, ln.segs, M + (ln.col || 0) * cb, cb);
        rd(i, 'main', ln.at || 0, ln.segs.reduce((q, s) => q + s.t.length, 0));
        for (const s of segs) {
          const a = S[i] + sc(ln.at || 0);
          if (s.id) {
            if (phrases.has(s.id)) bad(w, `phrase "${s.id}" appears twice`);
            if (!s.k || s.k === 'fg' || s.k === 'muted') bad(w, `phrase "${s.id}" has no colour`);
            phrases.set(s.id, { t: s.t, k: s.k, x: s.x, y: rowY(ln.row), a, used: false, move: i });
          } else {
            const o2 = S[i + 1] ?? out[1];
            add(textSvg(s, rowY(ln.row), 'body'), a, [o2, o2 + TM.plainOut], [i]);
          }
        }
      });
    }

    if (m.kind === 'scenario') {
      const cb = SZ.body.cell, bound = moves[i + 1] && moves[i + 1].kind === 'binding';
      const o2 = OUT(bound ? i + 1 : i), vis = bound ? [i, i + 1] : [i];
      const furn = S[i] + TM.travelAt + TM.travel + TM.furnitureGap;
      const travStart = S[i] + TM.travelAt;
      const tseg = place(`${where}, title`, [{ t: 'Scenario:', bold: true }, { t: m.title.replace(/^Scenario:/, '') }], scx, cb);
      add(tseg.map((s) => textSvg(s, SC.y0 + dy, 'body')).join(''), furn, o2, vis);
      m.steps.forEach((st, n) => {
        const w = `${where}, step ${n + 1} "${st.text}"`; const y = stepY(n);
        const pos = place(w, [{ t: st.kw, k: st.k, bold: true }], scx + 2 * cb, cb);
        add(textSvg(pos[0], y, 'body'), furn + n * TM.keywordStep, o2, vis);
        const px = scx + 8 * cb;
        const ph = place(w, [{ t: st.text, k: st.k }], px, cb)[0];
        if (st.id) {
          const p = phrases.get(st.id);
          if (!p) bad(w, `phrase "${st.id}" is marked to travel but is not in the interview`);
          if (p.t !== st.text) bad(w, `phrase "${st.id}" reads "${p.t}" in the interview but "${st.text}" in the scenario, letter for letter they must match`);
          if (p.k !== st.k) bad(w, `phrase "${st.id}" is "${p.k}" in the interview but "${st.k}" in the scenario`);
          p.used = true;
          const ddx = p.x - px, ddy = p.y - y;
          const from = `translate(${num(ddx)}px,${num(ddy)}px)`;
          add(textSvg(ph, y, 'body'), p.a, o2, [p.move, ...vis], {
            tracks: { transform: [[p.a, from], [travStart, from], [travStart + TM.travel, 'translate(0px,0px)']] },
            tf: { [p.move]: `translate(${num(ddx)} ${num(ddy)})` },
          });
        } else {
          add(textSvg(ph, y, 'body'), furn + n * TM.keywordStep, o2, vis);
        }
      });
      for (const [id, p] of phrases) if (!p.used) bad(`move ${interviewIdx + 1} interview`, `phrase "${id}" ("${p.t}") is marked to travel but no scenario step has it`);
      const capAt = furn + (m.steps.length - 1) * TM.keywordStep + TM.fade + sc(TM.captionGap);
      add(m.caption.split('\n').map((line, q) => textSvg(place(`${where}, caption line ${q + 1}`, [{ t: line, k: 'muted' }], scx, cb)[0], SC.captionY + dy + q * SC.captionPitch, 'body')).join(''), capAt, OUT(i), [i]);
      rd(i, 'main', (capAt - S[i]) / f, m.caption.replace(/\n/g, ' ').length);
    }

    if (m.kind === 'binding') {
      const prev = moves[i - 1];
      if (!prev || prev.kind !== 'scenario') bad(where, 'a binding must follow the scenario');
      if (m.code.length !== prev.steps.length) bad(where, 'one line of code for each scenario step');
      const cs = SZ.small.cell;
      m.code.forEach((c, n) => {
        // a line break in the data ("\n") ends the pattern line; the arrow function goes on the next line
        const w = `${where}, code line ${n + 1}`, st = prev.steps[n], pat = '/^' + st.text + '$/', parts = c.split('\n'), idx = parts[0].indexOf(pat);
        if (parts.length !== 2) bad(w, 'the code must be two lines: the pattern, a line break, the arrow function');
        if (idx < 0) bad(w, `the pattern ${pat} (from the scenario step) is not in the first line`);
        const segs = place(w, [{ t: parts[0].slice(0, idx + 2), k: 'code' }, { t: st.text, k: st.k }, { t: parts[0].slice(idx + 2 + st.text.length), k: 'code' }], scx + 8 * SZ.body.cell, cs);
        const seg2 = place(w, [{ t: parts[1], k: 'code' }], scx + 8 * SZ.body.cell, cs);
        add(segs.map((s) => textSvg(s, stepY(n) + SC.codeDy, 'small')).join('') + seg2.map((s) => textSvg(s, stepY(n) + SC.codeDy + SC.codePitch, 'small')).join(''), S[i] + TM.bindAt + n * TM.bindStep, out, [i], { fade: TM.codeFade });
      });
      // the caption is the point of this move: a main line (body size, plain weight, the text colour); the code stays smaller and lighter
      const cap = place(`${where}, caption`, [{ t: m.caption, k: 'fg' }], scx, SZ.body.cell);
      const capAt = S[i] + TM.bindAt + (m.code.length - 1) * TM.bindStep + TM.codeFade + TM.bindCaptionGap;
      add(textSvg(cap[0], SC.bindCaptionY + dy, 'body'), capAt, out, [i]);
      rd(i, 'main', capAt - S[i], 0); // 0 characters: the owner set this caption's hold (about 5 s), the pacing rule does not apply
    }

    if (m.kind === 'lanes') {
      const LN = L.lanes, cs = SZ.body.cell, cb = SZ.body.cell;
      m.beat.lines.forEach((ln, n) => {
        const placed = place(`${where}, beat line ${n + 1}`, ln.segs, M, cb);
        add(placed.map((s) => textSvg(s, LN.beatY + n * LN.beatPitch, 'body')).join(''), S[i] + sc(ln.at), out, [i]);
        rd(i, 'beat', ln.at, ln.segs.reduce((q, s) => q + s.t.length, 0));
      });
      m.lanes.forEach((ln, n) => {
        const lx = LN.x[n], x0 = lx + LN.pad;
        add(`<rect class="lane" x="${lx}" y="${LN.y}" width="${LN.w}" height="${LN.h}" rx="6"/>`, S[i] + sc(ln.at) - 0.2, out, [i]);
        const lim = lx + LN.w - LN.pad;
        const put = (w, segs, row, at, title) => {
          const placed = place(w, segs, x0, cs, lim);
          const y = LN.y + (title ? LN.titleDy : LN.bodyDy + row * LN.rowH);
          const rule = title ? `<line class="sep" x1="${x0}" y1="${LN.y + LN.ruleDy + LN.titleDy}" x2="${lim}" y2="${LN.y + LN.ruleDy + LN.titleDy}"/>` : '';
          add(placed.map((s) => textSvg(s, y, 'body')).join('') + rule, S[i] + sc(at), out, [i]);
        };
        // rows are in lines from the first line under the title; both lanes share the row starts, so they read across
        put(`${where}, lane "${ln.title}", title`, [{ t: ln.title, bold: true, k: 'muted' }], 0, ln.at, true);
        ln.items.forEach((it, k) => {
          put(`${where}, lane "${ln.title}", item ${k + 1}`, it.segs, it.row, it.at);
          rd(i, 'lane' + n, it.at, it.segs.reduce((q, s) => q + s.t.length, 0));
        });
      });
      const cl = place(`${where}, closing`, m.closing.segs, 0, cb, W);
      const tw = cl[cl.length - 1].x + cl[cl.length - 1].t.length * cb;
      const cx = (W - tw) / 2;
      const cl2 = cl.map((s) => ({ ...s, x: s.x + cx }));
      add(`<rect class="lane" x="${M}" y="${LN.closingY}" width="${W - 2 * M}" height="${LN.closingH}" rx="6"/>` + cl2.map((s) => textSvg(s, LN.closingY + 26, 'body')).join(''), S[i] + sc(m.closing.at), out, [i]);
      rd(i, 'lane1', m.closing.at, cl.reduce((q, s) => q + s.t.length, 0));
    }
  });
  return { S, T, els, OUT, reading, holds };
}

// ---- the shared parts: strip, css
const labelX = (j) => { const c = SZ[L.stripLabelSize].cell; return M + j * cw + (cw - moves[j].label.length * c) / 2; };
const labelCls = (j, on) => `${L.stripLabelSize === 'small' ? 's' : 'b'} lb${on ? ' on' : ''}`;
const ulx = (j) => j * cw;
const ulRect = (extra) => `<rect class="ul"${extra} x="${num(M + (cw - ulw) / 2)}" y="40" width="${ulw}" height="3" rx="1.5"/>`;
const sepLine = `<line class="sep" x1="${M}" y1="52" x2="${W - M}" y2="52"/>`;
const light = '--bg:#f6f8fa;--bg2:#ffffff;--border:#d0d7de;--fg:#1f2328;--muted:#59636e;--code:#3b434b;--given:#0969da;--when:#b35900;--then:#8250df;--pass:#1a7f37;--fail:#cf222e';
const dark = '--bg:#161b22;--bg2:#0d1117;--border:#30363d;--fg:#e6edf3;--muted:#9198a1;--code:#b6c0cb;--given:#58a6ff;--when:#ffa657;--then:#d2a8ff;--pass:#3fb950;--fail:#ff7b72';
const vars = scheme === 'dark' ? `:root{${dark}}` : scheme === 'light' ? `:root{${light}}` : `:root{${light}}@media (prefers-color-scheme:dark){:root{${dark}}}`;
const cssBase = vars
  + 'text{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;fill:var(--fg)}'
  + `.b{font-size:${SZ.body.font}px}.s{font-size:${SZ.small.font}px}.w{font-weight:700}`
  + '.given{fill:var(--given)}.when{fill:var(--when)}.then{fill:var(--then)}.pass{fill:var(--pass)}.fail{fill:var(--fail)}.muted{fill:var(--muted)}.code{fill:var(--code)}.fg{fill:var(--fg)}'
  + '.panel{fill:var(--bg);stroke:var(--border)}.lane{fill:var(--bg2);stroke:var(--border)}.sep{stroke:var(--border)}.ul{fill:var(--fg)}.pg{fill:var(--muted);transform-box:fill-box;transform-origin:0 50%}';
const svgOpen = (title, desc) => `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`
  + `<title>${esc(title)}</title><desc>${esc(desc)}</desc>`;
const panel = `<rect class="panel" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="8"/>`;
const check = (svg, name) => { if (/[^\x00-\x7f]/.test(svg)) throw new Error(`${name} holds a character outside ASCII`); return svg; };

// ---- the animated loop
function loop() {
  const { S, T, els, OUT } = compose();
  const kfs = new Map();
  const pct = (t) => num((t / T) * 100) + '%';
  function keyframes(tracks) {
    const byTime = new Map();
    for (const [prop, pts0] of Object.entries(tracks)) {
      const pts = pts0.slice().sort((a, b) => a[0] - b[0]);
      if (pts[0][0] > 0) pts.unshift([0, pts[0][1]]);
      if (pts[pts.length - 1][0] < T) pts.push([T, pts[pts.length - 1][1]]);
      for (const [t, v] of pts) { const k = num(t); byTime.set(k, { ...(byTime.get(k) || {}), [prop]: v }); }
    }
    const body = [...byTime.entries()].sort((a, b) => a[0] - b[0])
      .map(([t, p]) => `${pct(+t)}{${Object.entries(p).map(([k, v]) => `${k}:${v}`).join(';')}}`).join('');
    if (!kfs.has(body)) kfs.set(body, 'k' + kfs.size);
    return kfs.get(body);
  }
  // an element that starts the loop at time 0 starts half visible, so the loop does not stall on an empty panel
  const fadeTrack = (a, out, fd) => (a === 0 ? [[0, 0.5], [fd / 2, 1], [out[0], 1], [out[1], 0]] : [[a, 0], [a + fd, 1], [out[0], 1], [out[1], 0]]);
  const body = els.map((e) => {
    const name = keyframes({ opacity: fadeTrack(e.a, e.out, e.fade), ...e.tracks });
    return `<g class="e${e.vis.includes(last) ? ' end' : ''}" style="animation-name:${name}">${e.inner}</g>`;
  });

  const strip = [];
  moves.forEach((m, j) => {
    const c = SZ[L.stripLabelSize].cell, len = m.label.length, sl = TM.slide;
    const pts = j === 0 ? [[0, 1], [S[1] - sl, 1], [S[1] + sl, 0.55], [T - TM.loopFade, 0.55], [T, 1]]
      : [[0, 0.55], [S[j] - sl, 0.55], [S[j] + sl, 1], ...(j < last ? [[S[j + 1] - sl, 1], [S[j + 1] + sl, 0.55]] : [[T - TM.loopFade, 1], [T, 0.55]])];
    const name = keyframes({ opacity: pts });
    strip.push(`<text x="${num(labelX(j))}" y="${L.stripY}" class="${labelCls(j, j === last)}" style="animation-name:${name}" textLength="${num(len * c)}" lengthAdjust="spacingAndGlyphs">${esc(m.label)}</text>`);
  });
  const ulPts = [[0, 'translateX(0px)']];
  for (let j = 1; j < N; j++) ulPts.push([S[j] - TM.slide, `translateX(${num(ulx(j - 1))}px)`], [S[j] + TM.slide, `translateX(${num(ulx(j))}px)`]);
  // the marker stays at the last label to the end of the loop and fades out with the panel; the jump back to the first label happens at the wrap, hidden
  // (opacity 0), and the marker fades in with the first move. It never travels while visible.
  ulPts.push([T, `translateX(${num(ulx(last))}px)`]);
  const markOp = [[0, 0], [TM.fade, 1], [T - TM.loopFade, 1], [T, 0]];
  strip.push(ulRect(` style="animation-name:${keyframes({ transform: ulPts, opacity: markOp })}"`));
  strip.push(sepLine);
  // the progress line: grows through each move's hold, reaches its end when the move ends, starts again with the next
  const pgPts = [];
  for (let j = 0; j < N; j++) pgPts.push([S[j], 'scaleX(0)'], [(j < last ? S[j + 1] : T) - 0.02, 'scaleX(1)']);
  strip.push(`<rect class="pg" style="animation-name:${keyframes({ transform: pgPts, opacity: markOp })}" x="${M}" y="51" width="${W - 2 * M}" height="2"/>`);

  const reduced = '.e,.lb,.ul,.pg{animation:none}.e{opacity:0}.e.end{opacity:1}.lb{opacity:.55}.lb.on{opacity:1}.pg{display:none}'
    + `.ul{transform:translateX(${num(ulx(last))}px)}`;
  const css = cssBase
    + `.e,.lb,.ul,.pg{animation-duration:${num(T)}s;animation-iteration-count:infinite;animation-timing-function:ease-in-out}.e{opacity:0}.pg{animation-timing-function:linear}`
    + [...kfs.entries()].map(([b, n]) => `@keyframes ${n}{${b}}`).join('')
    + `@media (prefers-reduced-motion:reduce){${reduced}}`;
  const svg = check(svgOpen(data.title, data.desc) + `<style>${css}</style>` + panel + strip.join('') + body.join('') + '</svg>\n', 'a loop');
  return { svg, T, S, count: els.length, kfs: kfs.size };
}

// ---- one still per move: the end state of that move
function stills() {
  const { els } = compose();
  return moves.map((m, j) => {
    const strip = moves.map((mm, q) => `<text x="${num(labelX(q))}" y="${L.stripY}" class="${labelCls(q, q === j)}" textLength="${num(mm.label.length * SZ[L.stripLabelSize].cell)}" lengthAdjust="spacingAndGlyphs">${esc(mm.label)}</text>`).join('')
      + ulRect(` transform="translate(${num(ulx(j))} 0)"`) + sepLine;
    const body = els.filter((e) => e.vis.includes(j)).map((e) => (e.tf[j] ? `<g transform="${e.tf[j]}">${e.inner}</g>` : `<g>${e.inner}</g>`)).join('');
    const css = cssBase + '.lb{opacity:.55}.lb.on{opacity:1}';
    return check(svgOpen(`${data.title}: step ${j + 1} of ${N}, ${m.label}`, m.stillCaption) + `<style>${css}</style>` + panel + strip + body + '</svg>\n', `step ${j + 1}`);
  });
}

// ---- the README's fold-out block and the preview page
const ANCHOR = 'step-through-it-at-your-own-pace';
const pictureBlock = (prefix) => `<p><a href="#${ANCHOR}"><img src="${prefix}walkthrough.svg" width="${L.width}" alt="${esc(data.alt)}"></a></p>\n<p><a href="#${ANCHOR}">Step through it at your own pace</a></p>\n`;
const stillsBlock = (prefix) => `<a name="${ANCHOR}"></a>\n<details><summary>Step through it at your own pace</summary>\n`
  + moves.map((m, j) => `\n<p>${j + 1} of ${N}. ${esc(m.label)}. ${esc(m.stillCaption)}</p>\n<p><img src="${prefix}step-${j + 1}.svg" alt="Step ${j + 1} of ${N}: ${esc(m.label)}"></p>\n`).join('')
  + '\n</details>\n';
// Absolute, so that the pictures show on the registry page and in an installed copy, whose tarball holds no docs/ folder.
// Decided by the builder of unit 30b, for the owner: pinned to the release tag, not to the default branch, so that a later
// change of a picture does not change what this release's page shows. The address answers only once that tag is pushed
// and the repository is public. Change the tag here at each release that changes a picture, and regenerate.
const README_TAG = 'v0.13.0';
const README_PREFIX = `https://raw.githubusercontent.com/bingh0/gherkin-node-test/${README_TAG}/docs/readme-walkthrough/`;
function previewPage(files) {
  const section = (cls, heading, prefix) => `<section class="${cls}"><div class="col"><h2 class="frame">${heading}</h2>
<h2>Why another BDD tool</h2>
<p>Most BDD tools ask you to learn a new vocabulary before they help. This one starts from a sentence you would say out loud.</p>
<p>Watch how one sentence becomes a test that an agent cannot quietly bend.</p>
${pictureBlock(prefix)}${stillsBlock(prefix)}<p>After the picture comes the ordinary text of the README: how to install the tool and write a first scenario.</p>
<p>It goes on from there, as any README does.</p>
</div></section>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>walkthrough preview, round 5</title>
<style>
body{margin:0;font:16px/1.5 system-ui,sans-serif}
section{padding:24px 0}
.col{width:840px;max-width:100%;margin:0 auto;box-sizing:border-box}
.light{background:#fff;color:#1f2328}
.dark{background:#0d1117;color:#e6edf3}
.dark a{color:#58a6ff}
.frame{font-size:14px;font-weight:600;opacity:.6;margin:0 0 16px}
img{max-width:100%}
</style></head><body>
${section('light', 'White page. The files as shipped: they follow your browser\'s own light or dark setting.', '')}
${section('dark', 'Dark page (#0d1117). The same files with the dark colours forced, as GitHub would show them.', 'preview/dark/')}
<section class="light"><div class="col"><h2 class="frame">Earlier versions, for comparison</h2>
<p><a href="preview/round-4.svg">Round 4</a> | <a href="preview/round-3-slow.svg">Round 3, slow</a> | <a href="preview/round-3-fast.svg">Round 3, fast</a> | <a href="preview/round-2.svg">Round 2</a> | <a href="preview/round-1.svg">Round 1</a></p>
</div></section>
</body></html>
`;
}

// The loop's pacing is set by the owner's holds (round 4), so no reading-speed rule is checked: the report only lists each move.
function pacingReport(name, r) {
  moves.forEach((m, i) => {
    const total = r.reading.filter((x) => x.move === i).reduce((q, x) => q + x.chars, 0);
    console.log(`  move ${i + 1} ${m.id}: hold ${num(m.hold)} s, ${total} characters of its own text`);
  });
  console.log(`${name}: loop ${num(r.T)} s, ${r.svg.length} bytes, ${r.count} elements, ${r.kfs} keyframe sets`);
}

try {
  const out = [];
  const r = loop();
  out.push(['walkthrough.svg', r.svg]);
  pacingReport('loop', { ...r, reading: compose().reading });
  stills().forEach((s, j) => out.push([`step-${j + 1}.svg`, s]));
  let dir = here;
  if (scheme) { dir = path.join(here, 'preview', scheme); mkdirSync(dir, { recursive: true }); }
  else {
    out.push(['readme-picture.html', pictureBlock(README_PREFIX)], ['readme-stills.html', stillsBlock(README_PREFIX)]);
    if (preview) out.push(['preview.html', previewPage()]);
  }
  if (checkReadme) {
    const readme = readFileSync(path.join(here, '..', '..', 'README.md'), 'utf8');
    for (const [name, text] of out.filter((o) => o[0].startsWith('readme-'))) {
      if (!readme.includes(text)) throw new Error(`README.md does not hold ${name} word for word: paste the generated file in place of the old block`);
    }
    console.log('README.md holds both generated blocks word for word');
    process.exit(0);
  }
  for (const [name, text] of out) writeFileSync(path.join(dir, name), text);
  console.log(`wrote ${out.length} files into ${path.relative(process.cwd(), dir) || '.'}: ${out.map((o) => o[0]).join(', ')}`);
} catch (e) { console.error(e.message); process.exit(1); }
