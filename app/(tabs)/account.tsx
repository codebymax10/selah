import { useCallback, useEffect, useState } from 'react';
import { setPersonProperties, track } from '@/lib/analytics';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Share,
  useColorScheme,
} from 'react-native';
import SelahSpinner from '@/components/SelahSpinner';
import { useSafeInsets } from '@/lib/useSafeInsets';
import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useModalKeyboardLift } from '@/lib/keyboardPad';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { useLibrary } from '@/lib/useLibrary';
import { useAskHistory } from '@/lib/useAskHistory';
import { useSyncStatus } from '@/lib/useSyncStatus';
import { useGuestAiUsage } from '@/lib/aiQuota';
import type { SyncStatus } from '@/lib/userDataSync';
import { sendSupportMessage, SupportRateLimitError, SUPPORT_EMAIL, type SupportKind } from '@/lib/supportEmail';
import { useTranslation } from '@/lib/useTranslation';
import { useAppearancePreference, type AppearancePreference } from '@/lib/useAppearance';
import { useNotificationPreference, type NotificationPreference } from '@/lib/useNotificationPreference';
import { useNotificationRhythm, type NotificationRhythm } from '@/lib/useNotificationRhythm';
import { requestNotificationPermission } from '@/lib/notifications/scheduler';
import { enableNotificationsIfPermitted } from '@/lib/notifications/optIn';
import {
  effectiveNotificationPreference,
  useNotificationPermission,
} from '@/lib/notifications/useNotificationPermission';
import { NativeTabBar } from '@/modules/liquid-glass';
import WrapText from '@/components/WrapText';
import {
  EXPERIENCE_LABELS,
  useOnboardingProfile,
  type ExperienceLevel,
} from '@/lib/useOnboardingProfile';
import {
  BIBLE_TRANSLATIONS,
  getVisibleTranslations,
  hasHiddenTranslations,
  type Translation,
} from '@/constants/BibleBooks';
import { ACCOUNT_DELETION_URL, PRIVACY_POLICY_URL, TERMS_OF_USE_URL } from '@/constants/legalUrls';
import { getStoreSharePayload } from '@/lib/storeShare';
import StatusBarShield from '@/components/StatusBarShield';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = { duration: 640, easing: Easing.out(Easing.cubic) };

const EXPERIENCE_OPTIONS = Object.keys(EXPERIENCE_LABELS) as ExperienceLevel[];

const APPEARANCE_LABELS: Record<AppearancePreference, string> = {
  system: 'Match system',
  light: 'Light',
  dark: 'Dark',
};
const APPEARANCE_OPTIONS = Object.keys(APPEARANCE_LABELS) as AppearancePreference[];
const NOTIFICATION_RHYTHM_OPTIONS: { value: NotificationRhythm; label: string }[] = [
  { value: 'morning', label: 'Mornings' },
  { value: 'evening', label: 'Evenings' },
];
const NOTIFICATION_RHYTHM_LABELS: Record<NotificationRhythm, string> = {
  morning: 'Mornings',
  evening: 'Evenings',
};

