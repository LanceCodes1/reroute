import { createHash } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Only this one-way hash of the anonymous cookie id is stored; a malformed id throws (fail closed).
export function hashSubmitter(cookieId: string): string {
  if (typeof cookieId !== "string") throw new Error("hashSubmitter: cookie id must be a string");
  const id = cookieId.trim().toLowerCase();
  if (!UUID.test(id)) throw new Error("hashSubmitter: malformed cookie id");
  return createHash("sha256").update(id).digest("hex");
}
