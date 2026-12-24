import { initialDesktop, runCommand, type Desktop } from './flynn-commands';
import { bindSpeech } from './flynn-speech';
import { videoPlayer } from './flynn-video';

export function bindPlayground(root: HTMLElement, pulse: () => void, signal: AbortSignal) {
  const input = root.querySelector('input')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const caption = root.querySelector<HTMLElement>('.voice span')!;
  const note = root.querySelector<HTMLElement>('[data-note]')!;
  const player = videoPlayer(root, status, signal);
  const examples = [...root.querySelectorAll<HTMLButtonElement>('[data-category]')];
  let state = initialDesktop;
  let previous: Desktop | undefined;
  let lightTimer: number;

  function showBrightness() {
    clearTimeout(lightTimer);
    root.setAttribute('data-display', '');
    lightTimer = window.setTimeout(() => root.removeAttribute('data-display'), 1600);
  }

  function render() {
    root.dataset.app = state.app;
    root.dataset.layout = state.layout;
    root.style.setProperty('--light', String(.25 + state.brightness * .0075));
    root.style.setProperty('--level', String(state.brightness / 100));
    note.textContent = state.note || (state.typing ? '…' : '');
    note.scrollTop = note.scrollHeight;
    input.placeholder = state.typing ? 'Dictate a sentence' : 'Try “Play video”';
    root.toggleAttribute('data-typing', state.typing);
    if (state.app !== 'Video') player();
  }

  function submit(text: string) {
    if (!text.trim()) return;
    cancel();
    const before = state;
    const result = runCommand(state, text, previous);
    if (result.state !== state && result.state.typing === state.typing) previous = state;
    if (result.state.typing !== state.typing) previous = undefined;
    if (state.brightness !== result.state.brightness || result.display) showBrightness();
    else root.removeAttribute('data-display');
    state = result.state;
    if (result.display) selectCategory('Display');
    if (state.typing) selectCategory('Dictation');
    if (result.media) selectCategory('Video');
    render();
    if (result.media) player(result.media);
    caption.textContent = text;
    root.toggleAttribute('data-command', true);
    const showStatus = before === state || before.typing !== state.typing;
    status.classList.toggle('sr', !showStatus);
    status.textContent = result.message;
    input.value = '';
    pulse();
  }

  const disclosure = root.querySelector<HTMLButtonElement>('[data-disclosure]')!;
  const panel = root.querySelector<HTMLElement>('#examples')!;
  function expand(open: boolean) {
    disclosure.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
  }
  disclosure.onclick = () => expand(panel.hidden);

  const cancel = bindSpeech(root, submit, signal);
  root.querySelector('form')!.onsubmit = event => {
    event.preventDefault();
    submit(input.value);
  };
  function selectCategory(category: string) {
    for (const button of examples) button.setAttribute('aria-pressed', String(button.dataset.category === category));
    for (const group of root.querySelectorAll<HTMLElement>('[data-group]')) {
      group.hidden = group.dataset.group !== category;
    }
  }
  for (const button of examples) button.onclick = () => {
    if (state.typing && button.dataset.category !== 'Dictation') submit('Stop typing');
    selectCategory(button.dataset.category!);
  };
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-example]')) {
    button.onclick = () => {
      const command = button.textContent!;
      if (button.hasAttribute('data-dictated') && !state.typing) {
        submit('Type in Notes');
      }
      submit(command);
    };
  }
  const reset = () => {
    cancel();
    player();
    root.querySelector('video')!.currentTime = 0;
    previous = undefined;
    state = initialDesktop;
    input.value = '';
    caption.textContent = 'Notes';
    status.textContent = '';
    root.removeAttribute('data-command');
    expand(false);
    root.removeAttribute('data-display');
    selectCategory('Windows');
    render();
  };
  root.querySelector<HTMLButtonElement>('[data-reset]')!.onclick = reset;
  signal.addEventListener('abort', () => { clearTimeout(lightTimer); player(); });
  return { reset, suspend: () => { cancel(); player(); } };
}
