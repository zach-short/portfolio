import { calculate } from './bar-maths';

export type Glyph = 'app' | 'file' | 'folder' | 'window' | 'globe' | 'sum' | 'copy' | 'spark' | 'sound' | 'timer';

/** A row in the bar. `does` says what happens when it runs. */
export interface Finding {
  glyph: Glyph;
  name: string;
  kind: string;
  does: string;
}

export const ROWS = 3;

const apps = ['Calendar', 'Chrome', 'Figma', 'Finder', 'Mail', 'Messages', 'Music', 'Notes', 'Photos', 'Safari', 'Slack', 'Spotify', 'System Settings', 'Terminal', 'Xcode', 'Zoom'];
const sites = ['GitHub', 'Gmail', 'Reddit', 'YouTube'];
const files: [name: string, folder: string][] = [
  ['Invoice 1042.pdf', 'Documents'], ['Invoice template.pages', 'Documents'], ['Invoices 2026', 'Folder in Work'],
  ['Budget 2026.numbers', 'Documents'], ['Budget notes.pdf', 'Downloads'], ['Resume.pdf', 'Documents'],
  ['Screenshot.png', 'Desktop'], ['Lease.pdf', 'Downloads'], ['Team photo.jpg', 'Desktop'], ['Presentation.key', 'Work'],
];
const places = ['left half', 'right half', 'left two thirds', 'full screen', 'center', 'bottom right'];
const commands: [name: string, glyph: Glyph, kind: string, does: string][] = [
  ['Side by side', 'window', 'Window', 'Puts the last two apps next to each other.'],
  ['Swap them', 'window', 'Window', 'Exchanges the two windows.'],
  ['Clipboard history', 'copy', 'Command', 'Shows what you copied, ready to paste.'],
  ['Mute', 'sound', 'Command', 'Turns the sound off.'],
  ['Volume 20', 'sound', 'Command', 'Sets the volume to 20.'],
  ['Switch to AirPods', 'sound', 'Command', 'Plays the sound through your AirPods.'],
  ['Set a timer for ten minutes', 'timer', 'Command', 'Starts a timer.'],
  ['Join my meeting', 'globe', 'Calendar', 'Opens the call in your calendar.'],
  ['Take a screenshot', 'file', 'Command', 'Takes a picture of the screen.'],
];

function plain(text: string) {
  return text.toLowerCase().replace(/^(hey )?flynn[, ]+/, '').replace(/[.!?,]+$/, '').replace(/\s+/g, ' ').trim();
}

/** Every typed word starts a word of the name, in any order. */
function fits(name: string, typed: string) {
  const words = name.toLowerCase().split(/[\s.]+/);
  return typed.split(' ').every((part) => words.some((word) => word.startsWith(part)));
}

function openApp(name: string): Finding {
  return { glyph: 'app', name, kind: 'App', does: `Opens ${name}.` };
}

function placeApp(name: string, place: string): Finding {
  return { glyph: 'window', name: `${name} ${place}`, kind: 'Window', does: `Opens ${name} and moves its window: ${place}.` };
}

function openFile([name, folder]: [string, string]): Finding {
  return { glyph: folder.startsWith('Folder') ? 'folder' : 'file', name, kind: folder, does: `Opens ${name}.` };
}

function findApps(typed: string): Finding[] {
  const [first, ...rest] = typed.split(' '), place = rest.join(' ');
  const named = apps.filter((name) => fits(name, typed)), placed = apps.filter((name) => place && fits(name, first));
  return [
    ...named.map(openApp),
    ...placed.flatMap((name) => places.filter((one) => one.startsWith(place)).map((one) => placeApp(name, one))),
    ...placed.filter(() => places.includes(place)).flatMap((name) => places.filter((one) => one !== place).map((one) => placeApp(name, one))),
    ...named.slice(0, 1).flatMap((name) => places.slice(0, 2).map((one) => placeApp(name, one))),
  ];
}

/** The commands that fit. When only one does, the others of its kind follow, so the list is not almost empty. */
function findCommands(typed: string): Finding[] {
  const fitting = commands.filter(([name]) => fits(name, typed)), whole = fitting.find(([name]) => name.toLowerCase() === typed), [chosen] = whole ? [whole] : fitting.length === 1 ? fitting : [];
  const alike = chosen ? commands.filter((one) => one !== chosen && one[1] === chosen[1]) : [];
  return [...fitting, ...alike].map(([name, glyph, kind, does]) => ({ name, glyph, kind, does }));
}

function findRest(typed: string): Finding[] {
  return [
    ...sites.filter((name) => fits(name, typed)).map((name): Finding => ({ glyph: 'globe', name, kind: 'Website', does: `Opens ${name} in your browser.` })),
    ...findCommands(typed),
    ...files.filter(([name]) => fits(name, typed)).map(openFile),
  ];
}

function askInstead(text: string): Finding[] {
  return [
    { glyph: 'spark', name: 'Ask AI', kind: 'Apple Intelligence', does: 'Answers in the bar.' },
    { glyph: 'globe', name: 'Search the web', kind: 'Google', does: `Searches Google for “${text}”.` },
  ];
}

/** What the sample bar on the page shows for the typed text. It knows a few apps, files and commands. */
export function searchBar(text: string): Finding[] {
  const typed = plain(text), answer = calculate(typed);
  if (!typed) return ['Chrome', 'Mail', 'Notes'].map(openApp);
  if (answer) return [{ glyph: 'sum', name: answer, kind: 'Copy', does: `Copies ${answer}.` }];
  const [, file] = typed.match(/^(?:find|open) (?:a |the )?file (?:named |called )?(.+)$/) ?? [];
  const wanted = typed.replace(/^(open|go to|launch) /, '');
  const found = file ? files.filter(([name]) => fits(name, file)).map(openFile) : [...findApps(wanted), ...findRest(wanted)];
  return (found.length ? found : askInstead(text.trim())).slice(0, ROWS);
}