function titleCase(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 45_000) return 'just now';
  const min = Math.round(diff / 60_000);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(diff / 3_600_000);
  if (hr < 24) return `${hr} hr ago`;
  const day = Math.round(diff / 86_400_000);
  if (day < 7) return day === 1 ? 'yesterday' : `${day} days ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Maps the raw sync state to a label + a palette tone key for the status dot.
function describeSync(
  state: { status: SyncStatus; lastSyncedAt: number | null },
  signedIn: boolean,
): { label: string; tone: 'accent' | 'ok' | 'danger' | 'ink4' } {
  if (!signedIn) return { label: 'Saved on this device', tone: 'ink4' };
  switch (state.status) {
    case 'syncing':
      return { label: 'Syncing your library…', tone: 'accent' };
    case 'error':
      return { label: 'Sync paused — will retry', tone: 'danger' };
    case 'synced':
    case 'idle':
      return state.lastSyncedAt
        ? { label: `Synced ${relativeTime(state.lastSyncedAt)}`, tone: 'ok' }
        : { label: 'Backed up to your account', tone: 'ok' };
  }
}

type Pal = (typeof palette)[keyof typeof palette];

export default function AccountScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeInsets();

  const {
    user,
    isGuest,
    isSignedIn,
    displayName,
    createAccount,
    mergeGuestIntoExistingAccount,
    signInToExistingAccount,
    signOut,
    updateDisplayName,
    deleteAccount,
  } = useAuth();
  const { deleteGuestData } = useGate();
  const { highlights, notes, reflections, insights, refresh, clearAll } = useLibrary();
  const { items: askItems, clearAll: clearAskHistory } = useAskHistory();
  const syncState = useSyncStatus();
  const { profile, update: updateProfile } = useOnboardingProfile();
  const [translation, setTranslation] = useTranslation();
  const [appearance, setAppearance] = useAppearancePreference();
  const [storedNotificationPreference, setNotificationPreference] = useNotificationPreference();
  const [notificationPermission, refreshNotificationPermission] = useNotificationPermission();
  // What THIS device actually does — see effectiveNotificationPreference.
  const notificationPreference = effectiveNotificationPreference(
    storedNotificationPreference,
    notificationPermission,
  );
  const [notificationRhythm, setNotificationRhythm] = useNotificationRhythm();
  const quota = useGuestAiUsage();
  const refreshQuota = quota.refresh;

  // A top-level tab always shows the tab bar when focused, so a full-screen route
  // that hid it (sign-in, journeys) can never leave it stuck hidden on Account.
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'ios') NativeTabBar.setVisible(true, true);
    refresh();
    refreshQuota();
    void refreshNotificationPermission();
  }, [refreshNotificationPermission, refresh, refreshQuota]));

  const name = profile?.name ?? displayName ?? 'Friend';
  const email = user?.email ?? null;
  const provider = user?.app_metadata?.provider;
  const hasAppleIdentity =
    user?.identities?.some(identity => identity.provider === 'apple') ||
    provider === 'apple' ||
    (Array.isArray(user?.app_metadata?.providers) && user.app_metadata.providers.includes('apple'));
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const translationMeta = BIBLE_TRANSLATIONS.find(t => t.value === translation) ?? BIBLE_TRANSLATIONS[0];

  useEffect(() => {
    if (!BIBLE_TRANSLATIONS.some(t => t.value === translation)) {
      setTranslation(BIBLE_TRANSLATIONS[0].value);
    }
  }, [translation, setTranslation]);

  const savedTotal = highlights.length + notes.length + reflections.length + insights.length;
  const sync = describeSync(syncState, isSignedIn);

  // Guest → real account. New identities link in place; returning accounts
  // require an explicit merge choice before the active user changes.
  const [pendingAuth, setPendingAuth] = useState<'apple' | 'google' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  async function runExistingAccountMerge(provider: 'apple' | 'google') {
    if (pendingAuth) return;
    setAuthError(null);
    setPendingAuth(provider);
    try {
      await mergeGuestIntoExistingAccount(provider);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Could not merge your guest progress.');
    } finally {
      setPendingAuth(null);
    }
  }

  async function runSignInWithoutMerge(provider: 'apple' | 'google') {
    if (pendingAuth) return;
    setAuthError(null);
    setPendingAuth(provider);
    try {
      await signInToExistingAccount(provider);
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Could not sign in. Please try again.');
    } finally {
      setPendingAuth(null);
    }
  }

  function confirmExistingAccountMerge(provider: 'apple' | 'google') {
    Alert.alert(
      'You already have an account',
      'Your highlighted verses, notes, and saved insights will be added to this account, and its current reading plan won’t be replaced. Add them, or sign in without them?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add my saved items',
          onPress: () => { runExistingAccountMerge(provider); },
        },
        {
          text: 'Sign in without them',
          style: 'destructive',
          onPress: () => { runSignInWithoutMerge(provider); },
        },
      ],
    );
  }

  async function handleCreateAccount(provider: 'apple' | 'google') {
    if (pendingAuth) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAuthError(null);
    setPendingAuth(provider);
    try {
      const result = await createAccount(provider);
      if (result.status === 'success') {
        track('account_upgraded', { provider });
        setPersonProperties({ auth_provider: provider });
      } else if (result.status === 'existing-account') {
        confirmExistingAccountMerge(result.provider);
      }
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setPendingAuth(null);
    }
  }

  // sheets / editing
  const [editingName, setEditingName] = useState(false);
  // Android keyboard lift for the centered edit-name / support dialogs (see
  // lib/keyboardPad). 'center' lifts the sheet by half the keyboard — the same
  // place bottom-padding the overlay used to re-center it, without the layout
  // cost. The lift wraps the sheet, not the overlay, so the dim stays put.
  const { liftStyle: modalKeyboardLift } = useModalKeyboardLift('center');
  const [nameDraft, setNameDraft] = useState('');
  const [experienceSheet, setExperienceSheet] = useState(false);
  const [appearanceSheet, setAppearanceSheet] = useState(false);
  const [translationSheet, setTranslationSheet] = useState(false);
  const [showMoreTranslations, setShowMoreTranslations] = useState(false);
  const [notificationSheet, setNotificationSheet] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deletingGuestData, setDeletingGuestData] = useState(false);

  // support compose
  const [supportKind, setSupportKind] = useState<SupportKind | null>(null);
  const [supportDraft, setSupportDraft] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  function closeTranslationSheet() {
    setTranslationSheet(false);
    setShowMoreTranslations(false);
  }

  function showNotificationSettingsPrompt() {
    Alert.alert(
      'Notifications are off',
      'Selah cannot send reminders until notifications are allowed in your device settings. After allowing them, return here and choose On again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: () => {
            Linking.openSettings().catch(() => {
              Alert.alert('Could not open Settings', 'Please open your device settings and allow notifications for Selah.');
            });
          },
        },
      ],
    );
  }

  async function setNotificationPreferenceWithPermission(next: NotificationPreference) {
    if (next === 'off') {
      setNotificationPreference('off');
      return;
    }

    // A denial is this device's answer only: leave the synced preference alone
    // so the reader's other devices keep their reminders.
    const outcome = await enableNotificationsIfPermitted(
      requestNotificationPermission,
      enabled => { if (enabled) setNotificationPreference('daily'); },
    );
    void refreshNotificationPermission();

    if (outcome !== 'error') {
      track('notification_optin', { granted: outcome === 'enabled', source: 'account' });
    }
    if (outcome === 'denied') {
      showNotificationSettingsPrompt();
    } else if (outcome === 'error') {
      Alert.alert('Could not enable notifications', 'Please try again.');
    }
  }

  function openEditName() {
    setNameDraft(profile?.name ?? displayName ?? '');
    setEditingName(true);
  }

  async function saveName() {
    const next = nameDraft.trim();
    setEditingName(false);
    if (!next || next === (profile?.name ?? '')) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Local onboarding profile is what Home reads. Only permanent accounts
    // mirror the display name to Supabase.
    await updateProfile({ name: next });
    if (isSignedIn) {
      try { await updateDisplayName(next); } catch { /* offline / no-op */ }
    }
  }

  function confirmClearLibrary() {
    Alert.alert(
      'Clear saved library?',
      'This permanently removes your highlights, notes, reflections, and insights. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => { clearAll(); } },
      ],
    );
  }

  function confirmClearAskHistory() {
    Alert.alert(
      'Clear ask history?',
      'This permanently removes your past questions and answers. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => { clearAskHistory(); } },
      ],
    );
  }

  async function runSignOut() {
    try {
      await signOut();
    } catch (e) {
      // Sign-out is local-only, so this is a device storage failure — rare, but
      // the reader would otherwise be left on Account wondering what happened.
      Alert.alert('Could not sign out', e instanceof Error ? e.message : 'Please try again.');
    }
  }

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { runSignOut(); } },
    ]);
  }

  async function runDeleteAccount() {
    if (deletingAccount) return;
    setDeletingAccount(true);
    try {
      await deleteAccount();
    } catch (e) {
      Alert.alert('Could not delete account', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setDeletingAccount(false);
    }
  }

  function confirmDeleteAccount() {
    if (deletingAccount) return;
    if (hasAppleIdentity && Platform.OS !== 'ios') {
      Alert.alert(
        'Delete account online?',
        'Apple-linked accounts on Android are deleted through Selah’s secure public request page.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open deletion page',
            onPress: () => {
              Linking.openURL(ACCOUNT_DELETION_URL).catch(() => {
                Alert.alert('Could not open page', ACCOUNT_DELETION_URL);
              });
            },
          },
        ],
      );
      return;
    }
    // Two-step confirm — this is permanent and server-side.
    Alert.alert(
      'Delete account?',
      hasAppleIdentity
        ? 'This permanently deletes your account and signs you out. You’ll confirm with Apple first so Selah can revoke its access.'
        : 'This permanently deletes your account and signs you out. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', 'Your account will be permanently removed.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete account', style: 'destructive', onPress: runDeleteAccount },
            ]),
        },
      ],
    );
  }

  async function runDeleteGuestData() {
    if (deletingGuestData) return;
    setDeletingGuestData(true);
    try {
      await deleteGuestData();
    } catch (e) {
      setDeletingGuestData(false);
      Alert.alert(
        'Could not delete guest data',
        e instanceof Error ? e.message : 'Please try again.',
      );
    }
  }

  function confirmDeleteGuestData() {
    if (deletingGuestData) return;
    Alert.alert(
      'Delete guest data?',
      'This permanently removes your local profile, library, reading progress, journeys, anonymous identity, and AI usage history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Are you sure?',
              'All guest data on this device will be permanently removed.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete guest data', style: 'destructive', onPress: runDeleteGuestData },
              ],
            ),
        },
      ],
    );
  }

  async function shareSelah() {
    try {
      await Share.share(getStoreSharePayload(Platform.OS));
    } catch {
      /* user dismissed the share sheet */
    }
  }

  function openSupport(kind: SupportKind) {
    setSupportDraft('');
    setSupportKind(kind);
  }

  function closeSupport() {
    if (sendingSupport) return;
    setSupportKind(null);
  }

  // Alternative to the in-app (database) submission: open the user's mail client
  // addressed to support, pre-filling the subject and anything already typed.
  async function emailSupport() {
    const kind = supportKind;
    const subject = kind === 'problem' ? 'Selah — Problem report' : 'Selah — Feedback';
    const body = supportDraft.trim();
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}${
      body ? `&body=${encodeURIComponent(body)}` : ''
    }`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No email app found', `Please email us at ${SUPPORT_EMAIL}.`);
    }
  }

  async function submitSupport() {
    const kind = supportKind;
    const message = supportDraft.trim();
    if (!kind || !message || sendingSupport) return;
    setSendingSupport(true);
    try {
      await sendSupportMessage(kind, message, { userId: user?.id, fromEmail: email, fromName: name });
      setSendingSupport(false);
      setSupportKind(null);
      Alert.alert('Thank you', 'Your message has been received. We read every one.');
    } catch (error) {
      setSendingSupport(false);
      if (error instanceof SupportRateLimitError) {
        Alert.alert('One moment', error.message);
      } else {
        Alert.alert('Could not send', `Please try again, or email us at ${SUPPORT_EMAIL}.`);
      }
    }
  }

  // staggered entry
  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(40, withTiming(1, EASE));
    a1.value = withDelay(140, withTiming(1, EASE));
    a2.value = withDelay(240, withTiming(1, EASE));
  }, [a0, a1, a2]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 14 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 14 }] }));

  const backdrop = scheme === 'dark' ? (
    <LinearGradient
      colors={['#171513', '#151312', '#121110']}
      locations={[0, 0.45, 1]}
      style={StyleSheet.absoluteFillObject}
    />
  ) : (
    <>
      <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
      <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.bgOverlay }]} />
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {backdrop}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ───────── Identity ───────── */}
        <Animated.View style={s0}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>ACCOUNT</Text>
          </View>

          <WrapText text={name} style={[styles.name, { color: p.ink }]} maxLines={2} />
          <Text style={[styles.identityMeta, { color: p.ink3 }]} numberOfLines={1}>
            {isSignedIn
              ? email ?? `Signed in${provider ? ` with ${titleCase(provider)}` : ''}`
              : 'Reading as a guest'}
          </Text>

          {/* Sync status — quiet line on the background, no box */}
          <View style={styles.syncRow}>
            <View style={[styles.syncDot, { backgroundColor: p[sync.tone] }]} />
            <Text style={[styles.syncText, { color: p.ink3 }]} numberOfLines={1}>{sync.label}</Text>
          </View>
          {/* Guests get a quiet "create account" pill; signed-in users need none.
              New identities link in place; returning accounts merge explicitly. */}
          {!isSignedIn && (
            <View style={styles.authActions}>
              {/* Native Apple sheet can't link to a guest — upgrade goes through the
                  web OAuth link flow (createAccount), so Apple shows on iOS only. */}
              {Platform.OS === 'ios' && (
                <Pressable
                  onPress={() => handleCreateAccount('apple')}
                  disabled={pendingAuth !== null}
                  style={({ pressed }) => [
                    styles.authBtn,
                    { backgroundColor: p.ctaFill, borderColor: p.accentBorder },
                    { opacity: pendingAuth && pendingAuth !== 'apple' ? 0.45 : pressed ? 0.6 : 1 },
                  ]}
                >
                  {pendingAuth === 'apple' ? (
                    <SelahSpinner size={20} color={p.accent} />
                  ) : (
                    <>
                      <Ionicons name="logo-apple" size={18} color={p.accent} />
                      <Text style={[styles.authBtnText, { color: p.accent }]}>Continue with Apple</Text>
                    </>
                  )}
                </Pressable>
              )}
              <Pressable
                onPress={() => handleCreateAccount('google')}
                disabled={pendingAuth !== null}
                style={({ pressed }) => [
                  styles.authBtn,
                  { backgroundColor: p.field, borderColor: p.cardBorder },
                  { opacity: pendingAuth && pendingAuth !== 'google' ? 0.45 : pressed ? 0.6 : 1 },
                ]}
              >
                {pendingAuth === 'google' ? (
                  <SelahSpinner size={20} color={p.accent} />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={18} color={p.ink2} />
                    <Text style={[styles.authBtnText, { color: p.ink2 }]}>Continue with Google</Text>
                  </>
                )}
              </Pressable>
              {authError && <WrapText text={authError} style={[styles.authError, { color: p.accent }]} />}
              <WrapText
                style={[styles.legal, { color: p.ink4 }]}
                segments={[
                  { text: 'By continuing you agree to our ' },
                  {
                    text: 'Terms',
                    style: [styles.legalLink, { color: p.ink3 }],
                    onPress: () => Linking.openURL(TERMS_OF_USE_URL).catch(() => {}),
                  },
                  { text: ' and ' },
                  {
                    text: 'Privacy Policy',
                    style: [styles.legalLink, { color: p.ink3 }],
                    onPress: () => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {}),
                  },
                  { text: '.' },
                ]}
              />
            </View>
          )}
        </Animated.View>

        {/* ───────── Profile ───────── */}
        <Animated.View style={s1}>
          {/* Free AI — guests only; shows how much of the free taste is left */}
          {quota.isGuest && (
            <>
              <SectionHeader label="Guidance" p={p} />
              <Section p={p}>
                {quota.items.map((it, i) => (
                  <QuotaRow
                    key={it.feature}
                    label={it.label}
                    remaining={it.remaining}
                    limit={it.limit}
                    last={i === quota.items.length - 1}
                    p={p}
                  />
                ))}
              </Section>
              <Text style={[styles.quotaCaption, { color: p.ink4 }]}>
                Free account = unlimited during launch.
              </Text>
            </>
          )}

          <SectionHeader label="Profile" p={p} />
          <Section p={p}>
            <Row label="Name" value={name} onPress={openEditName} p={p} last={!profile} />
            {profile && <Row label="Bible experience" value={EXPERIENCE_LABELS[profile.experience]} onPress={() => setExperienceSheet(true)} p={p} last />}
          </Section>
        </Animated.View>

        {/* ───────── Data & account ───────── */}
        <Animated.View style={s2}>
          <SectionHeader label="Preferences" p={p} />
          <Section p={p}>
            <Row label="Appearance" value={APPEARANCE_LABELS[appearance]} onPress={() => setAppearanceSheet(true)} p={p} />
            <Row label="Bible version" value={translationMeta.label} onPress={() => setTranslationSheet(true)} p={p} />
            <Row
              label="Notifications"
              value={notificationPreference === 'off' ? 'Off' : NOTIFICATION_RHYTHM_LABELS[notificationRhythm]}
              onPress={() => setNotificationSheet(true)}
              p={p}
              last
            />
          </Section>

          {(isGuest || savedTotal > 0 || askItems.length > 0) && (
            <>
              <SectionHeader label="Data & privacy" p={p} />
              <Section p={p}>
                {savedTotal > 0 && (
                  <Row
                    label="Clear saved library"
                    onPress={confirmClearLibrary}
                    danger
                    p={p}
                    last={askItems.length === 0 && !isGuest}
                  />
                )}
                {askItems.length > 0 && (
                  <Row
                    label="Clear ask history"
                    onPress={confirmClearAskHistory}
                    danger
                    p={p}
                    last={!isGuest}
                  />
                )}
                {isGuest && (
                  <Row
                    label={deletingGuestData ? 'Deleting guest data…' : 'Delete guest data'}
                    onPress={confirmDeleteGuestData}
                    danger
                    p={p}
                    last
                  />
                )}
              </Section>
            </>
          )}

          <SectionHeader label="Support" p={p} />
          <Section p={p}>
            <Row label="Send feedback" onPress={() => openSupport('feedback')} p={p} />
            <Row label="Report a problem" onPress={() => openSupport('problem')} p={p} />
            <Row label="Share Selah" onPress={shareSelah} p={p} last />
          </Section>

          {isSignedIn && (
            <>
              <SectionHeader label="Account" p={p} />
              <Section p={p}>
                <Row label="Sign out" onPress={confirmSignOut} accent p={p} />
                <Row
                  label={deletingAccount ? 'Deleting account…' : 'Delete account'}
                  onPress={confirmDeleteAccount}
                  danger
                  p={p}
                  last
                />
              </Section>
            </>
          )}

          <SectionHeader label="Legal" p={p} />
          <Section p={p}>
            <Row label="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})} p={p} />
            <Row label="Terms of Use" onPress={() => Linking.openURL(TERMS_OF_USE_URL).catch(() => {})} p={p} last />
          </Section>

          <Text style={[styles.version, { color: p.ink4 }]}>Selah · Version {version}</Text>
        </Animated.View>
      </ScrollView>
      <StatusBarShield background={backdrop} />

      {/* Edit name */}
      <Modal visible={editingName} animationType="fade" transparent onRequestClose={() => setEditingName(false)}>
        <Pressable style={styles.overlay} onPress={() => setEditingName(false)}>
          <Animated.View style={[styles.sheetLift, modalKeyboardLift]}>
          <Pressable style={[styles.nameSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]} onPress={() => {}}>
            <Text style={[styles.sheetKicker, { color: p.ink3 }]}>Your name</Text>
            <TextInput
              style={[styles.nameInput, { color: p.ink, borderColor: p.cardBorder, backgroundColor: p.field }]}
              value={nameDraft}
              onChangeText={setNameDraft}
              maxLength={50}
              placeholder="What should we call you?"
              placeholderTextColor={p.ink4}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={saveName}
              selectionColor={p.accent}
            />
            <View style={styles.nameActions}>
              <Pressable onPress={() => setEditingName(false)} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <Text style={[styles.nameCancel, { color: p.ink3 }]}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveName} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <Text style={[styles.nameSave, { color: p.accent }]}>Save</Text>
              </Pressable>
            </View>
          </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>

      {/* Support compose — feedback / problem report */}
      <Modal visible={supportKind !== null} animationType="fade" transparent onRequestClose={closeSupport}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <Pressable style={styles.overlay} onPress={closeSupport}>
            <Animated.View style={[styles.sheetLift, modalKeyboardLift]}>
            <Pressable style={[styles.nameSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]} onPress={() => {}}>
              <Text style={[styles.supportTitle, { color: p.ink }]}>
                {supportKind === 'problem' ? 'Report a problem' : 'Send feedback'}
              </Text>
              <WrapText
                text={supportKind === 'problem'
                  ? 'Tell us what went wrong, with as much detail as you can.'
                  : 'Share an idea, request, or anything on your mind.'}
                style={[styles.supportHint, { color: p.ink2 }]}
              />
              <TextInput
                style={[styles.supportInput, { color: p.ink, borderColor: p.cardBorder, backgroundColor: p.field }]}
                value={supportDraft}
                onChangeText={setSupportDraft}
                placeholder={supportKind === 'problem' ? 'Describe the problem…' : 'Write your message…'}
                placeholderTextColor={p.ink3}
                autoFocus
                multiline
                textAlignVertical="top"
                selectionColor={p.accent}
                editable={!sendingSupport}
              />
              <Pressable
                onPress={emailSupport}
                hitSlop={6}
                disabled={sendingSupport}
                style={({ pressed }) => [styles.supportEmailRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Ionicons name="mail-outline" size={14} color={p.ink3} />
                <Text style={[styles.supportEmailLink, { color: p.ink3 }]}>
                  Prefer email? Write to us directly
                </Text>
              </Pressable>
              <View style={styles.nameActions}>
                <Pressable onPress={closeSupport} hitSlop={8} disabled={sendingSupport} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  <Text style={[styles.nameCancel, { color: p.ink3 }]}>Cancel</Text>
                </Pressable>
                <Pressable onPress={submitSupport} hitSlop={8} disabled={sendingSupport || supportDraft.trim() === ''} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  {sendingSupport ? (
                    <SelahSpinner size={20} color={p.accent} />
                  ) : (
                    <Text style={[styles.nameSave, { color: supportDraft.trim() === '' ? p.ink4 : p.accent }]}>Send</Text>
                  )}
                </Pressable>
              </View>
            </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Experience — the one profile field that affects app behavior (Ask depth) */}
      <OptionSheet
        visible={experienceSheet}
        title="Bible experience"
        options={EXPERIENCE_OPTIONS.map(v => ({ value: v, label: EXPERIENCE_LABELS[v] }))}
        current={profile?.experience ?? ''}
        onSelect={v => { updateProfile({ experience: v as ExperienceLevel }); setExperienceSheet(false); }}
        onClose={() => setExperienceSheet(false)}
        p={p}
      />

      {/* Appearance — the app-wide Light/Dark/System preference */}
      <OptionSheet
        visible={appearanceSheet}
        title="Appearance"
        options={APPEARANCE_OPTIONS.map(v => ({ value: v, label: APPEARANCE_LABELS[v] }))}
        current={appearance}
        onSelect={v => {
          const next = v as AppearancePreference;
          setAppearance(next);
          track('appearance_changed', { appearance: next });
          setAppearanceSheet(false);
        }}
        onClose={() => setAppearanceSheet(false)}
        p={p}
      />

      <TranslationSheet
        visible={translationSheet}
        current={translation}
        showMore={showMoreTranslations}
        onShowMore={() => setShowMoreTranslations(true)}
        onSelect={(next) => {
          setTranslation(next);
          closeTranslationSheet();
        }}
        onClose={closeTranslationSheet}
        p={p}
      />

      <NotificationSheet
        visible={notificationSheet}
        preference={notificationPreference}
        rhythm={notificationRhythm}
        onSetPreference={(next) => { void setNotificationPreferenceWithPermission(next); }}
        onSetRhythm={setNotificationRhythm}
        onClose={() => setNotificationSheet(false)}
        p={p}
      />
    </View>
  );
}

