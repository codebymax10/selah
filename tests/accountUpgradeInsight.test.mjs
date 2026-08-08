import assert from 'node:assert/strict';
import test from 'node:test';

import { buildInsightMergeRow } from '../supabase/functions/merge-guest-account/insightRow.ts';

test('guest upgrade keeps the full saved explanation conversation', () => {
  const chat = [
    { role: 'user', content: 'How does that apply today?' },
    { role: 'assistant', content: 'It invites patient trust.' },
  ];

  const row = buildInsightMergeRow(
    {
      question: 'Explain John 15:5',
      answer: 'Jesus describes dependence on him.',
      passages: [{ reference: 'John 15:5', text: 'I am the vine...' }],
      translation: 'nlt',
      source: 'explain',
      chat,
      savedAt: Date.parse('2026-07-15T08:30:00.000Z'),
    },
    'insight-1',
    'account-1',
  );

  assert.equal(row.source, 'explain');
  assert.deepEqual(row.chat, chat);
  assert.equal(row.saved_at, '2026-07-15T08:30:00.000Z');
});

test('guest upgrade keeps Ask follow-up transcripts on saved insights', () => {
  const chat = [
    { role: 'user', content: 'What should I read next?' },
    { role: 'assistant', content: 'Continue with John 15.' },
  ];

  const row = buildInsightMergeRow(
    {
      question: 'How can I trust God?',
      answer: 'Begin by bringing your fear honestly to God.',
      passages: [],
      translation: 'web',
      chat,
      savedAt: 1_750_000_000_000,
    },
    'insight-2',
    'account-1',
  );

  assert.equal(row.source, null);
  assert.deepEqual(row.chat, chat);
});

test('guest upgrade does not persist malformed conversation metadata', () => {
  const row = buildInsightMergeRow(
    { source: 'unknown', chat: 'not-a-transcript' },
    'insight-3',
    'account-1',
  );

  assert.equal(row.source, null);
  assert.equal(row.chat, null);
});
