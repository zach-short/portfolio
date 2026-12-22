import { describe, expect, test } from 'bun:test';
import { matchesWhen, type Answers, type WhenSpec } from '@/src/lib/catalog';

const held: WhenSpec = { key: 'mode', is: 'team' };
const failed: WhenSpec = { key: 'mode', is: 'solo' };
const answers: Answers = { mode: 'team', owned: true };

describe('matchesWhen, the forms that were already there', () => {
  test('no spec at all holds', () => {
    expect(matchesWhen(undefined, answers)).toBe(true);
  });

  test('never holds for nothing', () => {
    expect(matchesWhen({ never: true }, answers)).toBe(false);
  });

  test('isNot holds when the key is absent — an unasked question has met no condition', () => {
    expect(matchesWhen({ key: 'owned', isNot: false }, {})).toBe(true);
  });
});

describe('matchesWhen, the all: conjunction', () => {
  test('every member holding holds', () => {
    expect(matchesWhen({ all: [held, { key: 'owned', is: true }] }, answers)).toBe(true);
  });

  test('one member failing fails the whole spec', () => {
    expect(matchesWhen({ all: [held, failed] }, answers)).toBe(false);
  });

  test('order does not matter — the failure can be first', () => {
    expect(matchesWhen({ all: [failed, held] }, answers)).toBe(false);
  });

  test('an empty all holds, vacuously', () => {
    expect(matchesWhen({ all: [] }, answers)).toBe(true);
  });

  test('never inside an all fails it', () => {
    expect(matchesWhen({ all: [held, { never: true }] }, answers)).toBe(false);
  });
});

describe('matchesWhen, all: nested', () => {
  test('an all inside an all holds when both levels hold', () => {
    const spec: WhenSpec = { all: [held, { all: [{ key: 'owned', is: true }] }] };
    expect(matchesWhen(spec, answers)).toBe(true);
  });

  test('a failure two levels down still fails the outer spec', () => {
    const spec: WhenSpec = { all: [held, { all: [held, failed] }] };
    expect(matchesWhen(spec, answers)).toBe(false);
  });

  test('an absent key under isNot survives nesting', () => {
    const spec: WhenSpec = {
      all: [{ all: [{ key: 'owned', isNot: false }] }, { key: 'usesGit', is: 'yes' }],
    };
    expect(matchesWhen(spec, { usesGit: 'yes' })).toBe(true);
    expect(matchesWhen(spec, { usesGit: 'no' })).toBe(false);
  });
});
