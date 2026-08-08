import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

const completedCleanups = new Set<string>();
const runningCleanups = new Map<string, Promise<void>>();

/**
 * Removes app content uploaded by older builds for an anonymous user while
 * deliberately preserving the auth identity and `ai_usage` quota counters.
 *
 * The database RPC is atomic and verifies that the caller is still anonymous,
 * preventing a guest-to-account upgrade race from deleting permanent data.
 */
export function purgeRemoteGuestAppData(user: User): Promise<void> {
  if (!user.is_anonymous || completedCleanups.has(user.id)) return Promise.resolve();

  const running = runningCleanups.get(user.id);
  if (running) return running;

  const cleanup = (async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const activeUser = sessionData.session?.user;
    if (activeUser?.id !== user.id || activeUser.is_anonymous !== true) return;

    const { error } = await supabase.rpc('purge_anonymous_user_app_data');
    if (error) throw error;

    completedCleanups.add(user.id);
  })().finally(() => {
    runningCleanups.delete(user.id);
  });

  runningCleanups.set(user.id, cleanup);
  return cleanup;
}
