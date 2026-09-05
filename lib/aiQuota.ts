import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';
import type { AiFeature } from '@/lib/openRouterProxy';
import { GUEST_AI_LIMITS, primeGuestUsage, captureGuestUsageOwner, isCurrentGuestUsageOwner } from '@/lib/guestQuotaCache';

// What to show, in order, with human labels. Trim this list if you'd rather not
// surface every bucket to guests. (Limits themselves live in guestQuotaCache.ts,
// which mirrors the edge function's GUEST_LIMITS.)
export const GUEST_AI_DISPLAY: { feature: AiFeature; label: string }[] = [
  { feature: 'ask', label: 'Ask Selah' },
  { feature: 'explanation', label: 'Verse explanations' },
  { feature: 'journey', label: 'Custom journeys' },
  { feature: 'journey_day', label: 'Journey readings' },
  { feature: 'extra', label: 'Prayers & devotionals' },
];

export type GuestAiRemaining = {
  feature: AiFeature;
  label: string;
  used: number;
  limit: number;
  remaining: number;
};

// Reads the guest's own ai_usage rows (allowed by the ai_usage_select_own RLS
// policy) and computes how many free uses are left per feature. Also primes the
// instant-block cache. Returns isGuest=false for real accounts (unlimited).
export function useGuestAiUsage() {
  const { user, isGuest } = useAuth();
  const userId = user?.id ?? null;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId || !isGuest) {
      setCounts({});
      setLoading(false);
      return;
    }
    const owner = captureGuestUsageOwner(userId);
    try {
      const { data, error } = await supabase
        .from('ai_usage')
        .select('feature, count')
        .eq('user_id', userId);
      if (error) throw error;
      const next: Record<string, number> = {};
      for (const row of (data ?? []) as { feature: string; count: number }[]) {
        next[row.feature] = row.count;
      }
      if (!isCurrentGuestUsageOwner(owner)) return;
      setCounts(next);
      primeGuestUsage(next, owner); // keep the instant-block cache fresh
    } catch {
      // Table not deployed yet / offline → treat as nothing used (shows full).
      if (isCurrentGuestUsageOwner(owner)) setCounts({});
    } finally {
      if (isCurrentGuestUsageOwner(owner)) setLoading(false);
    }
  }, [userId, isGuest]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const items: GuestAiRemaining[] = GUEST_AI_DISPLAY.map(({ feature, label }) => {
    const limit = GUEST_AI_LIMITS[feature];
    const used = counts[feature] ?? 0;
    return { feature, label, used, limit, remaining: Math.max(0, limit - used) };
  });

  return { isGuest, loading, items, refresh };
}
