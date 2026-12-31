Feature: Verdict

  Scenario: plain pass
    Given a number 1
    Then the number is 1

  Scenario: pass after awaiting a timer
    Given a number 2 after a short wait
    Then the number is 2

  Scenario: fails at its step
    Given a number 3
    Then the number is 4

  Scenario: fails by a returned rejection
    Given a number 5 that rejects
    Then the number is 5