function SectionHeader({ label, p }: { label: string; p: Pal }) {
  return <Text style={[styles.sectionHeader, { color: p.ink3 }]}>{label}</Text>;
}

function Section({ children, p }: { children: React.ReactNode; p: Pal }) {
  return (
    <View style={[styles.section, { backgroundColor: p.sectionFill, borderColor: p.cardBorder }]}>
      {children}
    </View>
  );
}

function Row({
  label,
  value,
  onPress,
  p,
  last,
  accent,
  danger,
}: {
  label: string;
  value?: string | null;
  onPress: () => void;
  p: Pal;
  last?: boolean;
  accent?: boolean;
  danger?: boolean;
}) {
  const labelColor = danger ? p.danger : accent ? p.accent : p.ink2;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.55 : 1 }]}>
      <View style={styles.rowInner}>
        <Text style={[styles.rowLabel, { color: labelColor }]}>{label}</Text>
        <View style={styles.rowRight}>
          {value != null && value !== '' && (
            <Text style={[styles.rowValue, { color: p.ink3 }]} numberOfLines={1}>{value}</Text>
          )}
          {!accent && !danger && <Text style={[styles.rowChevron, { color: p.ink4 }]}>›</Text>}
        </View>
      </View>
      {!last && <View style={[styles.rowDivider, { backgroundColor: p.rule }]} />}
    </Pressable>
  );
}

