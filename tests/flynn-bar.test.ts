import { expect, test } from 'bun:test';

import { calculate } from '@/src/lib/flynn-page/bar-maths';
import { ROWS, searchBar } from '@/src/lib/flynn-page/bar-search';

const names = (text: string) => searchBar(text).map(({ name }) => name);

test('the bar works out sums, percentages and units', () => {
  const answers = { '12*7': '84', '3 + 4 / 2': '5', '10 - 2 - 3': '5', '20% off 45': '36', '15% of 80': '12', '5 feet in meters': '1.52', '72 f to c': '22.22 °C', '2 pounds in kg': '0.91 kg', '1200 * 3': '3,600' };
  for (const [text, answer] of Object.entries(answers)) expect(calculate(text)).toStartWith(answer);
});

test('words, unfinished sums and a division by zero are not calculations', () => {
  for (const text of ['chrome', '12', '12 *', '5 / 0', '5 feet in kg', 'volume 20', '2-', '']) expect(calculate(text)).toBeUndefined();
});

test('a few letters find an app and the places for its window', () => {
  expect(names('chr')).toEqual(['Chrome', 'Chrome left half', 'Chrome right half']);
  expect(names('open Chrome')[0]).toBe('Chrome');
  expect(names('chrome left half')).toEqual(['Chrome left half', 'Chrome right half', 'Chrome left two thirds']);
  expect(names('switch to AirPods')).toEqual(['Switch to AirPods', 'Mute', 'Volume 20']);
  expect(names('Flynn, open Notes.')[0]).toBe('Notes');
});

test('files and commands are found by the words in their names', () => {
  expect(names('find file invoice')).toEqual(['Invoice 1042.pdf', 'Invoice template.pages', 'Invoices 2026']);
  expect(names('timer')).toEqual(['Set a timer for ten minutes']);
});

test('the bar always has rows, never more than it can show, and offers AI for the rest', () => {
  for (const text of ['', 's', 'find', 'why is the sky blue', '((', '5 / 0']) {
    expect(searchBar(text).length).toBeWithin(1, ROWS + 1);
  }
  expect(names('why is the sky blue')).toEqual(['Ask AI', 'Search the web']);
});
