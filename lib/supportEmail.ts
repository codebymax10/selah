import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '@/lib/supabase';

export const SUPPORT_EMAIL = 'maksimten0709w@gmail.com';

export type SupportKind = 'feedback' | 'problem';

type SupportContext = {
  fromEmail?: string | null;
  fromName?: string | null;
};

/**
 * Sends an in-app support message. Tries the `send-support-email` Edge Function
 * first (true in-app send); if that's unavailable, falls back to opening the
 * device mail composer pre-filled so the message is never lost.
 *
 * Returns `'sent'` when the function delivered it, or `'mailto'` when it handed
 * off to the mail app.
 */
export async function sendSupportMessage(
  kind: SupportKind,
  message: string,
  ctx: SupportContext = {},
): Promise<'sent' | 'mailto'> {
  const trimmed = message.trim();
  if (!trimmed) throw new Error('Message is empty');

  const appVersion = Constants.expoConfig?.version ?? null;

  try {
    const { error } = await supabase.functions.invoke('send-support-email', {
      body: {
        kind,
        message: trimmed,
        fromEmail: ctx.fromEmail ?? null,
        fromName: ctx.fromName ?? null,
        appVersion,
        platform: Platform.OS,
      },
    });
    if (error) throw error;
    return 'sent';
  } catch {
    // Fallback: hand the typed message to the device mail composer.
    await openMailFallback(kind, trimmed);
    return 'mailto';
  }
}

async function openMailFallback(kind: SupportKind, message: string): Promise<void> {
  const subject = kind === 'problem' ? 'Selah · Problem report' : 'Selah · Feedback';
  const url =
    `mailto:${SUPPORT_EMAIL}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(message)}`;
  const ok = await Linking.canOpenURL(url).catch(() => false);
  if (!ok) throw new Error('No mail app available');
  await Linking.openURL(url);
}
