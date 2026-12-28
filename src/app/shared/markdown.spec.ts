import { describe, it, expect } from 'vitest';
import { renderMarkdown } from './markdown';
describe('Assistant answer markdown', () => {
  it('renders emphasis, lists and tables', () => {
    expect(renderMarkdown('**Monday** at *10:00*')).toContain(
      '<strong>Monday</strong> at <em>10:00</em>',
    );
    expect(renderMarkdown('- one\n- two')).toContain('<li>one</li>');
    expect(renderMarkdown('| Day | Time |\n|---|---|\n| Mon | 10:00 |')).toContain('<td>Mon</td>');
  });
  it('keeps single line breaks', () => {
    expect(renderMarkdown('first\nsecond')).toContain('first<br>second');
  });
  it('shows HTML written in the answer as text', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)> and <script>alert(1)</script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
  });
  it('does not load images named by the answer', () => {
    expect(renderMarkdown('![report](https://example.test/a.png)')).not.toContain('<img');
  });
});
