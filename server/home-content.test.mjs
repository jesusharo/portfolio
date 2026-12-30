import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeContentBlocks } from './sanitize.mjs';
import { DEFAULT_HOME_INTRO, normalizeHomeIntro } from './home-intro.mjs';
import { caseStudyDrafts } from './case-study-drafts.mjs';

test('case study blocks keep their text and drop markup and unknown fields', () => {
  const [facts, callout] = sanitizeContentBlocks([
    { id: 'a', type: 'facts', extra: 1, items: [{ id: 'x', label: 'Role', value: '<b>Lead</b><script>alert(1)</script>' }] },
    { id: 'b', type: 'callout', text: '<img src=x onerror=alert(1)>One idea', text_es: 'Una idea' },
  ]);
  assert.deepEqual(facts, {
    id: 'a', type: 'facts', items: [{ id: 'x', label: 'Role', label_es: '', value: 'Lead', value_es: '' }],
  });
  assert.deepEqual(callout, { id: 'b', type: 'callout', text: 'One idea', text_es: 'Una idea' });
});

test('home intro falls back to defaults but respects empty lines and visibility', () => {
  assert.deepEqual(normalizeHomeIntro(null), DEFAULT_HOME_INTRO);
  const intro = normalizeHomeIntro({ visible: false, tagline: '', role: '<i>Designer</i>' });
  assert.equal(intro.visible, false);
  assert.equal(intro.tagline, '');
  assert.equal(intro.role, 'Designer');
  assert.equal(intro.name, DEFAULT_HOME_INTRO.name);
  assert.equal(intro.title, 'Workbook');
  assert.equal(normalizeHomeIntro({ title: '' }).title, '');
});

test('seeded case studies survive sanitizing unchanged', () => {
  for (const draft of caseStudyDrafts) {
    assert.deepEqual(sanitizeContentBlocks(draft.content_blocks), draft.content_blocks);
  }
});
