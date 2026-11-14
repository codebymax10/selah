// Supabase Edge Function: openrouter-chat-dev
//
// A second deployment of openrouter-chat that only development builds call
// (see invokeOpenRouter in lib/openRouterProxy.ts), so prompt and operation
// changes can be tried in the simulator before the live function changes.
// Deploy: npx supabase functions deploy openrouter-chat-dev
import '../openrouter-chat/index.ts';
