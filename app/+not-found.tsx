import { Redirect } from 'expo-router';

// A stale or malformed bibleapp:// link would otherwise strand the reader on
// Expo Router's default "This screen doesn't exist" page. Send it to the root,
// where the route gate (app/_layout.tsx) picks the right destination.
export default function NotFound() {
  return <Redirect href="/" />;
}
