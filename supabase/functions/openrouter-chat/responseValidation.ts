export type ResponsePolicy = {
  validate?: (content: string) => boolean | Promise<boolean>;
  transform?: (content: string) => string | null;
};

export async function processCandidate(
  policy: ResponsePolicy,
  candidate: string,
): Promise<string | null> {
  if (policy.validate && !await policy.validate(candidate)) return null;
  return policy.transform ? policy.transform(candidate) : candidate;
}
