const NAVIGATOR_ROLE = "navigator";

// Permission check on Clerk publicMetadata: only a plain object whose own `role` is exactly "navigator".
export function isNavigator(metadata: unknown): boolean {
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) return false;
  // Own property only, so a role on the prototype can't grant access.
  if (!Object.hasOwn(metadata, "role")) return false;
  return (metadata as { role: unknown }).role === NAVIGATOR_ROLE;
}
