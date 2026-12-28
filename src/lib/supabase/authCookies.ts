// Supabase writes the fixed verifier, a per-flow copy and an index of pending flows.
export function verifierStorageKey(name: string) {
  return /^(sb-.+-auth-token)(?:-flows|-flow-[A-Za-z0-9_-]{8,64})?-code-verifier$/.exec(name)?.[1];
}
