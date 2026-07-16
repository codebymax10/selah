export type ResponsePolicy = {
  validate?: (content: string) => boolean;
  transform?: (content: string) => string | null;
};

export function processCandidate(
  policy: ResponsePolicy,
  candidate: string,
): string | null {
  if (policy.validate && !policy.validate(candidate)) return null;
  return policy.transform ? policy.transform(candidate) : candidate;
}
