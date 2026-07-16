import assert from 'node:assert/strict';
import test from 'node:test';

async function loadIntegrity() {
  try {
    return await import('../supabase/functions/openrouter-chat/scriptureIntegrity.ts');
  } catch {
    return {};
  }
}

const passages = [
  {
    id: 'P1',
    reference: '1 Peter 5:7',
    text: 'Give all your worries and cares to God, for he cares about you.',
  },
  {
    id: 'P2',
    reference: 'Psalms 56:3',
    text: 'But when I am afraid, I will put my trust in you.',
  },
];

test('structured Scripture parts render exact API wording and canonical references', async () => {
  const { renderStructuredScriptureResponse } = await loadIntegrity();
  assert.equal(typeof renderStructuredScriptureResponse, 'function');

  const content = JSON.stringify({
    parts: [
      { type: 'text', text: 'Fear can become a moment to turn toward God.' },
      { type: 'scripture', passageId: 'P2', quote: 'when I am afraid, I will put my trust in you' },
    ],
  });

  assert.equal(
    renderStructuredScriptureResponse(content, passages),
    'Fear can become a moment to turn toward God. “when I am afraid, I will put my trust in you” Psalms 56:3',
  );
});

test('the 1 Peter 56:3 fusion cannot pass through commentary text', async () => {
  const { renderStructuredScriptureResponse } = await loadIntegrity();
  assert.equal(typeof renderStructuredScriptureResponse, 'function');

  const content = JSON.stringify({
    parts: [
      {
        type: 'text',
        text: 'Choose to say, when I am afraid, I will put my trust in you, 1 Peter 56:3.',
      },
    ],
  });

  assert.equal(renderStructuredScriptureResponse(content, passages), null);
});

test('structured responses reject unknown passage ids and invented quotations', async () => {
  const { renderStructuredScriptureResponse } = await loadIntegrity();
  assert.equal(typeof renderStructuredScriptureResponse, 'function');

  assert.equal(
    renderStructuredScriptureResponse(
      JSON.stringify({ parts: [{ type: 'citation', passageId: 'P99' }] }),
      passages,
    ),
    null,
  );
  assert.equal(
    renderStructuredScriptureResponse(
      JSON.stringify({
        parts: [{ type: 'scripture', passageId: 'P2', quote: 'God will remove every anxious thought' }],
      }),
      passages,
    ),
    null,
  );
});

test('commentary cannot bypass structured Scripture with quotation marks', async () => {
  const { renderStructuredScriptureResponse } = await loadIntegrity();
  assert.equal(typeof renderStructuredScriptureResponse, 'function');

  const quoted = JSON.stringify({
    parts: [{ type: 'text', text: 'The Bible says “God will remove every anxious thought.”' }],
  });
  const unquotedCopy = JSON.stringify({
    parts: [{
      type: 'text',
      text: 'When I am afraid I will put my trust in you, and that gives fear somewhere to go.',
    }, {
      type: 'citation',
      passageId: 'P2',
    }],
  });

  assert.equal(renderStructuredScriptureResponse(quoted, passages), null);
  assert.equal(renderStructuredScriptureResponse(unquotedCopy, passages), null);
});

test('interpretation-only text rejects named references and direct quotations', async () => {
  const { referenceFreeInterpretation, referenceFreeText } = await loadIntegrity();
  assert.equal(typeof referenceFreeText, 'function');
  assert.equal(typeof referenceFreeInterpretation, 'function');

  assert.equal(referenceFreeText('God meets you in fear and invites you to trust him.'), true);
  assert.equal(referenceFreeText('As 1 Peter 56:3 says, trust God.'), false);
  assert.equal(referenceFreeText('Isaiah 41:10 promises help.'), false);
  assert.equal(referenceFreeText('Verse 56 promises help.'), false);
  assert.equal(referenceFreeText('The answer is found at 56:3.'), false);
  assert.equal(referenceFreeText('Phil. 4:6 promises help.'), false);
  assert.equal(referenceFreeText('The verse says “God will remove every fear.”'), false);
  assert.equal(referenceFreeText("The Bible says 'God will remove every fear.'"), false);
  assert.equal(referenceFreeText('Scripture says God will remove every fear.'), false);
  assert.equal(referenceFreeText('Your Word promises that fear will disappear.'), false);
  assert.equal(
    referenceFreeInterpretation(
      'Jesus wept.',
      ['34. He asked where they had laid him.\n35. Jesus wept.\n36. The people saw his grief.'],
    ),
    false,
  );
});

