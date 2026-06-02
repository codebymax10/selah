import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useAuth } from '@/lib/AuthContext';
import { useGate } from '@/lib/GateContext';
import { useLibrary } from '@/lib/useLibrary';
import { useTranslation } from '@/lib/useTranslation';
import { useAppearance } from '@/lib/useAppearance';
import {
  EXPERIENCE_LABELS,
  NEED_LABELS,
  REASON_LABELS,
  useOnboardingProfile,
} from '@/lib/useOnboardingProfile';
import type { Translation } from '@/constants/BibleBooks';
import type { AppearanceMode } from '@/lib/useAppearance';

const BACKGROUND_TEXTURE = require('../../assets/images/home-parchment-bg.png');
const EASE = { duration: 640, easing: Easing.out(Easing.cubic) };

const TRANSLATION_LABELS: Record<Translation, string> = {
  kjv: 'King James',
  web: 'World English',
};
const APPEARANCE_LABELS: Record<AppearanceMode, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

function titleCase(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function formatMonthYear(iso: string | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export default function AccountScreen() {
  const scheme = useColorScheme() ?? 'light';
  const p = palette[scheme];
  const insets = useSafeAreaInsets();

  const { user, session, displayName, signOut, updateDisplayName } = useAuth();
  const { restartOnboarding, exitGuest } = useGate();
  const { highlights, notes, reflections, insights, refresh } = useLibrary();
  const { profile, update: updateProfile } = useOnboardingProfile();
  const [translation, setTranslation] = useTranslation();
  const [appearance, setAppearance] = useAppearance();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const name = profile?.name ?? displayName ?? 'Friend';
  const provider = user?.app_metadata?.provider;
  const memberSince = formatMonthYear(user?.created_at);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const booksTouched = useMemo(() => {
    const ids = new Set<string>();
    highlights.forEach(h => ids.add(h.bookId));
    notes.forEach(n => ids.add(n.bookId));
    reflections.forEach(r => ids.add(r.bookId));
    insights.forEach(i => i.passages.forEach(pp => pp.bookId && ids.add(pp.bookId)));
    return ids.size;
  }, [highlights, notes, reflections, insights]);

  const stats = [
    { label: 'Highlights', value: highlights.length },
    { label: 'Notes', value: notes.length },
    { label: 'Reflections', value: reflections.length },
    { label: 'Insights', value: insights.length },
  ];

  // sheets / editing
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [translationSheet, setTranslationSheet] = useState(false);
  const [appearanceSheet, setAppearanceSheet] = useState(false);

  function openEditName() {
    setNameDraft(profile?.name ?? displayName ?? '');
    setEditingName(true);
  }

  async function saveName() {
    const next = nameDraft.trim();
    setEditingName(false);
    if (!next || next === (profile?.name ?? '')) return;
    // Local onboarding profile is what Home reads; mirror to the account too.
    await updateProfile({ name: next });
    try { await updateDisplayName(next); } catch { /* offline / no-op */ }
  }

  function confirmRestartOnboarding() {
    Alert.alert(
      'Restart setup?',
      'This replaces your Selah preferences. Saved notes, highlights, and reading history stay.',
      [
        { text: 'Cancel', style: 'cancel' },
        // The gate redirects to /onboarding once the profile is cleared.
        { text: 'Restart', style: 'default', onPress: () => { restartOnboarding(); } },
      ],
    );
  }

  // staggered entry
  const a0 = useSharedValue(0);
  const a1 = useSharedValue(0);
  const a2 = useSharedValue(0);
  const a3 = useSharedValue(0);
  const a4 = useSharedValue(0);

  useEffect(() => {
    a0.value = withDelay(40, withTiming(1, EASE));
    a1.value = withDelay(150, withTiming(1, EASE));
    a2.value = withDelay(260, withTiming(1, EASE));
    a3.value = withDelay(370, withTiming(1, EASE));
    a4.value = withDelay(470, withTiming(1, EASE));
  }, [a0, a1, a2, a3, a4]);

  const s0 = useAnimatedStyle(() => ({ opacity: a0.value, transform: [{ translateY: (1 - a0.value) * 10 }] }));
  const s1 = useAnimatedStyle(() => ({ opacity: a1.value, transform: [{ translateY: (1 - a1.value) * 16 }] }));
  const s2 = useAnimatedStyle(() => ({ opacity: a2.value, transform: [{ translateY: (1 - a2.value) * 16 }] }));
  const s3 = useAnimatedStyle(() => ({ opacity: a3.value, transform: [{ translateY: (1 - a3.value) * 16 }] }));
  const s4 = useAnimatedStyle(() => ({ opacity: a4.value }));

  const blurIntensity = scheme === 'dark' ? 30 : 46;
  const blurTint = scheme === 'dark' ? 'dark' : 'light';

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {scheme === 'dark' ? (
        <LinearGradient
          colors={['#151515', '#101112', '#0A0B0D']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFillObject}
        />
      ) : (
        <>
          <Image source={BACKGROUND_TEXTURE} contentFit="cover" style={StyleSheet.absoluteFillObject} transition={0} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.bgOverlay }]} />
        </>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 120 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ───────── Identity ───────── */}
        <Animated.View style={[styles.identity, s0]}>
          <View style={styles.datelineRow}>
            <View style={[styles.datelineTick, { backgroundColor: p.accent }]} />
            <Text style={[styles.dateline, { color: p.ink4 }]}>ACCOUNT</Text>
          </View>
          <Text style={[styles.name, { color: p.ink }]} numberOfLines={2}>{name}</Text>
          <Text style={[styles.identityMeta, { color: p.ink3 }]}>
            {session
              ? `Signed in${provider ? ` with ${titleCase(provider)}` : ''}${memberSince ? ` · since ${memberSince}` : ''}`
              : 'Reading as a guest'}
          </Text>
          <Pressable onPress={openEditName} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
            <Text style={[styles.editLink, { color: p.accent }]}>Edit name →</Text>
          </Pressable>
        </Animated.View>

        {/* ───────── Your reading (featured) ───────── */}
        <Animated.View style={s1}>
          <BlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={[styles.card, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.verseFill }]} />
            <View style={styles.kickerRow}>
              <View style={[styles.eyebrowDot, { backgroundColor: p.accent }]} />
              <Text style={[styles.kicker, { color: p.accent }]}>Your reading</Text>
            </View>
            <View style={styles.statGrid}>
              {stats.map(stat => (
                <View key={stat.label} style={styles.statTile}>
                  <Text style={[styles.statValue, { color: p.ink }]}>{stat.value}</Text>
                  <Text style={[styles.statLabel, { color: p.ink3 }]}>{stat.label}</Text>
                </View>
              ))}
            </View>
            <View style={[styles.statRule, { backgroundColor: p.rule }]} />
            <Text style={[styles.statFooter, { color: p.ink3 }]}>
              {booksTouched > 0
                ? `Across ${booksTouched} ${booksTouched === 1 ? 'book' : 'books'}${memberSince ? ` · since ${memberSince}` : ''}`
                : 'Your highlights and notes will gather here.'}
            </Text>
          </BlurView>
        </Animated.View>

        {/* ───────── Your rhythm (onboarding setup) ───────── */}
        {profile && (
          <Animated.View style={s2}>
            <BlurView
              intensity={blurIntensity}
              tint={blurTint}
              style={[styles.card, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
            >
              <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.cardFill }]} />
              <Text style={[styles.kicker, styles.kickerSpaced, { color: p.ink3 }]}>Your rhythm</Text>

              <RhythmRow label="Here to" value={REASON_LABELS[profile.reason]} p={p} />
              <RhythmRow label="Faith" value={EXPERIENCE_LABELS[profile.experience]} p={p} />
              <RhythmRow label="Tending to" value={profile.needs.map(n => NEED_LABELS[n]).join(', ')} p={p} last />

              <Pressable onPress={confirmRestartOnboarding} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                <Text style={[styles.rhythmLink, { color: p.accent }]}>Restart setup →</Text>
              </Pressable>
            </BlurView>
          </Animated.View>
        )}

        {/* ───────── Reading settings ───────── */}
        <Animated.View style={s3}>
          <BlurView
            intensity={blurIntensity}
            tint={blurTint}
            style={[styles.card, { borderColor: p.cardBorder, shadowColor: p.shadow }]}
          >
            <View style={[StyleSheet.absoluteFillObject, { backgroundColor: p.cardFill }]} />
            <Text style={[styles.kicker, styles.kickerSpaced, { color: p.ink3 }]}>Reading</Text>

            <SettingRow
              label="Translation"
              value={TRANSLATION_LABELS[translation]}
              onPress={() => setTranslationSheet(true)}
              p={p}
            />
            <View style={[styles.rowRule, { backgroundColor: p.rule }]} />
            <SettingRow
              label="Appearance"
              value={APPEARANCE_LABELS[appearance]}
              onPress={() => setAppearanceSheet(true)}
              p={p}
            />
          </BlurView>
        </Animated.View>

        {/* ───────── Sign in/out / about ───────── */}
        <Animated.View style={[styles.footer, s4]}>
          {session ? (
            <Pressable onPress={signOut} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text style={[styles.signOut, { color: p.accent }]}>Sign out</Text>
            </Pressable>
          ) : (
            // Leaving guest mode drops the user back through the gate to sign-in.
            <Pressable onPress={exitGuest} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text style={[styles.signOut, { color: p.accent }]}>Sign in or create account</Text>
            </Pressable>
          )}
          <Text style={[styles.version, { color: p.ink4 }]}>Selah · Version {version}</Text>
        </Animated.View>
      </ScrollView>

      {/* Edit name */}
      <Modal visible={editingName} animationType="fade" transparent onRequestClose={() => setEditingName(false)}>
        <Pressable style={styles.overlay} onPress={() => setEditingName(false)}>
          <Pressable style={[styles.nameSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]} onPress={() => {}}>
            <Text style={[styles.sheetKicker, { color: p.ink3 }]}>Your name</Text>
            <TextInput
              style={[styles.nameInput, { color: p.ink, borderColor: p.cardBorder, backgroundColor: p.field }]}
              value={nameDraft}
              onChangeText={setNameDraft}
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
        </Pressable>
      </Modal>

      {/* Translation sheet */}
      <OptionSheet
        visible={translationSheet}
        title="Translation"
        options={[
          { value: 'kjv', label: TRANSLATION_LABELS.kjv },
          { value: 'web', label: TRANSLATION_LABELS.web },
        ]}
        current={translation}
        onSelect={v => { setTranslation(v as Translation); setTranslationSheet(false); }}
        onClose={() => setTranslationSheet(false)}
        p={p}
      />

      {/* Appearance sheet */}
      <OptionSheet
        visible={appearanceSheet}
        title="Appearance"
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        current={appearance}
        onSelect={v => { setAppearance(v as AppearanceMode); setAppearanceSheet(false); }}
        onClose={() => setAppearanceSheet(false)}
        p={p}
      />
    </View>
  );
}

