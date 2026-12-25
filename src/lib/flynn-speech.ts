interface Recognition {
  lang: string;
  interimResults: boolean;
  onstart: () => void;
  onspeechstart: () => void;
  onspeechend: () => void;
  onresult: (event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start(): void;
  abort(): void;
}

type SpeechConstructor = new () => Recognition;

const browser = window as Window & {
  SpeechRecognition?: SpeechConstructor;
  webkitSpeechRecognition?: SpeechConstructor;
};

function failure(reason: string) {
  switch (reason) {
    case 'not-allowed': case 'service-not-allowed': return 'Microphone access is off. Type a command or check site permissions.';
    case 'no-speech': return 'No speech detected. Try again or type a command.';
    case 'audio-capture': return 'No microphone available. Type a command instead.';
    default: return 'Speech recognition is unavailable. Type a command instead.';
  }
}

export function bindSpeech(root: HTMLElement, submit: (text: string) => void, signal: AbortSignal) {
  const button = root.querySelector<HTMLButtonElement>('[data-mic]')!;
  const notice = root.querySelector<HTMLElement>('[data-notice]')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  let active: Recognition | undefined;
  let timeout: number;

  function cancel() {
    const session = active;
    active = undefined;
    root.removeAttribute('data-listening');
    root.removeAttribute('data-speaking');
    window.clearTimeout(timeout);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Speak a command');
    if (session) {
      status.textContent = 'Microphone off.';
      session.abort();
    }
  }

  function listen(Recognizer: SpeechConstructor) {
    const session = new Recognizer();
    active = session;
    session.lang = 'en-US';
    session.interimResults = true;
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', 'Cancel voice input');
    status.textContent = 'Waiting for microphone access…';
    session.onstart = () => {
      if (session !== active) return;
      root.setAttribute('data-listening', '');
      status.textContent = 'Listening…';
    };
    session.onspeechstart = () => {
      if (session === active) root.setAttribute('data-speaking', '');
    };
    session.onspeechend = () => {
      if (session === active) root.removeAttribute('data-speaking');
    };
    session.onresult = ({ results }) => {
      if (session !== active || !results.length) return;
      const result = results[0];
      const text = result[0].transcript.trim();
      status.textContent = text;
      if (!result.isFinal || !text) return;
      cancel();
      submit(text);
    };
    session.onerror = ({ error }) => {
      if (session !== active) return;
      cancel();
      status.textContent = failure(error);
    };
    session.onend = () => {
      if (session === active) cancel();
    };
    timeout = window.setTimeout(cancel, 30000);
    session.start();
  }

  if (!Speech || !window.isSecureContext) {
    button.hidden = true;
    notice.textContent = 'Voice input is unavailable in this browser.';
  } else {
    button.onclick = () => {
      status.classList.remove('sr');
      if (active) return cancel();
      try {
        listen(Speech);
      } catch {
        cancel();
        status.textContent = failure('unavailable');
      }
    };
  }
  signal.addEventListener('abort', cancel);
  window.addEventListener('pagehide', cancel, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); }, { signal });
  return cancel;
}
