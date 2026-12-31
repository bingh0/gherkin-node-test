Feature: Debt
  A declared debt and a scenario that passes, for the early-exit fixtures.

  @todo
  Scenario: the debt is declared
    Given the debt is declared
    Then the counter is kept

  Scenario: the rest is fine
    Given the rest is fine
    Then the counter is kept
