import { useEffect } from 'react';
import { Appearance } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { GateProvider, useGate } from '@/lib/GateContext';
import { syncUserData } from '@/lib/userDataSync';
import { useFonts, SourceSerif4_400Regular, SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import {
  Newsreader_300Light,
  Newsreader_300Light_Italic,
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  Newsreader_500Medium,
  Newsreader_500Medium_Italic,
  Newsreader_600SemiBold,
  Newsreader_600SemiBold_Italic,
} from '@expo-google-fonts/newsreader';

// Keep the app shell light. Bible reading has its own page-specific theme.
Appearance.setColorScheme('light');

// Single routing state machine for the whole app:
//   not onboarded            → /onboarding (personalization comes first)
//   onboarded, no session/guest → /(auth)/sign-in
//   onboarded + session/guest   → /(tabs)
// Centralizing every redirect here avoids navigation races between screens.
function useProtectedRoute() {
  const { session, loading: authLoading } = useAuth();
  const { onboarded, guest, loading: gateLoading } = useGate();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (authLoading || gateLoading || onboarded === null) return;

    const seg0 = segments[0];
    const inOnboarding = seg0 === 'onboarding';
    const inAuth = seg0 === '(auth)';
    const authed = !!session || guest;

    if (!onboarded) {
      if (!inOnboarding) router.replace('/onboarding');
    } else if (!authed) {
      if (!inAuth) router.replace('/(auth)/sign-in');
    } else if (inOnboarding || inAuth || seg0 === undefined) {
      router.replace('/(tabs)');
    }
  }, [session, guest, onboarded, authLoading, gateLoading, segments, router]);
}

function RootNavigator() {
  const { loading: authLoading } = useAuth();
  const { loading: gateLoading } = useGate();
  useProtectedRoute();

  // Hold the (splash-coloured) blank screen until auth + gate state resolve, so
  // we never flash the wrong screen before the redirect lands.
  if (authLoading || gateLoading) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}

function UserDataSyncGate() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    syncUserData(user.id);
  }, [user]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    SourceSerif4_400Regular,
    SourceSerif4_600SemiBold,
    Newsreader_300Light,
    Newsreader_300Light_Italic,
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
    Newsreader_500Medium_Italic,
    Newsreader_600SemiBold,
    Newsreader_600SemiBold_Italic,
  });

  // Don't render until custom fonts are ready, otherwise text falls back
  // to the system font (San Francisco) and the serif design breaks.
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="auto" />
        <AuthProvider>
          <GateProvider>
            <UserDataSyncGate />
            <RootNavigator />
          </GateProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
