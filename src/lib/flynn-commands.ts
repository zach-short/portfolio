export const examples = {
  Windows: ['Notes', 'Chrome', 'Left half', 'Right half', 'Bigger', 'Side by side', 'Swap them', 'Put them back'],
  Video: ['Play video', 'Pause', 'Resume', 'Rewind', 'Skip ahead', 'Restart video'],
  Display: ['Brightness 50', 'A little higher', 'Dim the screen', 'Put it back'],
  Dictation: ['Type in Notes', 'The hike is on Monday.', 'Flynn, replace Monday with Tuesday', 'Stop typing'],
};

export interface Desktop {
  app: 'Notes' | 'Chrome' | 'Video';
  layout: 'center' | 'left' | 'right' | 'big' | 'split' | 'swap';
  brightness: number;
  note: string;
  typing: boolean;
}

export const initialDesktop: Desktop = {
  app: 'Notes', layout: 'center', brightness: 100, note: '', typing: false,
};

interface Response {
  state: Desktop;
  message: string;
  display?: boolean;
  media?: 'play' | 'pause' | 'restart' | 'forward' | 'back';
}

function changeNote(state: Desktop, text: string): Response {
  const edit = text.match(/^(?:flynn[, ]+)?(?:change|replace) (.+?) (?:with|to) (.+?)[.!?]?$/i);
  if (edit && (!state.typing || /^flynn[, ]/i.test(text))) {
    const index = state.note.toLowerCase().lastIndexOf(edit[1].toLowerCase());
    if (index < 0) return { state, message: 'That text is missing from the note.' };
    const note = state.note.slice(0, index) + edit[2] + state.note.slice(index + edit[1].length);
    if (note.length > 160) return { state, message: 'The demo note is full. Reset to start again.' };
    return { state: { ...state, app: 'Notes', note }, message: note };
  }
  const note = [state.note, text].filter(Boolean).join(' ');
  if (note.length > 160) return { state, message: 'The demo note is full. Reset to start again.' };
  return { state: { ...state, app: 'Notes', note }, message: note };
}

function displayLevel(command: string, current: number) {
  const level = command.match(/^(?:set )?brightness(?: to)? (\d{1,3})(?:%| percent)?$/);
  if (level) return Math.min(100, Number(level[1]));
  if (/^(?:a little higher|brighter|brightness up)$/.test(command)) return Math.min(100, current + 10);
  if (/^(?:a little lower|dimmer|dim the screen|brightness down)$/.test(command)) return Math.max(0, current - 10);
}

function mediaAction(command: string): Response['media'] {
  const verb = command.replace(/ (?:the )?video$/, '');
  switch (verb) {
    case 'play': case 'resume': return 'play';
    case 'pause': case 'stop': return 'pause';
    case 'restart': case 'start over': return 'restart';
    case 'rewind': case 'go back': return 'back';
    case 'skip ahead': case 'fast forward': return 'forward';
  }
}

function arrange(state: Desktop, command: string): Response | undefined {
  const match = command.match(/^(?:open )?(notes|chrome)(?: (left half|right half|bigger))?$/);
  const app = match ? (match[1] === 'chrome' ? 'Chrome' : 'Notes') : state.app;
  const move = match ? match[2] ?? 'center' : command;
  let layout: Desktop['layout'];
  switch (move) {
    case 'center': layout = 'center'; break;
    case 'left half': layout = 'left'; break;
    case 'right half': layout = 'right'; break;
    case 'bigger': case 'full screen': layout = 'big'; break;
    case 'side by side': case 'notes and chrome side by side': layout = 'split'; break;
    case 'chrome and notes side by side': layout = 'swap'; break;
    case 'swap': case 'swap them': layout = state.layout === 'swap' ? 'split' : 'swap'; break;
    default: return;
  }
  if (layout === 'swap' || layout === 'split') {
    return { state: { ...state, app: 'Notes', layout }, message: layout === 'split' ? 'Notes left, Chrome right.' : 'Chrome left, Notes right.' };
  }
  return { state: { ...state, app, layout }, message: app + ' · ' + (layout === 'big' ? 'Full width' : move) };
}

export function runCommand(state: Desktop, input: string, previous?: Desktop): Response {
  const text = input.trim();
  const command = text.toLowerCase().replace(/^flynn[, ]+/, '').replace(/[.!?]+$/, '').trim();
  if (/^(?:stop typing|done typing|stop dictation)$/.test(command)) {
    return { state: { ...state, typing: false }, message: 'Dictation stopped.' };
  }
  if (/^(?:type in notes|start typing|start dictation)$/.test(command)) {
    return { state: { ...state, app: 'Notes', layout: 'big', typing: true }, message: 'Enter a sentence. Use “Stop typing” to finish.' };
  }
  if (state.typing || /^(replace|change) .+ (with|to) /.test(command)) return changeNote(state, text);
  if (/^(?:undo|put (?:it|them) back)$/.test(command)) {
    return previous ? { state: previous, message: 'Previous settings restored.' } : { state, message: 'Nothing to undo.' };
  }
  const media = mediaAction(command);
  if (media) return { state: { ...state, app: 'Video', layout: 'big' }, message: 'Moonrise', media };
  const brightness = displayLevel(command, state.brightness);
  if (brightness !== undefined) return { display: true, state: { ...state, brightness }, message: 'Brightness ' + brightness + '%' };
  if (/^(?:flynn[, ]+)?type /i.test(text)) return changeNote({ ...state, layout: 'big' }, text.replace(/^(?:flynn[, ]+)?type /i, ''));
  return arrange(state, command) ?? { state, message: 'Try one of the commands below.' };
}
