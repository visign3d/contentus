// Copy authored content, excluding transport URLs, identifiers and render settings.
export function contentClipboardText(content) {
  if (!content) return '';
  const paragraphs = [], seen = new Set();
  function collect(value, key = '') {
    if (/(?:url|uri|id|ids)$/i.test(key) || /^(?:playerSetup|color|accentColor|aspectRatio|lat|lon|readingTimeMin|svg|html|available)$/i.test(key)) return;
    if (Array.isArray(value)) { value.forEach(item => collect(item)); return; }
    if (value && typeof value === 'object') { Object.entries(value).forEach(([name, text]) => collect(text, name)); return; }
    if (typeof value !== 'string' && typeof value !== 'number') return;
    const text = String(value).trim();
    if (!text || /^(?:https?:\/\/|data:|<svg\b)/i.test(text) || seen.has(text)) return;
    seen.add(text); paragraphs.push(text);
  }
  for (const key of ['title', 'name', 'summary', 'description', 'text', 'body', 'markdown', 'mark_down_text', 'content']) collect(content[key], key);
  collect(content.payload);
  return paragraphs.join('\n\n');
}
