import { createHmac, timingSafeEqual } from "node:crypto";

export const recoveryLifetimeSeconds = 15 * 60;
type RecoveryIdentity = { userId: string; sessionId: string };

function signature(identity: RecoveryIdentity, secret: string, expiration: number) {
  return createHmac("sha256", secret)
    .update(JSON.stringify(["finora-recovery-v1", identity.userId, identity.sessionId, expiration]))
    .digest();
}

export function issueRecoveryProof(identity: RecoveryIdentity, secret: string, now: number) {
  const expiration = now + recoveryLifetimeSeconds;
  return expiration + "." + signature(identity, secret, expiration).toString("base64url");
}

export function verifyRecoveryProof(
  proof: string,
  identity: RecoveryIdentity,
  secret: string,
  now: number,
) {
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(proof);
  if (!match) return false;
  const expiration = Number(match[1]);
  if (expiration <= now || expiration > now + recoveryLifetimeSeconds) return false;
  const received = Buffer.from(match[2], "base64url");
  const expected = signature(identity, secret, expiration);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
