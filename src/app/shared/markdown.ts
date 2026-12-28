import { Pipe, PipeTransform } from '@angular/core';
import { Marked } from 'marked';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// HTML written in the text is shown as text, never as markup; images are not loaded from an answer.
const parser = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    html: ({ text }) => escapeHtml(text),
    image: ({ text }) => escapeHtml(text),
  },
});

export function renderMarkdown(text: string): string {
  return parser.parse(text, { async: false });
}

/** Markdown to HTML for an `[innerHTML]` binding, which Angular sanitises again. */
@Pipe({ name: 'markdown' })
export class MarkdownPipe implements PipeTransform {
  transform(value: string | undefined | null): string {
    return value ? renderMarkdown(value) : '';
  }
}
