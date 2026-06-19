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