// A static, non-pressable row for the guest "Free AI" counter — same divider
// rhythm as Row, but shows "N of M left" instead of a chevron.
function QuotaRow({
  label,
  remaining,
  limit,
  last,
  p,
}: {
  label: string;
  remaining: number;
  limit: number;
  last?: boolean;
  p: Pal;
}) {
  const out = remaining <= 0;
  return (
    <View style={styles.row}>
      <View style={styles.rowInner}>
        <Text style={[styles.rowLabel, { color: p.ink2 }]}>{label}</Text>
        <Text style={[styles.quotaValue, { color: out ? p.danger : p.ink3 }]}>
          {out ? 'Used up' : `${remaining} of ${limit} left`}
        </Text>
      </View>
      {!last && <View style={[styles.rowDivider, { backgroundColor: p.rule }]} />}
    </View>
  );
}

function OptionSheet({
  visible,
  title,
  options,
  current,
  multi,
  max,
  onSelect,
  onSelectMulti,
  onClose,
  p,
}: {
  visible: boolean;
  title: string;
  options: { value: string; label: string }[];
  current: string | string[];
  multi?: boolean;
  max?: number;
  onSelect?: (value: string) => void;
  onSelectMulti?: (next: string[]) => void;
  onClose: () => void;
  p: Pal;
}) {
  const selected = Array.isArray(current) ? current : [current];

  function toggle(value: string) {
    if (multi) {
      const has = selected.includes(value);
      let next: string[];
      if (has) {
        next = selected.filter(v => v !== value);
        if (next.length === 0) return; // keep at least one
      } else {
        if (max && selected.length >= max) return; // cap reached
        next = [...selected, value];
      }
      Haptics.selectionAsync();
      onSelectMulti?.(next);
    } else {
      Haptics.selectionAsync();
      onSelect?.(value);
    }
  }

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={[styles.optionSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]}>
          <Text style={[styles.sheetKicker, styles.sheetKickerPad, { color: p.ink3 }]}>{title}</Text>
          {options.map(opt => {
            const active = selected.includes(opt.value);
            return (
              <Pressable
                key={opt.value}
                onPress={() => toggle(opt.value)}
                style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.optionLabel, { color: active ? p.accent : p.ink }]}>{opt.label}</Text>
                {active && <View style={[styles.optionDot, { backgroundColor: p.accent }]} />}
              </Pressable>
            );
          })}
          {multi && (
            <Pressable onPress={onClose} hitSlop={8} style={({ pressed }) => [styles.sheetDone, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.sheetDoneText, { color: p.accent }]}>Done</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    </Modal>
  );
}

