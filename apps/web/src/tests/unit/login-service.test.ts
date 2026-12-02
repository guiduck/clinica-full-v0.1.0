import { beforeEach, describe, expect, it, vi } from "vitest";
import { loginUser } from "@/services/auth/login";

const deps = vi.hoisted(() => ({ find: vi.fn(), verify: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: deps.find } } }));
vi.mock("@/lib/auth/password", () => ({ verifyPassword: deps.verify }));
vi.mock("@/lib/auth/session", () => ({ createSession: deps.session }));

describe("password login for existing accounts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deps.find.mockResolvedValue({ id: "owner", name: "Ana", email: "ana@example.com", passwordHash: "hash", emailVerifiedAt: new Date() });
    deps.verify.mockReturnValue(true);
    deps.session.mockResolvedValue({ token: "private-token", expiresAt: new Date("2027-01-01") });
  });
  it("normalizes whitespace and case before finding the same account", async () => {
    const result = await loginUser(" Ana@Example.com ", "password");
    expect(deps.find).toHaveBeenCalledWith({ where: { email: "ana@example.com" } });
    expect(result.error).toBe(false);
  });
  it("does not invent a password or a session for a Google-only account", async () => {
    deps.find.mockResolvedValue({ id: "owner", passwordHash: null });
    const result = await loginUser("ana@example.com", "google-password");
    expect(result).toMatchObject({ status: 401, error: true, errorUserMessage: "E-mail ou senha inválidos." });
    expect(deps.verify).not.toHaveBeenCalled();
    expect(deps.session).not.toHaveBeenCalled();
  });
  it("keeps unknown accounts and incorrect passwords indistinguishable", async () => {
    deps.find.mockResolvedValueOnce(null);
    const unknown = await loginUser("missing@example.com", "password");
    deps.verify.mockReturnValue(false);
    const incorrect = await loginUser("ana@example.com", "password");
    expect(unknown).toEqual(incorrect);
    expect(deps.session).not.toHaveBeenCalled();
  });
});
