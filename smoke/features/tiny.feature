Feature: Tiny

  Scenario: the package runs one scenario with nothing else installed
    Given a number 2
    When it is doubled
    Then the number is 4
