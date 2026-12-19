import test from 'node:test';
import assert from 'node:assert/strict';
import { contentClipboardText } from '../ui/contentClipboard.js';

test('copies the complete authored text, including nested sections beyond the visible summary', () => {
  assert.equal(contentClipboardText({ title: 'Title', summary: 'Short summary', payload: { body: 'Full article\nwith a second line', sections: [{ beat: 'Details', copy: 'More content' }], notes: 'Notes' } }), 'Title\n\nShort summary\n\nFull article\nwith a second line\n\nDetails\n\nMore content\n\nNotes');
});
test('omits assets and technical metadata, deduplicates repeated text, retains statistics', () => {
  assert.equal(contentClipboardText({ id: 'secret-id', title: 'Title', summary: 'Summary', payload: { headline: 'Title', caption: 'Summary', imageUrl: 'https://example.com/image.png', videoId: 'identifier', accentColor: '#ffffff', svgDataUri: 'data:image/svg+xml,...', stats: [{ label: 'Count', value: 42 }] } }), 'Title\n\nSummary\n\nCount\n\n42');
});
test('handles empty content', () => {
  assert.equal(contentClipboardText(null), '');
  assert.equal(contentClipboardText({ payload: {} }), '');
});
