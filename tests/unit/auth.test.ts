import { describe, expect, test } from "vitest";
import {
  issueRecoveryProof,
  recoveryLifetimeSeconds,
  verifyRecoveryProof,
} from "@/lib/security/recovery-proof";
import { passwordPairSchema } from "@/features/auth/validation";

describe("password recovery proof", () => {
  const now = 1_800_000_000;
  const secret = "test-only-issuance-key";
  const identity = { userId: "alice", sessionId: "session-one" };
  const proof = issueRecoveryProof(identity, secret, now);

  test("binds proof to the verified Supabase session and expiration", () => {
    expect(verifyRecoveryProof(proof, identity, secret, now + 10)).toBe(true);
    expect(verifyRecoveryProof(proof, identity, secret, now + recoveryLifetimeSeconds)).toBe(false);
    expect(verifyRecoveryProof(proof, { ...identity, sessionId: "session-two" }, secret, now)).toBe(
      false,
    );
    expect(verifyRecoveryProof(proof, { ...identity, userId: "bob" }, secret, now)).toBe(false);
  });

  test("rejects unsigned and modified proof", () => {
    expect(verifyRecoveryProof(identity.userId, identity, secret, now)).toBe(false);
    expect(verifyRecoveryProof(proof, identity, "different-test-key", now)).toBe(false);
    const modified = proof.replace(/^\d+/, String(now + 60));
    expect(verifyRecoveryProof(modified, identity, secret, now)).toBe(false);
  });
});

describe("new password validation", () => {
  test("checks length in UTF-8 and matching confirmation", () => {
    expect(
      passwordPairSchema.safeParse({ password: "a".repeat(12), confirm: "b".repeat(12) }).success,
    ).toBe(false);
    expect(
      passwordPairSchema.safeParse({ password: "я".repeat(37), confirm: "я".repeat(37) }).success,
    ).toBe(false);
    expect(
      passwordPairSchema.safeParse({ password: "я".repeat(36), confirm: "я".repeat(36) }).success,
    ).toBe(true);
  });
});
