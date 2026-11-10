import { ACTS_DETOURS } from '@/constants/bookJourneys/detours-acts';
import { MARK_DETOURS } from '@/constants/bookJourneys/detours-mark';
import type { DetourContent } from '@/constants/bookJourneys/specials';

// The road's nine detours (ROAD.md), keyed by stop: 'mark:4:detour' etc.
export const DETOURS: Record<string, DetourContent> = { ...MARK_DETOURS, ...ACTS_DETOURS };
