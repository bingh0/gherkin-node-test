Feature: counter
  The feature the refused definitions of the D9 fixtures would have served.

  Scenario: adding to the counter
    Given the counter is 0
    When I add 2
    Then the counter is 2
