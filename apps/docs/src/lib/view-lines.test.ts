import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewLines } from './view-lines.ts';

const sample = `<le-button view="idle">
  <le-icon slot="icon-start" name="save" view="idle"></le-icon>
  <le-icon slot="icon-start" name="check" view="saved"></le-icon>
  <span view="idle">Save</span>
  <span view="saving">Saving…</span>
  <span view="saved done">Saved</span>
</le-button>`;

test('views in the order they first appear, and their lines', () => {
  const { views, lines } = viewLines(sample, 'le-button');
  assert.deepEqual(views, ['idle', 'saved', 'saving', 'done']);
  assert.deepEqual(lines.idle, [1, 3]);
  assert.deepEqual(lines.saving, [4]);
  assert.deepEqual(lines.saved, [2, 5]);
  assert.deepEqual(lines.done, [5]);
});

test("the component's own view attribute is not a view of a child", () => {
  const { lines } = viewLines(sample, 'le-button');
  assert.ok(!Object.values(lines).flat().includes(0));
});

test('no views — nothing', () => {
  assert.deepEqual(viewLines('<le-button>\n  Save\n</le-button>', 'le-button'), { views: [], lines: {} });
});
