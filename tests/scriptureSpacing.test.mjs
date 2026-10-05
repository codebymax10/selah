import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyScriptureSpacing } from '../lib/scriptureSpacing.ts';
import { tidyScriptureSpacing as serverTidy } from '../supabase/functions/bible-chapter/parse.ts';

const cases = [
  ['from the house of the Lord . The', 'from the house of the Lord. The'],
  ['I, the Lord , will', 'I, the Lord, will'],
  ['has received from the Lord ’s hand', 'has received from the Lord’s hand'],
  ['came to me from the Lord :', 'came to me from the Lord:'],
  ['“Yahweh! The Lord ! The', '“Yahweh! The Lord! The'],
  ['God said to Moses, “ I am who I am.', 'God said to Moses, “I am who I am.'],
  ['be on guard! Stay alert !', 'be on guard! Stay alert!'],
  ['( And this taxing', '(And this taxing'],
  ['said the Lord .”', 'said the Lord.”'],
  // NIV: a quoted phrase styled as its own node, then the sentence's own mark.
  ['How can he now say, ‘I came down from heaven’ ?”', 'How can he now say, ‘I came down from heaven’?”'],
  ['‘And he was numbered with the transgressors’ ; and I tell you', '‘And he was numbered with the transgressors’; and I tell you'],
  ['written in your Law, ‘I have said you are “gods” ’ ?', 'written in your Law, ‘I have said you are “gods” ’?'],
  // A styled word or quote just before a closing parenthesis (NLT John 1:41).
  ['(which means “Christ” ).', '(which means “Christ”).'],
  ['Thomas (also known as Didymus ) said', 'Thomas (also known as Didymus) said'],
  // Tidied around an ellipsis, which itself stays exactly as printed.
  ['you Gentiles . . . says the Lord .', 'you Gentiles . . . says the Lord.'],
];

test('stray spaces around styled words are removed', () => {
  for (const [input, expected] of cases) {
    assert.equal(tidyScriptureSpacing(input), expected);
    assert.equal(serverTidy(input), expected);
  }
});

test('publisher spacing is left alone: nested quotes, spaced dashes, ordinary prose', () => {
  for (const ok of [
    'has sent me to you.’ ”',
    'the people — all of them',
    'In the beginning God created the heavens and the earth.',
    'Then God said, “Let there be light,” and there was light.',
    // NLT Eph 3:1 — a spaced ellipsis was once collapsed into "Gentiles. ..".
    'a prisoner of Christ Jesus for the benefit of you Gentiles . . .',
    'and then . . . the rest of it',
    'the end. . . . And then',
    'he waited...',
  ]) {
    assert.equal(tidyScriptureSpacing(ok), ok);
    assert.equal(serverTidy(ok), ok);
  }
});
