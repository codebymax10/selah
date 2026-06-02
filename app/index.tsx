import { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { readOnboardingProfile } from '@/lib/useOnboardingProfile';

export default function Root() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    readOnboardingProfile().then(profile => {
      if (!mounted) return;
      setReady(true);
      router.replace(profile?.completed ? '/(tabs)' : '/onboarding');
    });

    return () => {
      mounted = false;
    };
  }, []);

  return <View style={[styles.root, { backgroundColor: colors.background, opacity: ready ? 1 : 0.98 }]} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
