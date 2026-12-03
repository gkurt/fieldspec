---
packages:
  fieldspec:
    type: minor
---

### `test` and `checkCondition` run and check a condition apart from a spec

An application can keep conditions as data, such as a rule for which users a setting applies to. `test(condition, { values })` says whether the condition holds over the values. `checkCondition(spec, condition)` reports every fault of the condition against a spec of the values the condition reads, at a pointer into the condition.
