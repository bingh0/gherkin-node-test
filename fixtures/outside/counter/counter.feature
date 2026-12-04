Feature: Counter
  Three scenarios for the fixtures of failures outside a step.

  Scenario: the counter is set
    Given the counter is set
    Then the counter is kept

  Scenario: the counter is saved
    Given the counter is saved
    Then the counter is kept

  Scenario: the counter is shown
    Given the counter is shown
    Then the counter is kept
