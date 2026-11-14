import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/aliasHooks.mjs';
import { draftResumeStep, normalizeOnboardingDraft } from '../lib/onboardingDraft.ts';

const full = {
  version: 1, step: 5, name: 'Maria', reason: 'understand', needs: ['explanations', 'verses'],
  experience: 'new', customReason: '', customNeed: '', readingChoice: 'read', updatedAt: 10,
};

test('a force-close after the answers resumes on the saved step', () => {
  const draft = normalizeOnboardingDraft(full);
  assert.ok(draft);
  assert.equal(draft.name, 'Maria');
  assert.deepEqual(draft.needs, ['explanations', 'verses']);
  assert.equal(draftResumeStep(draft), 5);
});

test('resume never lands past the first unanswered question', () => {
  // Saved on the name step with the name still empty → back to the name step.
  assert.equal(draftResumeStep(normalizeOnboardingDraft({ ...full, step: 4, name: '' })), 3);
  // Reason missing entirely → the first question.
  assert.equal(draftResumeStep(normalizeOnboardingDraft({ ...full, reason: null })), 1);
  // "Something else" without the custom text does not count as answered.
  assert.equal(draftResumeStep(normalizeOnboardingDraft({ ...full, reason: 'other', customReason: ' ' })), 1);
  assert.equal(draftResumeStep(normalizeOnboardingDraft({ ...full, needs: ['other'], customNeed: '' })), 2);
});

test('welcome-only or malformed drafts are not resumed', () => {
  assert.equal(draftResumeStep(normalizeOnboardingDraft({ ...full, step: 0 })), null);
  assert.equal(draftResumeStep(null), null);
  assert.equal(normalizeOnboardingDraft({ version: 2, step: 3 }), null);
  assert.equal(normalizeOnboardingDraft('nope'), null);
});

test('unknown and retired values are dropped and the step is clamped to the reveal', () => {
  const draft = normalizeOnboardingDraft({
    ...full, step: 9, reason: 'bogus', experience: 'expert', needs: ['verses', 'bogus', 'prayer', 'consistency', 'answers', 'explanations'],
  });
  assert.ok(draft);
  assert.equal(draft.step, 5);
  assert.equal(draft.reason, null);
  assert.equal(draft.experience, null);
  assert.deepEqual(draft.needs, ['verses', 'consistency', 'answers']);
});
