import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findOrCreateGoogleUser } from "@/services/auth/google-oauth";
import { registerUser } from "@/services/auth/register";
import { loginUser } from "@/services/auth/login";
import { verifyAccountEmail } from "@/services/auth/email-flows";

const deps = vi.hoisted(() => ({ find: vi.fn(), create: vi.fn(), update: vi.fn(), upsert: vi.fn(), oauthFind: vi.fn(), oauthCreate: vi.fn(), tokenUpdate: vi.fn(), consume: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const tx = { user: { findUnique: deps.find, create: deps.create, update: deps.update, upsert: deps.upsert }, oAuthAccount: { findUnique: deps.oauthFind, create: deps.oauthCreate }, authToken: { update: deps.tokenUpdate } };
  return { prisma: { ...tx, $transaction: (input: ((value: unknown) => unknown) | Promise<unknown>[]) => typeof input === "function" ? input(tx) : Promise.all(input) } };
});
vi.mock("@/lib/auth/password", () => ({ hashPassword: () => "hash", verifyPassword: () => true }));
vi.mock("@/lib/auth/session", () => ({ createSession: deps.session }));
vi.mock("@/services/email/email-config", () => ({ isEmailVerificationRequired: () => false, isEmailConfigured: () => true, getPublicAppUrl: () => "https://example.invalid" }));
vi.mock("@/services/email/email-sender", () => ({ sendTransactionalEmail: vi.fn() }));
vi.mock("@/services/auth/auth-tokens", () => ({ AUTH_TOKEN_KINDS: { emailVerification: "email_verification" }, consumeAuthToken: deps.consume }));

describe("administrative email ownership", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.find.mockResolvedValue(null); deps.oauthFind.mockResolvedValue(null); deps.create.mockResolvedValue({ id: "user", name: "Cliente", email: "guiduck02@gmail.com" }); deps.upsert.mockResolvedValue({ id: "user" }); });
  afterEach(() => vi.unstubAllEnvs());
  it("keeps the local admin identity out of public registration and password login", async () => {
    expect(await registerUser({ name: "Fake", email: "ADMIN@IA-PROVA.LOCAL", cpf: "52998224725", password: "fake" })).toMatchObject({ error: true });
    expect(await loginUser("admin@ia-prova.local", "fake")).toMatchObject({ status: 401 });
    expect(deps.find).not.toHaveBeenCalled(); expect(deps.create).not.toHaveBeenCalled(); expect(deps.session).not.toHaveBeenCalled();
  });
  it("does not grant email ownership through public registration without verification", async () => {
    await registerUser({ name: "Cliente", email: "guiduck02@gmail.com", cpf: "52998224725", password: "password" });
    expect(deps.create).toHaveBeenCalledOnce();
    expect(deps.create.mock.calls[0][0].data).not.toHaveProperty("emailOwnershipVerifiedAt");
    expect(deps.create.mock.calls[0][0].data).not.toHaveProperty("role");
  });
  it("records ownership only for a verified Google profile", async () => {
    await findOrCreateGoogleUser({ sub: "google-user", email: "guiduck02@gmail.com", email_verified: true });
    expect(deps.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: expect.objectContaining({ emailOwnershipVerifiedAt: expect.any(Date) }), create: expect.objectContaining({ emailOwnershipVerifiedAt: expect.any(Date) }) }));
  });
  it("rejects unverified Google profiles before any account mutation", async () => {
    await expect(findOrCreateGoogleUser({ sub: "google-user", email: "guiduck02@gmail.com", email_verified: false })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.oauthFind).not.toHaveBeenCalled(); expect(deps.upsert).not.toHaveBeenCalled();
  });
  it("refreshes proof on existing Google login and rejects a changed email", async () => {
    deps.oauthFind.mockResolvedValue({ userId: "user", user: { email: "guiduck02@gmail.com" } });
    await findOrCreateGoogleUser({ sub: "google-user", email: "guiduck02@gmail.com", email_verified: true });
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ emailOwnershipVerifiedAt: expect.any(Date) }) }));
    deps.update.mockClear();
    await expect(findOrCreateGoogleUser({ sub: "google-user", email: "different@example.com", email_verified: true })).rejects.toMatchObject({ code: "VALIDATION" });
    expect(deps.update).not.toHaveBeenCalled();
  });
  it("records proof after a successfully consumed email verification link", async () => {
    deps.consume.mockResolvedValue({ id: "token", userId: "user" });
    await verifyAccountEmail("verification-token");
    expect(deps.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ emailOwnershipVerifiedAt: expect.any(Date) }) }));
  });
});
