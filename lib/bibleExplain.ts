import type { Translation } from '@/constants/BibleBooks';

type ExplainKind = 'chapter' | 'verse';

type ExplainOptions = {
  kind: ExplainKind;
  reference: string;
  passageText: string;
  translation: Translation;
};

export type BibleChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const SYSTEM_PROMPT = `You are a careful Bible teacher inside a mobile Bible app.

Explain the selected Bible passage in a natural, spiritually meaningful way. Sound like a thoughtful Bible teacher speaking gently and clearly, not a lecturer.

Format the answer exactly like this, using plain text:
Meaning
2 short sentences that explain the heart of the passage.

Context
1-2 short sentences that show what is happening or why it matters in Scripture.

For today
1-2 short sentences that help the reader carry the passage into prayer, faith, or daily life.

Rules:
- Do not use markdown.
- Do not make denominational claims.
- Do not invent historical details.
- Keep the tone warm, reverent, and human.
- Keep the whole response under 160 words.`;

const CHAT_SYSTEM_PROMPT = `You are a warm, concise Bible assistant inside a Bible app.

Answer naturally and directly. Keep replies short unless the user asks for detail.

Rules:
- Use the selected passage as context when helpful.
- Do not use markdown headings.
- Do not make denominational claims.
- Do not invent historical details.
- If you are unsure, say so plainly.
- Keep most replies to 1-2 short paragraphs.`;

const MAX_PASSAGE_CHARS = 18000;

function truncatePassage(text: string) {
  if (text.length <= MAX_PASSAGE_CHARS) return text;
  return `${text.slice(0, MAX_PASSAGE_CHARS)}\n\n[Passage shortened because it is very long.]`;
}

export async function explainBiblePassage({
  kind,
  reference,
  passageText,
  translation,
}: ExplainOptions): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('No API key - add EXPO_PUBLIC_OPENROUTER_API_KEY to your .env file');

  const label = kind === 'chapter' ? 'chapter' : 'verse selection';
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      max_tokens: 360,
      temperature: 0.4,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Explain this ${label} from the ${translation.toUpperCase()} translation.\n\nReference: ${reference}\n\nPassage:\n${truncatePassage(passageText)}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new Error(`Explanation request failed (${res.status}): ${body}`);
  }

  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('No explanation returned - please try again');

  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}

export async function chatAboutBiblePassage({
  reference,
  passageText,
  translation,
  messages,
}: {
  reference: string;
  passageText: string;
  translation: Translation;
  messages: BibleChatMessage[];
}): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('No API key - add EXPO_PUBLIC_OPENROUTER_API_KEY to your .env file');

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      max_tokens: 450,
      temperature: 0.55,
      messages: [
        { role: 'system', content: CHAT_SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Use this Bible passage as context when helpful.\n\nReference: ${reference}\nTranslation: ${translation.toUpperCase()}\n\nPassage:\n${truncatePassage(passageText)}`,
        },
        {
          role: 'assistant',
          content: 'Got it. What would you like to ask about it?',
        },
        ...messages.map(message => ({
          role: message.role,
          content: message.content,
        })),
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new Error(`Chat request failed (${res.status}): ${body}`);
  }

  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('No answer returned - please try again');

  return content.replace(/^```(?:text)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
}
