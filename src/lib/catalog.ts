import catalogJson from 'personal-config/catalog.json';

export type AnswerValue = string | boolean | string[];

export type Answers = Record<string, AnswerValue>;

export type Phase = 'you' | 'discover' | 'practices';

export type QuestionOption = {
  value: string;
  label: string;
  example: string;
  recommended?: boolean;
};

/**
 * A condition as data rather than a closure — which is why the catalog can carry it at all.
 * `never` marks a question whose value is derived somewhere else.
 *
 * `all` is a conjunction, and nesting is allowed: `{ all: [spec, spec] }` holds when every
 * member holds. It exists because one question can need two conditions — `track-mode` is asked
 * only when the target is owned *and* git is in play (setup-tracks `DESIGN.md` D14/O3a) — and
 * `catalog.json` has to carry that as data, since this file is the browser's copy of the rule.
 *
 * **Nothing sends an `all:` yet, and that is the point.** D14's lockstep is
 * *portfolio learns the form → personal-config publishes → the pin moves*, because a site that
 * meets a spec form it cannot evaluate would over-ask silently — the exact failure `matchesWhen`
 * exists to prevent. `any:` and `not:` are deliberately not here: every form crossing the npm
 * pin costs a publish, and neither has a caller.
 */
export type WhenSpec =
  | { never: true }
  | { key: string; is: AnswerValue }
  | { key: string; isNot: AnswerValue }
  | { all: WhenSpec[] };

export type Question = {
  id: string;
  phase: Phase;
  kind: 'select' | 'text';
  ask: string;
  options?: QuestionOption[];
  placeholder?: string;
  readMore: string;
  configKey: string;
  when?: WhenSpec;
};

export type CatalogChoice = { id: string; body: string };

export type Catalog = {
  catalogVersion: string;
  questions: Question[];
  choices: CatalogChoice[];
};

export const catalog = catalogJson as Catalog;

/**
 * Whether a question's condition holds for the answers so far. A port of personal-config's
 * `src/lib/when.ts`, kept line for line: the browser must not ask a question the terminal would
 * skip, and the only thing making that true is both sides running the same rule.
 */
export function matchesWhen(spec: WhenSpec | undefined, answers: Answers): boolean {
  if (spec === undefined) return true;
  if ('never' in spec) return false;
  if ('all' in spec) return spec.all.every((inner) => matchesWhen(inner, answers));
  const actual = answers[spec.key];
  return 'is' in spec ? sameAnswer(actual, spec.is) : !sameAnswer(actual, spec.isNot);
}

function sameAnswer(actual: AnswerValue | undefined, expected: AnswerValue): boolean {
  if (Array.isArray(expected) || Array.isArray(actual)) {
    if (!Array.isArray(expected) || !Array.isArray(actual)) return false;
    return actual.length === expected.length && actual.every((v, i) => v === expected[i]);
  }
  return actual === expected;
}

export function defaultAnswers(): Answers {
  return Object.fromEntries(catalog.questions.map((q) => [q.configKey, defaultAnswer(q)]));
}

export function askedQuestions(answers: Answers): Question[] {
  return catalog.questions.filter((question) => matchesWhen(question.when, answers));
}

export function longFormFor(readMore: string): string | undefined {
  return catalog.choices.find((choice) => choice.id === readMore)?.body;
}

export function defaultAnswer(question: Question): string {
  if (question.kind === 'text') return TEXT_DEFAULTS[question.configKey] ?? '';
  const options = question.options ?? [];
  return options.find((option) => option.recommended)?.value ?? options[0]?.value ?? '';
}

const TEXT_DEFAULTS: Record<string, string> = { projectsDir: '~/Projects' };
