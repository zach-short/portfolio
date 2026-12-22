/** @jsxImportSource preact */
import { useState } from 'preact/hooks';
import { SURVEY } from '@/src/lib/setup-copy';

type Props = { command: string; label: string };

export function CopyLine({ command, label }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div class="survey-copy">
      <pre class="survey-command" aria-label={label}><code>{command}</code></pre>
      <button type="button" class="glass survey-copy-button" onClick={copy}>
        {copied ? SURVEY.copied : SURVEY.copy}
      </button>
    </div>
  );
}
