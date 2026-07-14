import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';

export const SUPPORT_EMAIL = 'selahsupport.app@gmail.com';

export type SupportKind = 'feedback' | 'problem';

type SupportContext = {
  userId?: string | null;
  fromEmail?: string | null;
  fromName?: string | null;
};

export type AiResponseReport = {
  feature: string;
  response: string;
  reference?: string | null;
  prompt?: string | null;
};

/**
 * Records an in-app support message (feedback or problem report) into the
 * `support_messages` table. Read submissions in the Supabase dashboard.
 *
 * Works for signed-in users and guests (insert is allowed on the anon key);
 * reading the table back is blocked by RLS.
 */
export async function sendSupportMessage(
  kind: SupportKind,
  message: string,
  ctx: SupportContext = {},
): Promise<void> {
  const trimmed = message.trim();
  if (!trimmed) throw new Error('Message is empty');

  const { error } = await supabase.from('support_messages').insert({
    kind,
    message: trimmed.slice(0, 5000),
    user_id: ctx.userId ?? null,
    from_email: ctx.fromEmail ?? null,
    from_name: ctx.fromName ?? null,
    app_version: Constants.expoConfig?.version ?? null,
    platform: Platform.OS,
  });

  if (error) throw error;
}

/**
 * Submit a structured safety report through the existing write-only support
 * inbox. The reader explicitly confirms before this is called; the report then
 * carries the selected output and enough nearby context to investigate it.
 */
export async function sendAiResponseReport(
  report: AiResponseReport,
  ctx: SupportContext = {},
): Promise<void> {
  const response = report.response.trim();
  if (!response) throw new Error('Response is empty');

  const lines = [
    'AI RESPONSE REPORT',
    `Feature: ${report.feature}`,
    report.reference?.trim() ? `Reference: ${report.reference.trim().slice(0, 500)}` : null,
    report.prompt?.trim() ? `Related prompt: ${report.prompt.trim().slice(0, 1000)}` : null,
    '',
    'Generated response:',
    response.slice(0, 3400),
  ].filter((line): line is string => line !== null);

  await sendSupportMessage('problem', lines.join('\n'), ctx);
}
