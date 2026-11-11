import { createHash, timingSafeEqual } from "node:crypto";

export function sha256(value: string | Uint8Array) {
  return createHash("sha256").update(value).digest("hex");
}

export function secureHashMatches(value: string, expected: string) {
  const actual = Buffer.from(sha256(value));
  const target = Buffer.from(expected);
  return actual.length === target.length && timingSafeEqual(actual, target);
}
