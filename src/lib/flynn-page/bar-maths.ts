const LENGTHS: Record<string, number> = { meter: 1, metre: 1, m: 1, kilometer: 1000, km: 1000, centimeter: 0.01, cm: 0.01, inch: 0.0254, in: 0.0254, foot: 0.3048, feet: 0.3048, ft: 0.3048, yard: 0.9144, mile: 1609.344 };
const WEIGHTS: Record<string, number> = { kilogram: 1, kg: 1, gram: 0.001, g: 0.001, pound: 0.45359237, lb: 0.45359237, ounce: 0.028349523125, oz: 0.028349523125 };

function show(value: number, unit = '') {
  const digits = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return unit ? `${digits} ${unit}` : digits;
}

function factor(table: Record<string, number>, unit: string) {
  return table[unit] ?? table[unit.replace(/e?s$/, '')] ?? table[unit.replace(/s$/, '')];
}

function convert(text: string) {
  const [, amount, from, to] = text.match(/^(-?[\d.]+) ?°? ?([a-z]+) (?:in|to|into) °?([a-z]+)$/) ?? [];
  if (!amount) return;
  if (/^(f|fahrenheit)$/.test(from) && /^(c|celsius)$/.test(to)) return show(((Number(amount) - 32) * 5) / 9, '°C');
  if (/^(c|celsius)$/.test(from) && /^(f|fahrenheit)$/.test(to)) return show((Number(amount) * 9) / 5 + 32, '°F');
  for (const table of [LENGTHS, WEIGHTS]) {
    const one = factor(table, from), other = factor(table, to);
    if (one && other) return show((Number(amount) * one) / other, to);
  }
}

function percent(text: string) {
  const [, share, word, whole] = text.match(/^([\d.]+) ?% (off|of) \$?([\d.]+)$/) ?? [];
  if (!share) return;
  const part = (Number(share) * Number(whole)) / 100;
  return show(word === 'of' ? part : Number(whole) - part);
}

/** Works out sums such as 12*7 or 3 + 4 / 2, with the usual order of operations. */
function sum(text: string) {
  const parts = text.replace(/[x×]/g, '*').replace(/÷/g, '/').match(/[\d.]+|[-+*/]/g);
  if (!parts || parts.length < 3 || !/^[\d.\s+\-*/x×÷]+$/.test(text)) return;
  const terms = [Number(parts[0])];
  for (let i = 1; i < parts.length; i += 2) {
    const next = Number(parts[i + 1]), last = terms.length - 1;
    if (parts[i] === '*') terms[last] *= next;
    else if (parts[i] === '/') terms[last] /= next;
    else terms.push(parts[i] === '-' ? -next : next);
  }
  const total = terms.reduce((all, one) => all + one, 0);
  return Number.isFinite(total) ? show(total) : undefined;
}

/** The answer to a calculation or a conversion, or nothing if the text is neither. */
export function calculate(text: string) {
  const said = text.toLowerCase().trim();
  return percent(said) ?? convert(said) ?? sum(said);
}
