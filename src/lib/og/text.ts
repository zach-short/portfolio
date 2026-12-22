export function firstSentence(blurb: string): string {
  const end = /[.!?:](\s|$)/.exec(blurb);
  if (!end) return blurb;
  const sentence = blurb.slice(0, end.index);
  return blurb[end.index] === ':' ? `${sentence}.` : `${sentence}${blurb[end.index]}`;
}

export function chipWidth(label: string): number {
  return Math.round(label.length * 15.6 + 43);
}

export function pillWidth(line: string): number {
  return Math.round(line.length * 18 + 63);
}

export function fitChips(labels: string[], budget: number, gap = 12): string[] {
  const kept: string[] = [];
  const seen = new Set<string>();
  let used = 0;
  for (const label of labels) {
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    const next = used + chipWidth(label) + (kept.length > 0 ? gap : 0);
    if (next > budget) break;
    kept.push(label);
    seen.add(key);
    used = next;
  }
  return kept;
}
