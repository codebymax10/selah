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
  search: 12,
};

// Every writer carries the guest activation it started under. Clearing the
// cache invalidates outstanding prefetches and AI completions, including an
// anonymous account upgraded in place without changing its user id.
export type GuestUsageOwner = { userId: string; generation: number };
let owner: GuestUsageOwner | null = null;
let generation = 0;
let cachedUsage: Record<string, number> | null = null;

export function clearGuestUsageCache(): void {
  generation += 1;
  owner = null;
  cachedUsage = null;
}

export function setGuestUsageIdentity(userId: string): void {
  if (owner?.userId === userId) return;
  clearGuestUsageCache();
  owner = { userId, generation };
}

export function captureGuestUsageOwner(userId?: string): GuestUsageOwner | null {
  return owner && (!userId || owner.userId === userId) ? owner : null;
}

export function isCurrentGuestUsageOwner(candidate: GuestUsageOwner | null): boolean {
  return candidate !== null && candidate === owner;
}

export function primeGuestUsage(usage: Record<string, number>, candidate: GuestUsageOwner | null): void {
  if (!isCurrentGuestUsageOwner(candidate)) return;
  // A prefetch started before a successful call must not roll its count back.
  const next = { ...cachedUsage };
  for (const [feature, count] of Object.entries(usage)) {
    next[feature] = Math.max(next[feature] ?? 0, count);
  }
  cachedUsage = next;
}

export function bumpGuestUsage(feature: string, candidate: GuestUsageOwner | null): void {
  if (!isCurrentGuestUsageOwner(candidate) || GUEST_AI_LIMITS[feature] == null) return;
  if (!cachedUsage) cachedUsage = {};
  cachedUsage[feature] = (cachedUsage[feature] ?? 0) + 1;
}

export function markGuestExhausted(feature: string | null, candidate: GuestUsageOwner | null): void {
  if (!isCurrentGuestUsageOwner(candidate) || !feature) return;
  const limit = GUEST_AI_LIMITS[feature];
  if (limit == null) return;
  if (!cachedUsage) cachedUsage = {};
  cachedUsage[feature] = limit;
}

export function guestFeatureExhausted(feature: string): boolean {
  if (!owner || cachedUsage == null) return false;
  const limit = GUEST_AI_LIMITS[feature];
  return limit != null && (cachedUsage[feature] ?? 0) >= limit;
}

export async function prefetchGuestUsage(userId: string): Promise<void> {
  const candidate = captureGuestUsageOwner(userId);
  if (!candidate) return;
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
    primeGuestUsage(usage, candidate);
  } catch {
    // The server remains the source of truth when the cache cannot be loaded.
  }
}
