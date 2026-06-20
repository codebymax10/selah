import { supabase } from '@/lib/supabase';

// CLIENT-SIDE MIRROR of the edge function's GUEST_LIMITS
// (supabase/functions/openrouter-chat/index.ts). DISPLAY/UX ONLY — the edge
// function still enforces the real limits. Keep these numbers in sync with it.
export const GUEST_AI_LIMITS: Record<string, number> = {
  journey: 2,
  journey_day: 14,
  ask: 3,
  explanation: 5,
  extra: 4,
};

// In-memory snapshot of the current guest's per-feature usage, so an exhausted
// feature can be blocked INSTANTLY (no network round-trip, no spinner) instead of
// waiting for the edge function to return GUEST_LIMIT. The server stays the
// source of truth; this is a best-effort fast path that is:
//   • primed from the server when a guest session starts (AuthContext),
//   • bumped optimistically on each successful guest call,
//   • marked exhausted if the server ever does return GUEST_LIMIT.
// It only holds data while an anonymous guest is the active user — AuthContext
// clears it the moment they upgrade or sign out — so a pure cache read is safe.
let cachedUsage: Record<string, number> | null = null;

export function clearGuestUsageCache(): void {
  cachedUsage = null;
}

export function primeGuestUsage(usage: Record<string, number>): void {
  cachedUsage = usage;
}

export function bumpGuestUsage(feature: string): void {
  if (GUEST_AI_LIMITS[feature] == null) return; // uncapped → not tracked
  if (!cachedUsage) cachedUsage = {};
  cachedUsage[feature] = (cachedUsage[feature] ?? 0) + 1;
}

export function markGuestExhausted(feature: string | null): void {
  if (!feature) return;
  const limit = GUEST_AI_LIMITS[feature];
  if (limit == null) return;
  if (!cachedUsage) cachedUsage = {};
  cachedUsage[feature] = limit;
}

// True only when we're confident the guest is out (cache loaded + at limit);
// otherwise false, so the edge function makes the real decision.
export function guestFeatureExhausted(feature: string): boolean {
  if (cachedUsage == null) return false;
  const limit = GUEST_AI_LIMITS[feature];
  if (limit == null) return false;
  return (cachedUsage[feature] ?? 0) >= limit;
}

// Load the guest's usage from the server into the cache so the very first tap can
// be blocked instantly (no round-trip) for a returning guest.
export async function prefetchGuestUsage(userId: string): Promise<void> {
  try {
    const { data, error } = await supabase
      .from('ai_usage')
      .select('feature, count')
      .eq('user_id', userId);
    if (error) throw error;
    const usage: Record<string, number> = {};
    for (const row of (data ?? []) as { feature: string; count: number }[]) {
      usage[row.feature] = row.count;
    }
    primeGuestUsage(usage);
  } catch {
    // Leave the cache as-is; the edge function still enforces.
  }
}