function RhythmRow({
  label,
  value,
  p,
  last,
}: {
  label: string;
  value: string;
  p: (typeof palette)[keyof typeof palette];
  last?: boolean;
}) {
  return (
    <View style={[styles.rhythmRow, last && styles.rhythmRowLast]}>
      <Text style={[styles.rhythmLabel, { color: p.ink4 }]}>{label}</Text>
      <Text style={[styles.rhythmValue, { color: p.ink2 }]}>{value}</Text>
    </View>
  );
}

function SettingRow({
  label,
  value,
  onPress,
  p,
}: {
  label: string;
  value: string;
  onPress: () => void;
  p: (typeof palette)[keyof typeof palette];
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={[styles.settingLabel, { color: p.ink2 }]}>{label}</Text>
      <View style={styles.settingValueWrap}>
        <Text style={[styles.settingValue, { color: p.accent }]}>{value}</Text>
        <Text style={[styles.settingChevron, { color: p.ink4 }]}>›</Text>
      </View>
    </Pressable>
  );
}

function OptionSheet({
  visible,
  title,
  options,
  current,
  onSelect,
  onClose,
  p,
}: {
  visible: boolean;
  title: string;
  options: { value: string; label: string }[];
  current: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  p: (typeof palette)[keyof typeof palette];
}) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={[styles.optionSheet, { backgroundColor: p.sheet, shadowColor: p.shadow }]}>
          <Text style={[styles.sheetKicker, styles.sheetKickerPad, { color: p.ink3 }]}>{title}</Text>
          {options.map(opt => {
            const active = opt.value === current;
            return (
              <Pressable
                key={opt.value}
                onPress={() => onSelect(opt.value)}
                style={({ pressed }) => [styles.optionRow, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.optionLabel, { color: active ? p.accent : p.ink }]}>{opt.label}</Text>
                {active && <View style={[styles.optionDot, { backgroundColor: p.accent }]} />}
              </Pressable>
            );
          })}
        </View>
      </Pressable>
    </Modal>
  );
}

