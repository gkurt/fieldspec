import { describe, expect, test } from 'bun:test';
import { createCel } from '#src/cel.ts';
import { checkCondition, createRegistry, define, test as holds, type Condition } from '#src/index.ts';

const caller = define({
  fields: {
    user: {
      type: 'object',
      fields: {
        id: { type: 'string' },
        email: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        groups: { type: 'set', items: { type: 'string' } },
        pattern: { type: 'regexp' },
        role: { type: 'enum', options: ['owner', 'admin', 'member'] },
      },
    },
    run: {
      type: 'object',
      fields: {
        kind: { type: 'enum', options: ['session', 'review'] },
        retries: { type: 'int' },
        dry: { type: 'boolean' },
        note: { type: 'string' },
      },
    },
  },
});

const bob = {
  user: { id: 'u_bob', email: 'bob@acme.io', tags: ['beta', 'eu'], groups: new Set(['ops']), pattern: /^u_b/i, role: 'member' },
  run: { kind: 'session', retries: 0, dry: false, note: '' },
};

describe('test, over values apart from a form', () => {
  const cases: [string, Condition | undefined, boolean][] = [
    ['an absent condition holds', undefined, true],
    ['in a list', { $state: '/user/id', in: ['u_bob', 'u_ann'] }, true],
    ['not in a list', { $state: '/user/role', in: ['owner', 'admin'] }, false],
    ['text contains text', { $state: '/user/email', contains: '@acme' }, true],
    ['text lacks text', { $state: '/user/email', contains: '@example' }, false],
    ['a list contains an item', { $state: '/user/tags', contains: 'eu' }, true],
    ['a list lacks an item', { $state: '/user/tags', contains: 'us' }, false],
    ['a set contains an item', { $state: '/user/groups', contains: 'ops' }, true],
    ['contains reads its operand', { $state: '/user/email', contains: { $state: '/user/id' } }, false],
    ['contains on an absent value', { $state: '/run/missing', contains: 'a' }, false],
    ['matches anywhere', { $state: '/user/email', matches: String.raw`@acme\.io$` }, true],
    ['matches is case-sensitive', { $state: '/user/email', matches: 'ACME' }, false],
    ['matches a regexp value', { $state: '/user/id', matches: { $state: '/user/pattern' } }, true],
    ['matches unicode classes', { $state: '/user/id', matches: String.raw`^\p{L}_` }, true],
    ['an invalid pattern matches nothing', { $state: '/user/id', matches: '(' }, false],
    ['not matches', { $state: '/user/id', matches: '^admin', not: true }, true],
    ['any of the items', { $state: '/user/tags', any: ['us', 'eu'] }, true],
    ['none of the items', { $state: '/user/tags', any: ['us', 'apac'] }, false],
    ['any over a set', { $state: '/user/groups', any: ['ops', 'dev'] }, true],
    ['all of the items', { $state: '/user/tags', all: ['eu', 'beta'] }, true],
    ['not all of the items', { $state: '/user/tags', all: ['eu', 'us'] }, false],
    ['all of no items, over a list', { $state: '/user/tags', all: [] }, true],
    ['all over no list', { $state: '/run/missing', all: [] }, false],
    ['any over text', { $state: '/user/email', any: ['bob'] }, false],
    ['zero is non-empty', { $state: '/run/retries', nonEmpty: true }, true],
    ['false is non-empty', { $state: '/run/dry', nonEmpty: true }, true],
    ['empty text is empty', { $state: '/run/note', nonEmpty: true }, false],
    ['an absent value is empty', { $state: '/run/missing', nonEmpty: true, not: true }, true],
    ['a list with items is non-empty', { $state: '/user/tags', nonEmpty: true }, true],
    ['length of a list', { $computed: 'length', args: { of: { $state: '/user/tags' } }, gte: 2 }, true],
    ['length of text', { $computed: 'length', args: { of: { $state: '/user/id' } }, eq: 5 }, true],
    ['length of a set', { $computed: 'length', args: { of: { $state: '/user/groups' } }, eq: 1 }, true],
    ['length of nothing', { $computed: 'length', args: { of: { $state: '/run/missing' } }, gt: 0 }, false],
    [
      '$or of a role and an id',
      {
        $or: [
          { $state: '/user/role', eq: 'admin' },
          { $state: '/user/id', eq: 'u_bob' },
        ],
      },
      true,
    ],
    [
      'an array needs every one',
      [
        { $state: '/user/id', eq: 'u_bob' },
        { $state: '/run/kind', eq: 'review' },
      ],
      false,
    ],
    ['not inverts', { $state: '/run/kind', eq: 'review', not: true }, true],
    ['a field the values lack reads as absent', { $state: '/user/team', eq: 't' }, false],
  ];
  for (const [name, condition, expected] of cases) test(name, () => expect(holds(condition, { values: bob })).toBe(expected));
});