// Notifications config in one menu: a yes/no (On / Off) and — once On — the
// Morning/Evening choice revealed in the same sheet. Replaces the switch + a
// separate "When" row. Stays open while configuring; "Done" dismisses.
function NotificationSheet({
  visible,
  preference,
  rhythm,
  onSetPreference,
  onSetRhythm,
  onClose,
  p,
}: {
  visible: boolean;
  preference: NotificationPreference;
  rhythm: NotificationRhythm;
  onSetPreference: (next: NotificationPreference) => void;
  onSetRhythm: (next: NotificationRhythm) => void;
  onClose: () => void;
  p: Pal;
}) {
  const on = preference !== 'off';
  const ON_OFF: { value: NotificationPreference; label: string }[] = [
    { value: 'daily', label: 'On' },
    { value: 'off', label: 'Off' },
  ];
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={[styles.optionSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]}>
          <Text style={[styles.sheetKicker, styles.sheetKickerPad, { color: p.ink3 }]}>Notifications</Text>
          {ON_OFF.map(opt => {
            const active = preference === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => { Haptics.selectionAsync(); onSetPreference(opt.value); }}
                style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.optionLabel, { color: active ? p.accent : p.ink }]}>{opt.label}</Text>
                {active && <View style={[styles.optionDot, { backgroundColor: p.accent }]} />}
              </Pressable>
            );
          })}

          {on && (
            <>
              <View style={[styles.rowDivider, { backgroundColor: p.rule, marginVertical: 6 }]} />
              <Text style={[styles.sheetKicker, styles.sheetKickerPad, { color: p.ink3 }]}>When</Text>
              {NOTIFICATION_RHYTHM_OPTIONS.map(opt => {
                const active = rhythm === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => { Haptics.selectionAsync(); onSetRhythm(opt.value); }}
                    style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.6 : 1 }]}
                  >
                    <Text style={[styles.optionLabel, { color: active ? p.accent : p.ink }]}>{opt.label}</Text>
                    {active && <View style={[styles.optionDot, { backgroundColor: p.accent }]} />}
                  </Pressable>
                );
              })}
            </>
          )}

          <Pressable onPress={onClose} hitSlop={8} style={({ pressed }) => [styles.sheetDone, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.sheetDoneText, { color: p.accent }]}>Done</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

