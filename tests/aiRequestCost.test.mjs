import assert from 'node:assert/strict';
import test from 'node:test';

async function loadAccounting() {
  return import('../supabase/functions/openrouter-chat/usageAccounting.ts');
}

async function loadOperations() {
  return import('../supabase/functions/openrouter-chat/operations.ts');
}

const askPayload = {
  question: 'Is it wrong to keep my distance from someone who hurt me?',
  translation: 'web',
  passages: [
    {
      bookName: 'Proverbs',
      chapter: 22,
      verse: 3,
      text: 'A prudent person foresees danger and takes precautions.',
      relevanceNote: 'Speaks to wisdom about danger.',
    },
  ],
};

test('a single request pays for every generation it needed', async () => {
  const { newAttemptLedger, extraDailyCostUnits } = await loadAccounting();

  const oneShot = newAttemptLedger();
  oneShot.globalCredits = 1;
  oneShot.billedAttempts = 1;
  assert.equal(extraDailyCostUnits(oneShot, 5), 0, 'the up-front charge covers the first generation');

  // Three rejected generations for one request used to cost one request's quota.
  const retried = newAttemptLedger();
  retried.globalCredits = 3;
  retried.billedAttempts = 3;
  assert.equal(extraDailyCostUnits(retried, 5), 10, 'the two extra generations are billed at the same weight');

  // Attempts that never reached the provider generated nothing to pay for.
  const outage = newAttemptLedger();
  outage.globalCredits = 3;
  outage.billedAttempts = 0;
  assert.equal(extraDailyCostUnits(outage, 5), 0);
});

test('a failed request only gets back the global credits it never spent', async () => {
  const { newAttemptLedger, refundableGlobalCredits } = await loadAccounting();

  const outage = newAttemptLedger();
  outage.globalCredits = 2;
  outage.billedAttempts = 0;
  assert.equal(refundableGlobalCredits(outage), 2, 'a provider outage must not eat the daily ceiling');

  // The generations happened and were paid for, so they stay counted even
  // though the reader received nothing — otherwise repeated verification
  // failures are an unbounded source of free upstream calls.
  const rejected = newAttemptLedger();
  rejected.globalCredits = 3;
  rejected.billedAttempts = 3;
  assert.equal(refundableGlobalCredits(rejected), 0);

  const mixed = newAttemptLedger();
  mixed.globalCredits = 3;
  mixed.billedAttempts = 1;
  assert.equal(refundableGlobalCredits(mixed), 2);
});

test('Ask prefers a verified verse but does not reject a good answer without one', async () => {
  const { buildOperation } = await loadOperations();
  const transform = buildOperation('bible_ask', askPayload).transform;
  assert.equal(typeof transform, 'function');

  const withoutScripture = JSON.stringify({
    answer: 'Keeping distance from someone who hurt you is not the same as refusing to forgive them.',
  });
  assert.equal(
    transform(withoutScripture, { finalAttempt: false }),
    null,
    'earlier attempts still push the model toward a verified verse',
  );
  assert.equal(
    transform(withoutScripture, { finalAttempt: true }),
    'Keeping distance from someone who hurt you is not the same as refusing to forgive them.',
    'a sound answer must not become a 502 just because it did not quote',
  );
});

test('the relaxed final attempt still refuses model-typed Scripture', async () => {
  const { buildOperation } = await loadOperations();
  const transform = buildOperation('bible_ask', askPayload).transform;

  for (const answer of [
    'Proverbs 22:3 says a prudent person foresees danger.',
    'Scripture puts it this way: “A prudent person foresees danger and takes precautions.”',
    'A prudent person foresees danger and takes precautions, so distance can be wisdom.',
  ]) {
    assert.equal(
      transform(JSON.stringify({ answer }), { finalAttempt: true }),
      null,
      `unverified Scripture must fail closed on every attempt: ${answer}`,
    );
  }

  const verified = JSON.stringify({
    answer: 'Wisdom watches for harm: {{scripture:P1|A prudent person foresees danger and takes precautions}}.',
  });
  assert.equal(
    transform(verified, { finalAttempt: true }),
    'Wisdom watches for harm: “A prudent person foresees danger and takes precautions” Proverbs 22:3.',
  );
});
