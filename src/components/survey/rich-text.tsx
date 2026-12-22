/** @jsxImportSource preact */
import { parseInline, type Inline } from '@/src/lib/long-form';

export function RichText({ text }: { text: string }) {
  return <Spans spans={parseInline(text)} />;
}

export function Spans({ spans }: { spans: Inline[] }) {
  return <>{spans.map(renderSpan)}</>;
}

function renderSpan(span: Inline, index: number) {
  if (span.kind === 'bold') return <strong key={index}>{span.text}</strong>;
  if (span.kind === 'italic') return <em key={index}>{span.text}</em>;
  if (span.kind === 'code') return <code key={index}>{span.text}</code>;
  return <span key={index}>{span.text}</span>;
}
