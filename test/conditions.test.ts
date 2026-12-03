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
    run: { type: 'object', fields: { kind: { type: 'enum', options: ['session', 'review'] } } },
  },
});

const bob = {
  user: { id: 'u_bob', email: 'bob@acme.io', tags: ['beta', 'eu'], groups: new Set(['ops']), pattern: /^u_b/i, role: 'member' },
  run: { kind: 'session' },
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

  test('type-checks code against the fields its args read', () => {
    const registry = createRegistry({ languages: [createCel()] });
    const condition = { $cel: 'role == "admin"', args: { role: { $state: '/user/role' } } };
    expect(checkCondition(caller, condition, { registry })).toEqual([]);
    expect(checkCondition(caller, { ...condition, $cel: 'role +' }, { registry }).map((f) => f.path)).toEqual(['/$cel']);
  });
});
