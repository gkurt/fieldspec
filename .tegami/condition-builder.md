---
packages:
  fieldspec:
    type: minor
---

### The spec editor reads and writes conditions as rules

`editor.condition(path)` gives a field's or group's `visible`, `enabled` or `required` as rules (a field, an operator, a value) with the fields they may test and the operators that suit each, or no rules when the condition needs JSON; `editor.setCondition(path, rules)` writes them back. The example view in `examples/editor.tsx` draws them under a field's More.