const palette = {
  light: {
    bg: '#F5EFE5',
    bgOverlay: 'rgba(252, 247, 240, 0.30)',
    cardFill: 'rgba(255, 252, 247, 0.72)',
    verseFill: 'rgba(255, 250, 242, 0.80)',
    cardBorder: 'rgba(74, 52, 32, 0.09)',
    sheet: '#FBF7F1',
    field: 'rgba(120, 92, 60, 0.05)',
    shadow: '#3A2716',
    rule: 'rgba(120, 92, 60, 0.16)',
    ink: '#33241A',
    ink2: '#5A4B3B',
    ink3: '#83715F',
    ink4: '#A99888',
    accent: '#B5622E',
  },
  dark: {
    bg: '#0A0B0D',
    bgOverlay: 'transparent',
    cardFill: 'rgba(255, 255, 255, 0.05)',
    verseFill: 'rgba(206, 123, 69, 0.075)',
    cardBorder: 'rgba(255, 255, 255, 0.07)',
    sheet: '#1A1816',
    field: 'rgba(255, 255, 255, 0.05)',
    shadow: '#000000',
    rule: 'rgba(255, 255, 255, 0.12)',
    ink: '#F1EEE8',
    ink2: '#D1CEC7',
    ink3: '#9A9791',
    ink4: '#74716B',
    accent: '#CE7B45',
  },
} as const;

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },

  // ── Identity
  identity: { marginBottom: 8, paddingHorizontal: 6 },
  datelineRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 16 },
  datelineTick: { width: 16, height: 1.5, borderRadius: 1 },
  dateline: { fontFamily: 'Newsreader_500Medium', fontSize: 10.5, letterSpacing: 2.4 },
  name: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 36,
    lineHeight: 43,
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  identityMeta: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
    marginTop: 12,
  },
  editLink: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.2,
    marginTop: 14,
  },

  // ── Card shell
  card: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 22,
    marginTop: 16,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 20 },
  eyebrowDot: { width: 5, height: 5, borderRadius: 2.5 },
  kicker: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 15, letterSpacing: 0.1 },
  kickerSpaced: { marginBottom: 6 },

  // ── Stats
  statGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  statTile: { width: '50%', paddingVertical: 10 },
  statValue: {
    fontFamily: 'Newsreader_300Light',
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    includeFontPadding: false,
  },
  statLabel: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
    marginTop: 2,
  },
  statRule: { height: 1, marginTop: 16, marginBottom: 14 },
  statFooter: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 14.5, letterSpacing: 0.1 },

  // ── Rhythm rows
  rhythmRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 18,
    paddingVertical: 9,
  },
  rhythmRowLast: { marginBottom: 8 },
  rhythmLabel: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.1,
    flexShrink: 0,
  },
  rhythmValue: {
    fontFamily: 'Newsreader_400Regular',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.1,
    flex: 1,
    textAlign: 'right',
  },
  rhythmLink: {
    fontFamily: 'Newsreader_400Regular_Italic',
    fontSize: 15,
    letterSpacing: 0.2,
    marginTop: 6,
  },

  // ── Settings rows
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  settingLabel: { fontFamily: 'Newsreader_400Regular', fontSize: 18, letterSpacing: 0.1 },
  settingValueWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  settingValue: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 16, letterSpacing: 0.2 },
  settingChevron: { fontFamily: 'Newsreader_400Regular', fontSize: 20, marginTop: -2 },
  rowRule: { height: StyleSheet.hairlineWidth },

  // ── Footer
  footer: { marginTop: 36, alignItems: 'center', gap: 18 },
  signOut: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 17, letterSpacing: 0.2 },
  version: { fontFamily: 'Newsreader_400Regular_Italic', fontSize: 13, letterSpacing: 0.2 },

  // ── Overlays / sheets
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 8, 0.32)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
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
});
