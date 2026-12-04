---
packages:
  fieldspec:
    type: minor
---

### Conditions have `contains`, `matches`, `any`, `all` and `nonEmpty`, and `length` is a built-in function

`contains` tests text for text, or a list or set for an item; `matches` tests text against a regular expression, found anywhere unless anchored; `any` and `all` test a list or set for one, or every one, of some items; `"nonEmpty": true` holds for a given value, as `required` sees it. `{ "$computed": "length", "args": { "of": … } }` measures text, a list, a set, a map or bytes, unless the application's own `length` replaces it. `BUILTIN_FUNCTIONS` exports it. In a json-render export the new operators hold, as code does.
