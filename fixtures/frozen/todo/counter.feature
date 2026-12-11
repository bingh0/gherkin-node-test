Feature: counter
  The feature the @todo late-definition fixture runs.

  @todo
  Scenario: adding to the counter
    Given I add 3
    Then the counter is 3