test('guided reflection accepts only verse numbers present in the supplied passage', async () => {
  const { reflectionVerseNumbersAreValid } = await loadIntegrity();
  assert.equal(typeof reflectionVerseNumbersAreValid, 'function');

  const passageText = [
    '5. Trust in the Lord with all your heart.',
    '6. In all your ways acknowledge him.',
  ].join('\n');

  assert.equal(
    reflectionVerseNumbersAreValid(
      JSON.stringify({ anchor: 'Trust in the Lord', question: 'In verse 5, what are you holding back?' }),
      passageText,
    ),
    true,
  );
  assert.equal(
    reflectionVerseNumbersAreValid(
      JSON.stringify({ anchor: 'Trust in the Lord', question: 'In verse 56, what are you holding back?' }),
      passageText,
    ),
    false,
  );
  assert.equal(
    reflectionVerseNumbersAreValid(
      JSON.stringify({
        anchor: 'Trust in the Lord',
        question: 'In verse 5, how does the promise in 1 Peter 56:3 change your response?',
      }),
      passageText,
    ),
    false,
  );
  assert.equal(
    reflectionVerseNumbersAreValid(
      JSON.stringify({
        anchor: 'Trust in the Lord',
        question: "In verse 5, where do you need to believe 'God will remove every fear'?",
      }),
      passageText,
    ),
    false,
  );
});

test('Ask operations transform structured passage ids instead of trusting raw references', async () => {
  const { buildOperation, OperationValidationError } = await import('../supabase/functions/openrouter-chat/operations.ts');
  assert.throws(
    () => buildOperation('bible_ask', {
      question: 'How do I trust God when I feel anxious?',
      translation: 'nlt',
      passages: [{
        bookName: '1 Peter',
        chapter: 56,
        verse: 3,
        text: passages[1].text,
        relevanceNote: 'A fabricated fused reference.',
      }],
    }),
    OperationValidationError,
  );

  const operation = buildOperation('bible_ask', {
    question: 'How do I trust God when I feel anxious?',
    translation: 'nlt',
    passages: [
      {
        bookName: '1 Peter',
        chapter: 5,
        verse: 7,
        text: passages[0].text,
        relevanceNote: 'Invites the reader to give worries to God.',
      },
      {
        bookName: 'Psalms',
        chapter: 56,
        verse: 3,
        text: passages[1].text,
        relevanceNote: 'Names trust as a response to fear.',
      },
    ],
  });

  assert.equal(typeof operation.transform, 'function');
  assert.equal(
    operation.transform?.(
      JSON.stringify({
        parts: [
          { type: 'text', text: 'Fear can become a moment to turn toward God.' },
          { type: 'scripture', passageId: 'P2', quote: 'when I am afraid, I will put my trust in you' },
        ],
      }),
    ),
    'Fear can become a moment to turn toward God. “when I am afraid, I will put my trust in you” Psalms 56:3',
  );
  assert.equal(
    operation.transform?.(
      JSON.stringify({
        parts: [{ type: 'text', text: 'Trust God because 1 Peter 56:3 says so.' }],
      }),
    ),
    null,
  );
});

test('interpretation-only operations reject generated references and quotations', async () => {
  const { buildOperation } = await import('../supabase/functions/openrouter-chat/operations.ts');
  const explanation = buildOperation('bible_explain', {
    kind: 'verse',
    reference: 'John 1:1',
    passageText: '1. In the beginning was the Word.',
    translation: 'web',
  });
  const prayer = buildOperation('quick_prayer', {
    heart: 'Help me trust you today.',
    passageText: 'Give all your worries and cares to God, for he cares about you.',
  });

  assert.equal(typeof explanation.validate, 'function');
  assert.equal(explanation.validate?.('John presents Jesus as eternal and divine.'), true);
  assert.equal(explanation.validate?.('John 1:1 says “Jesus is eternal.”'), false);
  assert.equal(explanation.validate?.('In the beginning was the Word, showing his eternal existence.'), false);
  assert.equal(typeof prayer.validate, 'function');
  assert.equal(prayer.validate?.('God, help me trust you today. Amen.'), true);
  assert.equal(prayer.validate?.('God, help me trust 1 Peter 56:3. Amen.'), false);
  assert.equal(
    prayer.validate?.('God, remind me to give all your worries and cares to God. Amen.'),
    false,
  );
});

