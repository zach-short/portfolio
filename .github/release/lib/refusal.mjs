export class Refusal extends Error {}

export function requireThat(condition, message) {
  if (!condition) throw new Refusal(message);
}
