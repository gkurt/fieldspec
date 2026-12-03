import { describe, expect, test } from 'bun:test';
import { createCel } from '#src/cel.ts';
import { checkCondition, createRegistry, define, test as holds, type Condition } from '#src/index.ts';

const caller = define({
  fields: {
    user: {
      type: 'object',
      fields: {
        id: { type: 'string' },
        role: { type: 'enum', options: ['owner', 'admin', 'member'] },
      },
    },
    run: { type: 'object', fields: { kind: { type: 'enum', options: ['session', 'review'] } } },
  },
});

const bob = { user: { id: 'u_bob', role: 'member' }, run: { kind: 'session' } };

describe('test, over values apart from a form', () => {
  const cases: [string, Condition | undefined, boolean][] = [
    ['an absent condition holds', undefined, true],
    ['in a list', { $state: '/user/id', in: ['u_bob', 'u_ann'] }, true],
    ['not in a list', { $state: '/user/role', in: ['owner', 'admin'] }, false],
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
