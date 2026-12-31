Feature: Counter
  Two scenarios for the retry fixtures: "the counter is saved" is the last.

  Scenario: the counter is set
    Given the counter is set
    Then the counter is kept

  Scenario: the counter is saved
    Given the counter is saved
    Then the counter is kept
