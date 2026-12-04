---
name: fieldspec
description: Write, check and use fieldspec specs — one JSON document for a config's values (kinds, constraints, defaults, conditions, checks) and the form that edits them. Use when a project depends on `fieldspec`, when writing or fixing a spec, validating values against one, drawing a form with `fieldspec/react`, adding kinds or elements to a registry, or converting to and from JSON Schema, Zod or json-render.
---

# fieldspec

A spec is plain JSON: `{ "fields": { … }, "groups": { … }, "defs": { … }, "layouts": { … } }`.
TypeScript infers the value type from it, `parse` validates values against it, `createForm` is
the headless form, and `fieldspec/react` draws that form with renderers the application brings.
The full reference is the package's `README.md`; the format's JSON Schema is
`schema/spec.json`.

## Writing a spec

- Generate the rules instead of guessing them: `prompt(registry)` is a system prompt and
  `metaSchema(registry)` a JSON Schema for structured output, both from the registry that will
  read the spec. Read the prompt before writing a spec by hand.
- Then run `checkSpec(spec, { registry })` and fix every fault. Each sits at a JSON Pointer into
  the spec and is phrased as the fix, with "did you mean"; fix them all in one pass. Errors must
  go; warnings are worth reading.
- Built-in names (kinds, elements, presets) are lowercase; names the application or spec
  defines are capitalized (`Address`, `GradientPicker`).
- Start a spec with `"$schema": SCHEMA_URL, "fieldspec": FORMAT_VERSION`, so editors validate it
  and the checker knows the fieldspec version and the spec format version it is written for.
- Prefer, in order: a kind's own constraints (`min`, `pattern`, `options`), a preset (`use:
  "email"`), plain conditions (`{ "$state": "plan", "eq": "pro" }`), and only then code.
  Operators: `eq`, `neq`, `gt`, `gte`, `lt`, `lte` (numbers and dates), `in`, `contains` (text
  in text, an item in a list or set), `matches` (a regular expression, unanchored), `any` and
  `all` (a list or set has one, or every one, of the items), `"nonEmpty": true` (given, as
  `required` sees it); one per condition. Measure with the built-in `length`:
  `{ "$computed": "length", "args": { "of": { "$state": "tags" } }, "gte": 2 }`.
- Pointers without a leading `/` are relative to the enclosing object; `../` climbs one level.
  Use relative pointers inside `defs`.

## Rules over several fields: `checks`

A field's `checks` hold its value to rules beyond its kind's, usually over other fields. Put
the check on the field whose value is wrong, and write the message for people:

```json
"end": {
  "type": "date",
  "checks": [{ "assert": { "$state": "end", "gte": { "$state": "start" } }, "message": "Ends before it starts" }]
}
```

A failing check is an issue at the field (`code: "check"`, or the check's `code`). Checks run
only on a present, otherwise valid, visible value. A definition's checks add up with a use's
own.

## Values worked out from others: `value`

A field that follows from others (a total, a slug, a count) takes `value`, not `default`: an
expression that decides it every time, so it cannot be edited and a given value is replaced.
`default` only fills an absent value, which people may then change.

```json
"slug": { "type": "string", "value": { "$cel": "name.lowerAscii().split(' ').join('-')", "args": { "name": { "$state": "name" } } } }
```

## Translations: `locales`

Write a spec in one language. When asked for others, `texts(spec)` lists every string to
translate by JSON Pointer, implied labels included; put each translation under
`"locales": { "de": { "<pointer>": "<text>" } }`, keep a template's `${…}` references as they
are, and run `checkSpec`. `createForm(spec, { locale: "de" })` or `localize(spec, "de")` shows it.
The library's own issue messages carry `params`; a `messages` function on `parse`, `validate`
or `createForm` says them in another language.

## Changing a spec whose values are stored

A new field with a `default` needs nothing; a renamed key can list its old name in `aliases`.
Otherwise raise `version` and add `"migrations": { "<new version>": [ … ] }`: JSON Patch
operations (`add`, `replace`, `remove`, `move`, `copy`) over the stored JSON, `*` for every
item or key, `value` an expression evaluated where the value goes. `$cel` args there are
untyped JSON (a whole number works as an int or a double). `encode` writes `$version`; `parse` and `createForm` migrate
older values, and take `from` for values that do not say their version.

## Code: `$cel` and `$js`

What a condition or expression cannot say goes in `$cel`, which is CEL (Common Expression
Language), with its inputs as `args`:

```json
{ "$cel": "admins <= seats / 2", "args": { "admins": { "$state": "admins" }, "seats": { "$state": "seats" } } }
```

- The core runs no code. Give the registry an engine:
  `createRegistry({ languages: [createCel()] })` from `fieldspec/cel` (needs
  `@marcbachmann/cel-js`). Define specs through that registry: `registry.define(spec)`.
- An arg that reads a field has its type: `int` is a CEL int and `number` a double, which CEL
  does not mix in arithmetic (`count + 1`, `price + 1.0`, `double(count)`); `date` is a
  timestamp. An optional field's arg may be `null`: guard it (`x == null || x > 0`).
- `checkSpec` type-checks each expression; fix what it reports.
- `$js` (`fieldspec/js`, QuickJS, about 400 KB) is for what CEL cannot say. Prefer CEL.

## Using a spec in code

```ts
import { checkSpec, createForm, createRegistry, define, parse, type Infer } from "fieldspec";

