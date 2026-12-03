---
packages:
  fieldspec:
    type: minor
---

### Conditions have `contains` and `matches`

`{ "$state": "email", "contains": "@" }` tests text for text, or a list or set for an item; `{ "$state": "slug", "matches": "^[a-z-]+$" }` tests text against a regular expression, found anywhere unless anchored. In a json-render export they hold, as code does.