test('guided reflection operation rejects a real anchor paired with a nonexistent verse', async () => {
  const { buildOperation } = await import('../supabase/functions/openrouter-chat/operations.ts');
  const operation = buildOperation('bible_reflection_chat', {
    reference: 'Proverbs 3',
    passageText: '5. Trust in the Lord with all your heart.\n6. In all your ways acknowledge him.',
    translation: 'web',
    stage: 'open',
    exchanges: [],
  });

  assert.equal(typeof operation.validate, 'function');
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        anchor: 'Trust in the Lord',
        question: 'In verse 5, what are you holding back?',
      }),
    ),
    true,
  );
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        anchor: 'Trust in the Lord',
        question: 'In verse 56, what are you holding back?',
      }),
    ),
    false,
  );
});

test('candidate processing never returns content that failed validation', async () => {
  let module;
  try {
    module = await import('../supabase/functions/openrouter-chat/responseValidation.ts');
  } catch {
    module = {};
  }
  const { processCandidate } = module;
  assert.equal(typeof processCandidate, 'function');

  assert.equal(
    processCandidate({ validate: () => false }, 'unverified answer'),
    null,
  );
  assert.equal(
    processCandidate({ transform: () => null }, 'unverified structured answer'),
    null,
  );
  assert.equal(
    processCandidate({ transform: () => 'verified answer' }, 'raw answer'),
    'verified answer',
  );
});

test('Bible Search rejects invented references inside relevance notes', async () => {
  const { buildOperation } = await import('../supabase/functions/openrouter-chat/operations.ts');
  const operation = buildOperation('bible_search', {
    query: 'How can I trust God?',
  });

  assert.equal(typeof operation.validate, 'function');
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        results: [{
          book: 'Psalms',
          chapter: 56,
          verse: 3,
          relevanceNote: 'Names trust as a response to fear.',
        }],
      }),
    ),
    true,
  );
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        results: [{
          book: 'Psalms',
          chapter: 56,
          verse: 3,
          relevanceNote: 'This is also promised in 1 Peter 56:3.',
        }],
      }),
    ),
    false,
  );
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        results: [{
          book: '1 Peter',
          chapter: 56,
          verse: 3,
          relevanceNote: 'A fabricated fused reference.',
        }],
      }),
    ),
    false,
  );
});

test('custom journey prose cannot smuggle invented Scripture references', async () => {
  const { buildOperation } = await import('../supabase/functions/openrouter-chat/operations.ts');
  const operation = buildOperation('journey_generate', {
    profile: {
      name: 'Maksim',
      reason: 'guidance',
      experience: 'some',
      needs: ['verses'],
    },
    focus: 'Learning to trust God',
  });
  const days = Array.from({ length: 5 }, (_, index) => ({
    theme: `Trusting God ${index + 1}`,
    book: 'Psalms',
    chapter: 56,
    verseStart: index + 1,
    verseEnd: index + 1,
  }));

  assert.equal(typeof operation.validate, 'function');
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        title: 'Steady Trust',
        subtitle: 'A calm path through Scripture.',
        days,
      }),
    ),
    true,
  );
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        title: 'Steady Trust',
        subtitle: 'Built around 1 Peter 56:3.',
        days,
      }),
    ),
    false,
  );
  assert.equal(
    operation.validate?.(
      JSON.stringify({
        title: 'Steady Trust',
        subtitle: 'A calm path through Scripture.',
        days: days.map((day, index) => index === 0
          ? { ...day, book: '1 Peter', chapter: 56 }
          : day),
      }),
    ),
    false,
  );
});
