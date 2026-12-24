import { expect, test } from 'bun:test';

import { examples, initialDesktop, runCommand } from '@/src/lib/flynn-commands';

test('every example works in the order shown', () => {
  for (const commands of Object.values(examples)) {
    let state = initialDesktop;
    let previous;
    for (const command of commands) {
      const result = runCommand(state, command, previous);
      expect(result.message).not.toContain('Try one');
      expect(result.message).not.toContain('missing');
      expect(result.message).not.toContain('Nothing to undo');
      previous = state;
      state = result.state;
    }
  }
});

test('spoken punctuation and follow-ups preserve the active window', () => {
  const chrome = runCommand(initialDesktop, 'Flynn, open Chrome.').state;
  expect(runCommand(chrome, 'Right half!').state).toMatchObject({ app: 'Chrome', layout: 'right' });
  const split = runCommand(chrome, 'Side by side.').state;
  const swapped = runCommand(split, 'Swap them').state;
  expect(swapped.layout).toBe('swap');
  expect(runCommand(swapped, 'Put them back.', split).state).toEqual(split);
});

test('dictation keeps commands as text until stopped', () => {
  const typing = runCommand(initialDesktop, 'Type in Notes').state;
  const note = runCommand(typing, 'Play video on Monday.').state;
  const edited = runCommand(note, 'Flynn, replace Monday with Tuesday.').state;
  expect(edited.note).toBe('Play video on Tuesday.');
  expect(runCommand(edited, 'Pause').media).toBeUndefined();
  const done = runCommand(edited, 'Stop typing.').state;
  expect(runCommand(done, 'Pause the video.').media).toBe('pause');
  expect(runCommand(done, 'Play').media).toBe('play');
});

test('brightness stays within bounds and undo restores the previous level', () => {
  const dim = runCommand(initialDesktop, 'Brightness 50%.').state;
  const higher = runCommand(dim, 'A little higher').state;
  expect(higher.brightness).toBe(60);
  expect(runCommand(higher, 'Put it back', dim).state.brightness).toBe(50);
  expect(runCommand(higher, 'Brightness 200').state.brightness).toBe(100);
});

test('unrecognized commands do not modify the desktop', () => {
  expect(runCommand(initialDesktop, 'Delete files').state).toBe(initialDesktop);
});
