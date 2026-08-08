import { StyleSheet, useColorScheme, View } from 'react-native';
import { Colors } from '@/constants/Colors';

// Blank splash. All routing decisions live in the gate (app/_layout.tsx);
// this just holds the background colour while it resolves.
export default function Root() {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme];
  return <View style={[styles.root, { backgroundColor: colors.background }]} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
