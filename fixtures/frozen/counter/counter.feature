Feature: counter
  The feature the frozen-definitions fixtures run.

  Scenario: adding to the counter
    Given I add 3
    Then the counter is 3
