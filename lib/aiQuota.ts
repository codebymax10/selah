import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/AuthContext';
import type { AiFeature } from '@/lib/openRouterProxy';

// CLIENT-SIDE MIRROR of the edge function's GUEST_LIMITS
// (supabase/functions/openrouter-chat/index.ts). This is for DISPLAY ONLY — the
// edge function remains the single source of truth that actually enforces the
// limits. If you change the numbers there, change them here too (or the "N left"
// shown to guests will be off; enforcement stays correct regardless).
export const GUEST_AI_LIMITS: Record<string, number> = {
  journey: 2,
  journey_day: 14,
  ask: 3,
  explanation: 5,
  extra: 4,
};

// What to show, in order, with human labels. Trim this list if you'd rather not
// surface every bucket to guests.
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
// policy) and computes how many free uses are left per feature. Returns
// isGuest=false for real accounts (which are unlimited — no counter to show).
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
      setCounts(next);
    } catch {
      // Table not deployed yet / offline → treat as nothing used (shows full).
      setCounts({});
    } finally {
      setLoading(false);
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
