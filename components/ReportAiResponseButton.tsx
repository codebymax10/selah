import { useState, type ReactNode } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/AuthContext';
import { sendAiResponseReport } from '@/lib/supportEmail';

type Props = {
  feature: string;
  response: string;
  reference?: string | null;
  prompt?: string | null;
  color: string;
  label?: string;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
};

/** A nearby, consistent safety action for every AI-generated result. */
export default function ReportAiResponseButton({
  feature,
  response,
  reference,
  prompt,
  color,
  label = 'Report response',
  style,
  icon,
}: Props) {
  const { user, displayName } = useAuth();
  const [sending, setSending] = useState(false);

  function confirmReport() {
    if (sending || !response.trim()) return;
    Alert.alert(
      'Report this AI response?',
      'The generated response and its related prompt or Scripture reference will be sent to Selah for safety review.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          style: 'destructive',
          onPress: async () => {
            setSending(true);
            try {
              await sendAiResponseReport(
                { feature, response, reference, prompt },
                {
                  userId: user?.id,
                  fromEmail: user?.email,
                  fromName: displayName,
                },
              );
              Alert.alert('Response reported', 'Thank you. Selah will review this response.');
            } catch {
              Alert.alert('Could not send report', 'Please try again from this response.');
            } finally {
              setSending(false);
            }
          },
        },
      ],
    );
  }

  return (
    <Pressable
      onPress={confirmReport}
      disabled={sending || !response.trim()}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        style,
        { opacity: sending ? 0.45 : pressed ? 0.6 : 1 },
      ]}
    >
      {icon ?? <Ionicons name="flag-outline" size={13} color={color} />}
      <Text style={[styles.label, { color }]}>{sending ? 'Reporting…' : label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
  },
});
