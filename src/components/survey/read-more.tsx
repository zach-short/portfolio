/** @jsxImportSource preact */
import { useState } from 'preact/hooks';
import { longFormFor } from '@/src/lib/catalog';
import { parseLongForm, type Block } from '@/src/lib/long-form';
import { SURVEY } from '@/src/lib/setup-copy';
import { Spans } from '@/src/components/survey/rich-text';

type Props = { readMore: string };

export function ReadMore({ readMore }: Props) {
  const [open, setOpen] = useState(false);
  const body = longFormFor(readMore);
  if (body === undefined) return null;

  return (
    <div class="survey-more">
      <button type="button" class="survey-more-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? SURVEY.readLess : SURVEY.readMore}
      </button>
      {open && <div class="prose survey-long">{parseLongForm(body).map(renderBlock)}</div>}
    </div>
  );
}

function renderBlock(block: Block, index: number) {
  if (block.kind === 'list') {
    return (
      <ul key={index}>
        {block.items.map((item, i) => (
          <li key={i}><Spans spans={item} /></li>
        ))}
      </ul>
    );
  }
  if (block.kind === 'heading') return <h3 key={index}><Spans spans={block.spans} /></h3>;
  return <p key={index}><Spans spans={block.spans} /></p>;
}
