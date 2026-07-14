import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  PRIVACY_LAST_UPDATED,
  PRIVACY_POLICY,
} from '../constants/privacyPolicy.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = join(root, 'public');

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderText(value) {
  return escapeHtml(value).replaceAll('\n', '<br>');
}

function page({ title, description, body }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)} · Selah</title>
  <style>
    :root { color-scheme: light; --paper: #f5efe5; --ink: #33241a; --muted: #746454; --accent: #a8662a; --line: rgba(120, 92, 60, .18); }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--paper); color: var(--ink); font-family: Georgia, 'Times New Roman', serif; }
    main { width: min(760px, calc(100% - 40px)); margin: 0 auto; padding: 64px 0 96px; }
    nav { margin-bottom: 44px; font-family: system-ui, sans-serif; font-size: 14px; }
    nav a, a { color: var(--accent); }
    h1 { margin: 0; font-size: clamp(38px, 8vw, 58px); line-height: 1.05; font-weight: 400; letter-spacing: -.02em; }
    h2 { margin: 42px 0 10px; font-size: 24px; line-height: 1.25; font-weight: 600; }
    h3 { margin: 24px 0 6px; font-size: 18px; }
    p, li { color: var(--muted); font-size: 17px; line-height: 1.7; }
    p { margin: 13px 0; }
    ul, ol { padding-left: 24px; }
    .eyebrow { color: var(--accent); font-family: system-ui, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; }
    .updated { margin: 12px 0 28px; font-style: italic; }
    .rule { height: 1px; margin: 30px 0; background: var(--line); }
    .summary { padding: 20px 22px; border: 1px solid var(--line); border-radius: 16px; background: rgba(255, 255, 255, .32); }
    .button { display: inline-block; margin: 12px 0; padding: 14px 20px; border-radius: 999px; color: white; background: var(--accent); font: 600 15px/1 system-ui, sans-serif; text-decoration: none; }
    footer { margin-top: 54px; padding-top: 22px; border-top: 1px solid var(--line); font-family: system-ui, sans-serif; }
    footer p { font-size: 14px; }
  </style>
</head>
<body>
  <main>
    <nav><a href="./">Selah legal &amp; support</a></nav>
    ${body}
    <footer><p>Selah · Dubai, United Arab Emirates · <a href="mailto:selahsupport.app@gmail.com">selahsupport.app@gmail.com</a></p></footer>
  </main>
</body>
</html>
`;
}

const blockTags = {
  h1: 'h2',
  h2: 'h3',
  em: 'p',
  p: 'p',
};

let listOpen = false;
const privacyParts = [];
for (const block of PRIVACY_POLICY) {
  if (block.k === 'li') {
    if (!listOpen) {
      privacyParts.push('<ul>');
      listOpen = true;
    }
    privacyParts.push(`<li>${renderText(block.t)}</li>`);
    continue;
  }
  if (listOpen) {
    privacyParts.push('</ul>');
    listOpen = false;
  }
  const tag = blockTags[block.k];
  const className = block.k === 'em' ? ' class="summary"' : '';
  privacyParts.push(`<${tag}${className}>${renderText(block.t)}</${tag}>`);
}
if (listOpen) privacyParts.push('</ul>');
const privacyBody = privacyParts.join('\n');

const deletionBody = `
  <p class="eyebrow">Account &amp; data</p>
  <h1>Delete your Selah account</h1>
  <p class="updated">Available to every Selah account holder, including people who no longer have the app installed.</p>
  <div class="rule"></div>
  <div class="summary">
    <p><strong>Fastest option:</strong> In Selah, open <strong>Account → Account → Delete account</strong>. Guest users can choose <strong>Delete guest data</strong> under Data &amp; privacy.</p>
  </div>
  <h2>Request deletion on the web</h2>
  <p>Email us from the address connected to your Selah account. Include “Delete my Selah account” and tell us whether you used Google or Apple to sign in. We may ask for limited additional information to verify that the account belongs to you.</p>
  <a class="button" href="mailto:selahsupport.app@gmail.com?subject=Delete%20my%20Selah%20account&amp;body=Please%20permanently%20delete%20my%20Selah%20account.%0A%0ASign-in%20provider%20(Google%20or%20Apple)%3A%20%0AAccount%20email%3A%20">Request account deletion</a>
  <p>If the button does not open an email app, write to <a href="mailto:selahsupport.app@gmail.com">selahsupport.app@gmail.com</a> with the subject “Delete my Selah account”.</p>
  <h2>What we delete</h2>
  <p>After verification, we permanently delete the authentication account and the cloud data connected to it, including the synced profile, reading preferences and progress, highlights, notes, saved reflections and insights, Ask history, journeys, AI usage records, and support messages associated with the account.</p>
  <h2>What may be retained</h2>
  <p>We may retain only information that is required for fraud prevention, security, dispute resolution, or legal compliance, and only for as long as that purpose or applicable law requires. Data in encrypted backups may remain until the backup is overwritten under the normal backup cycle; it is isolated from ordinary use in the meantime.</p>
  <h2>Data stored only on a device</h2>
  <p>Guest data and any account data that has not synced may exist only on a device. Remove it in Selah with <strong>Delete guest data</strong>, or remove the app and its local storage. A web request cannot erase data from a device that never uploaded it.</p>
  <h2>Timing</h2>
  <p>We will acknowledge the request and complete verified deletion as soon as reasonably possible, subject to any time period required or permitted by applicable law.</p>
`;

const indexBody = `
  <p class="eyebrow">Selah</p>
  <h1>Legal &amp; support</h1>
  <div class="rule"></div>
  <h2><a href="privacy.html">Privacy Policy</a></h2>
  <p>How Selah collects, uses, protects, and shares information.</p>
  <h2><a href="delete-account.html">Account deletion</a></h2>
  <p>Delete an account in the app or submit a deletion request from the web.</p>
`;

await mkdir(outputDir, { recursive: true });
await Promise.all([
  writeFile(join(outputDir, 'index.html'), page({
    title: 'Legal & support',
    description: 'Public legal and account support resources for Selah.',
    body: indexBody,
  })),
  writeFile(join(outputDir, 'privacy.html'), page({
    title: 'Privacy Policy',
    description: 'Selah Privacy Policy.',
    body: `<p class="eyebrow">Legal</p><h1>Privacy Policy</h1><p class="updated">Last updated ${escapeHtml(PRIVACY_LAST_UPDATED)}</p><div class="rule"></div>${privacyBody}`,
  })),
  writeFile(join(outputDir, 'delete-account.html'), page({
    title: 'Delete account',
    description: 'Request deletion of a Selah account and its associated data.',
    body: deletionBody,
  })),
]);
