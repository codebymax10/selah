import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';

export const SUPPORT_EMAIL = 'selahsupport.app@gmail.com';

export type SupportKind = 'feedback' | 'problem';

// The database caps submissions at a handful per hour (support_messages_guard
// trigger). Surfaced as its own error type so the Account screen can show a
// gentle "please wait" instead of the generic could-not-send alert.
export class SupportRateLimitError extends Error {
  constructor() {
    super("You've sent a few messages in a row — please wait a little while, then try again.");
    this.name = 'SupportRateLimitError';
  }
}

type SupportContext = {
  userId?: string | null;
  fromEmail?: string | null;
  fromName?: string | null;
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

  if (error) {
    if (/support_rate_limited/i.test(error.message ?? '')) throw new SupportRateLimitError();
    throw error;
  }
}