describe('checkCondition', () => {
  const cases: [string, unknown, string[]][] = [
    [
      'a valid condition has no faults',
      {
        $or: [
          { $state: '/user/role', in: ['owner'] },
          { $state: 'user/id', eq: 'u' },
        ],
      },
      [],
    ],
    ['a pointer to no field warns, as in a spec', { $state: '/user/rol', eq: 'admin' }, ['/$state warning']],
    ['a fault inside $or is at its place', { $or: [true, { $state: '/run/kin', eq: 'review' }] }, ['/$or/1/$state warning']],
    ['two operators', { $state: '/user/id', eq: 'a', neq: 'b' }, [' error']],
    [
      'contains and matches are operators',
      [
        { $state: '/user/tags', contains: 'eu' },
        { $state: '/user/id', matches: '^u_' },
      ],
      [],
    ],
    ['an invalid pattern', { $state: '/user/id', matches: '(' }, ['/matches error']],
    [
      'any, all and nonEmpty are operators',
      [
        { $state: '/user/tags', any: ['eu'] },
        { $state: '/user/tags', all: { $state: '/user/tags' } },
        { $state: '/run/note', nonEmpty: true },
      ],
      [],
    ],
    ['any takes a list', { $state: '/user/tags', any: 'eu' }, ['/any error']],
    ['nonEmpty is only true', { $state: '/run/note', nonEmpty: false }, ['/nonEmpty error']],
    ['length is built in', { $computed: 'length', args: { of: { $state: '/user/tags' } }, gt: 1 }, []],
    ['length needs of', { $computed: 'length', gt: 1 }, [' error']],
    ['a pattern that is no text', { $state: '/user/id', matches: 3 }, ['/matches error']],
    ['a misspelled operator', { $state: '/user/id', contain: 'a' }, ['/contain error', '/contain error']],
    ['no value to test', { eq: 'admin' }, [' error']],
    ['$item outside an item', { $item: 'id', eq: 'a' }, [' error']],
  ];
  for (const [name, condition, faults] of cases)
    test(name, () => expect(checkCondition(caller, condition).map((f) => `${f.path} ${f.severity}`)).toEqual(faults));

  test('a $computed name the table lacks, when a table is given', () => {
    const condition = { $computed: 'inHours', args: { at: { $state: '/run/kind' } } };
    expect(checkCondition(caller, condition)).toEqual([]);
    expect(checkCondition(caller, condition, { fns: { inHours: () => true } })).toEqual([]);
    expect(checkCondition(caller, condition, { fns: {} }).map((f) => f.path)).toEqual(['/$computed']);
  });

  test('length is built in even with a table, which may replace it', () => {
    const condition = { $computed: 'length', args: { of: { $state: '/user/tags' } }, gt: 1 };
    expect(checkCondition(caller, condition, { fns: {} })).toEqual([]);
    expect(holds(condition, { values: bob, fns: { length: () => 0 } })).toBe(false);
  });

  test('type-checks code against the fields its args read', () => {
    const registry = createRegistry({ languages: [createCel()] });
    const condition = { $cel: 'role == "admin"', args: { role: { $state: '/user/role' } } };
    expect(checkCondition(caller, condition, { registry })).toEqual([]);
    expect(checkCondition(caller, { ...condition, $cel: 'role +' }, { registry }).map((f) => f.path)).toEqual(['/$cel']);
  });
});
