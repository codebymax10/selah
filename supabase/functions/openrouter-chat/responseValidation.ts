// The runner tells a renderer which attempt it is on. Only one policy uses it:
// Ask prefers an answer that carries a verified verse, but a correct answer
// without one must not be turned into an error after the last attempt.
export type ResponseAttempt = { finalAttempt: boolean };

export type ResponsePolicy = {
  validate?: (content: string) => boolean | Promise<boolean>;
  transform?: (content: string, attempt: ResponseAttempt) => string | null;
};

export async function processCandidate(
  policy: ResponsePolicy,
  candidate: string,
  attempt: ResponseAttempt,
): Promise<string | null> {
  if (policy.validate && !await policy.validate(candidate)) return null;
  return policy.transform ? policy.transform(candidate, attempt) : candidate;
}