function TranslationSheet({
  visible,
  current,
  showMore,
  onShowMore,
  onSelect,
  onClose,
  p,
}: {
  visible: boolean;
  current: Translation;
  showMore: boolean;
  onShowMore: () => void;
  onSelect: (value: Translation) => void;
  onClose: () => void;
  p: Pal;
}) {
  const visibleTranslations = getVisibleTranslations(BIBLE_TRANSLATIONS, showMore);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.translationOverlay} onPress={onClose}>
        <View style={[styles.translationSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]}>
          <Text style={[styles.translationSheetTitle, { color: p.ink3 }]}>
            BIBLE VERSION
          </Text>
          {visibleTranslations.map(({ label, value, description }) => {
            const active = current === value;
            return (
              <Pressable
                key={value}
                onPress={() => { if (!active) Haptics.selectionAsync(); onSelect(value); }}
                style={({ pressed }) => [styles.translationRow, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={styles.translationRowText}>
                  <Text style={[styles.translationRowLabel, { color: active ? p.accent : p.ink }]}>
                    {label}
                  </Text>
                  <Text style={[styles.translationRowName, { color: p.ink3 }]} numberOfLines={1}>
                    {description}
                  </Text>
                </View>
                {active && <Ionicons name="checkmark" size={18} color={p.accent} />}
              </Pressable>
            );
          })}
          {!showMore && hasHiddenTranslations(BIBLE_TRANSLATIONS) && (
            <Pressable
              onPress={onShowMore}
              style={({ pressed }) => [
                styles.showMoreTranslationsRow,
                { borderTopColor: p.rule, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Text style={[styles.showMoreTranslationsText, { color: p.accent }]}>Show more translations</Text>
              <Ionicons name="chevron-down" size={15} color={p.accent} />
            </Pressable>
          )}
        </View>
      </Pressable>
    </Modal>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.30)',
    sectionFill: 'rgba(255, 252, 247, 0.55)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    sheet: '#FBF7F1',
    field: 'rgba(120, 92, 60, 0.05)',
    shadow: '#3A2716',
    rule: 'rgba(120, 92, 60, 0.13)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
    accentBorder: 'rgba(181, 98, 46, 0.30)',
    ctaFill: 'rgba(181, 98, 46, 0.10)',
    danger: '#A23A2C',
    ok: '#5E7B57',
  },
  dark: {
    bg: '#151312',
    bgOverlay: 'transparent',
    sectionFill: 'rgba(255, 255, 255, 0.09)',
    cardBorder: 'rgba(255, 255, 255, 0.17)',
    sheet: '#262523',
    field: 'rgba(255, 255, 255, 0.09)',
    shadow: '#000000',
    rule: 'rgba(255, 255, 255, 0.15)',
    ink: '#F6F4F0',
    ink2: '#E6E3DD',
    ink3: '#C9C5BD',
    ink4: '#A8A49C',
    accent: '#E0A672',
    accentBorder: 'rgba(216, 155, 102, 0.38)',
    ctaFill: 'rgba(216, 155, 102, 0.14)',
    danger: '#E08672',
    ok: '#8FB086',
  },
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 22 },

  // ── Identity
  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 18, paddingHorizontal: 4 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1 },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  name: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.8,
    includeFontPadding: false,
    paddingHorizontal: 4,
  },
  identityMeta: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 16,
    letterSpacing: 0.1,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  syncDot: { width: 7, height: 7, borderRadius: 3.5 },
  syncText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, letterSpacing: 0.1 },
  authActions: { marginTop: 22, gap: 10 },
  authBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 54,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  authBtnText: { fontFamily: 'Newsreader_500Medium', fontSize: 17, letterSpacing: 0.1 },
  authError: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 4,
  },
  legal: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 8,
  },
  legalLink: {
    fontFamily: 'Newsreader_500Medium_Italic',
    textDecorationLine: 'underline',
  },

  // ── Sections
  sectionHeader: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 11,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    marginTop: 30,
    marginBottom: 10,
    marginLeft: 6,
  },
  section: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },

  // ── Rows
  row: {},
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingVertical: 16,
  },
  rowLabel: { fontFamily: 'Newsreader_400Regular', fontSize: 17.5, letterSpacing: 0.1, flexShrink: 0 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, justifyContent: 'flex-end' },
  rowValue: { fontFamily: 'Newsreader_400Regular', fontSize: 16, letterSpacing: 0.1, flexShrink: 1, textAlign: 'right' },
  rowChevron: { fontFamily: 'Newsreader_400Regular', fontSize: 20, marginTop: -2 },
  rowDivider: { height: StyleSheet.hairlineWidth },
  quotaValue: { fontFamily: 'Newsreader_400Regular', fontSize: 15.5, letterSpacing: 0.1 },
  quotaCaption: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 13.5,
    letterSpacing: 0.1,
    marginTop: 10,
    marginLeft: 6,
  },

  // ── Footer
  version: { fontFamily: 'Newsreader_400Regular', fontSize: 13, letterSpacing: 0.2, textAlign: 'center', marginTop: 32 },

  // ── Overlays / sheets
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 8, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  sheetLift: { alignSelf: 'stretch' },
  nameSheet: {
    width: '100%',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  sheetKicker: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, marginBottom: 14 },
  sheetKickerPad: { paddingHorizontal: 22, marginBottom: 6, marginTop: 4 },
  nameInput: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'Newsreader_400Regular',
    fontSize: 19,
    letterSpacing: 0.1,
  },
  nameActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 24, marginTop: 18 },
  nameCancel: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 16 },
  nameSave: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 16 },
  supportTitle: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 22,
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  supportHint: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 16,
  },
  supportInput: {
    minHeight: 120,
    maxHeight: 220,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: 'Newsreader_400Regular',
    fontSize: 18,
    lineHeight: 26,
    letterSpacing: 0.1,
  },
  supportEmailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 2,
  },
  supportEmailLink: {
    fontFamily: 'Newsreader_500Medium',
    fontSize: 14,
    letterSpacing: 0.1,
  },

  optionSheet: {
    width: '100%',
    borderRadius: 22,
    paddingTop: 18,
    paddingBottom: 10,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 15,
  },
  optionLabel: { fontFamily: 'Newsreader_400Regular', fontSize: 18, letterSpacing: 0.1 },
  optionDot: { width: 6, height: 6, borderRadius: 3 },
  sheetDone: { alignSelf: 'flex-end', paddingHorizontal: 24, paddingVertical: 12, marginTop: 2 },
  sheetDoneText: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 16, letterSpacing: 0.2 },
  translationOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  translationSheet: {
    width: '100%',
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  translationSheetTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  translationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  translationRowText: {
    flex: 1,
  },
  translationRowLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  translationRowName: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  showMoreTranslationsRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  showMoreTranslationsText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