const spec = define({ fields: { … } }); // keeps its literal types; does not check it
type Value = Infer<typeof spec>;
const result = parse(spec, json); // { ok, value, issues: [{ path, code, message }] }
```

- `define` binds a spec to its registry (and `$computed` functions) without checking it. Check
  every spec with `checkSpec` (or `assertSpec`, which throws), above all one that arrives as
  data from a file or a model.
- `parse` decodes JSON (dates, bigints, URLs, Maps, Sets come back as real values), fills
  defaults, and validates. A field with `required` whose key is absent from the input is refused
  even where its zero would pass (`0` and `false` given are accepted), so mark a number or
  boolean a caller must send `required: true`. A field with a `default` is never absent.
  `toJSONSchema(spec, { io: 'input' })` lists such fields under `required`. `encode` goes back to JSON.
- `createForm(spec, { values })` holds values and gives each field's state (`form.field(path)`:
  visible, enabled, required, label, options, issues). `applyPatch` applies JSON Patch.
- `$computed` names a function passed at runtime: `define(spec, { fns })`. `length` is built in.
- `kindOf(decl, spec)` is a field's kind with `use` followed: `{ use: 'email' }` is `"string"`.
- A condition kept as data apart from a spec, such as a rule of the application: describe the
  values the condition reads with a spec, check the condition with `checkCondition(spec,
  condition, { registry })`, and run the condition with `test(condition, { values })`. Treat a
  warning from `checkCondition` as an error, because a pointer to no field always reads nothing.
- To have a model write a spec, give it `prompt(registry)` as the system prompt and check the
  answer with `checkSpec`. The prompt
  teaches only the `topics` it is given beyond fields, kinds and presets (a form: `conditions`,
  `groups`, `controls`; data: none): add `checks`, `expressions`, `defs`, `locales`, `migrations`
  or `layout` when the request calls for one, or `topics: 'all'`. For a spec that is the shape of data a program or a model sends, and
  no form, use `prompt(registry, { purpose: 'data' })`: descriptions on every field, nesting,
  `required` for what must be sent and `optional` for what may be unknown. To have one describe a spec, give it `describePrompt()` and
  `describeMessage(spec)`: the description is a sentence or two saying what the spec is for, as a
  person would ask for it, not a list of its fields. Do not write prompts of your own for either.
- A spec's `meta` is the application's and never interpreted. `meta.description` is `{ text, of }`:
  the spec in plain words and the `fingerprint(spec)` the text last matched. Write it with
  `withDescription(spec, text)`, read it with `descriptionOf(spec)`, and ask
  `isDescriptionStale(spec)` whether the spec changed since; do not store "out of date".

## Drawing a form

```tsx
import { FormView, useForm } from 'fieldspec/react';
<FormView form={useForm(spec)} renderers={renderers} />;
```

fieldspec ships no look. Copy a renderer set from the repository's `examples/renderers`
(`html.tsx`, `react-aria.tsx`, `dialkit.tsx`, `shadcn.tsx`) and make it your own. Behaviour lives in
`listOf`, `entriesOf`, `objectOf`, `variantOf`, `choicesOf` and `checksOf`; renderers only draw.
Read a form in your own components with `useFormState(form)` or `useField(form, path)`.

## Editing a spec

`createSpecEditor({ spec, generate, describe })` holds a spec while a person edits it, headless
like the form. Operations take JSON Pointers into the spec (`/fields/address/fields/street`,
`/fields/tags/items`) and return `{ ok: true, path }` or `{ ok: false, faults }`: an edit is
taken only when `checkSpec` finds no errors, else `editor.spec` stays the last good spec.

- `add`, `remove`, `rename`, `move`, `setKind`, `set(path, value)`; `fields` is the tree to draw
  and `props(path)` the properties a field's kind takes. Use `rename`, not `set`, to change a
  key: it rewrites the pointers, placements, `namedBy` and translations that name the field.
- `condition(path)` gives a `visible`, `enabled` or `required` as rules (field, operator, value)
  with the fields they may test, or no `rules` when it needs JSON; `setCondition(path, rules)`
  writes them back.
- `json()` and `applyJson(text)` are the JSON way; `readSpec(text)` parses and checks without an editor.
- `generate` and `describe` are callbacks to your own model (`prompt(registry)`,
  `describePrompt()` and `describeMessage(spec)`); fieldspec calls none. `stale` says the
  description is out of date, `replaces` which fields a generate would discard.
- In React: `useSpecEditor(options)`, `useSpecEditorState(editor)`; copy `examples/editor.tsx` for a view.

## Extending

`createRegistry({ kinds, elements, presets, rules, languages })` adds to the core vocabulary
(`defineKind`, `defineElement`). The checker, JSON Schema, prompt and layout all read the
registry, so a custom kind or element works everywhere at once.

## Interop

`toJSONSchema` / `fromJSONSchema` (draft 2020-12, `x-` keywords for the rest), `toZod` /
`fromZod` from `fieldspec/zod`, Standard Schema on every defined spec (`spec["~standard"]`),
and `toJsonRender` for json-render's shadcn components; where a spec has code (`$cel`, `$js`,
`$computed`), pass `jsonRenderFunctions(spec)` to json-render's `JSONUIProvider` as `functions`.
