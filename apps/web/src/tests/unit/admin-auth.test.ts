import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authenticateAdmin } from "@/services/admin/admin-auth";
import { isAdminIdentity } from "@/lib/auth/admin-policy";
import { safePostLoginPath } from "@/utils/normalizers/login-redirect";

const deps = vi.hoisted(() => ({ throttle: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() }, user: vi.fn(), session: vi.fn(), revokeSessions: vi.fn(), audit: vi.fn(), query: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (run: (tx: unknown) => unknown) => run({ adminLoginThrottle: deps.throttle, user: { upsert: deps.user }, session: { deleteMany: deps.revokeSessions }, $queryRaw: deps.query }) } }));
vi.mock("@/lib/auth/session", () => ({ createSession: deps.session }));
vi.mock("@/services/audit/safe-audit-log", () => ({ safeAuditLog: deps.audit }));

describe("admin access", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv("ADMIN_USERNAME", "admin"); vi.stubEnv("ADMIN_PASSWORD", "test-password");
    vi.stubEnv("ADMIN_EMAILS", "guiduck02@gmail.com, fullclinica@gmail.com");
    deps.throttle.findUnique.mockResolvedValue(null); deps.user.mockResolvedValue({ id: "admin-user" });
    deps.session.mockResolvedValue({ token: "private-session" });
  });
  afterEach(() => vi.unstubAllEnvs());
  it("allows only the configured verified email accounts or a trusted stored admin role", () => {
    expect(isAdminIdentity({ email: "GUIDUCK02@gmail.com", emailOwnershipVerifiedAt: new Date() })).toBe(true);
    expect(isAdminIdentity({ email: "fullclinica@gmail.com", emailOwnershipVerifiedAt: new Date() })).toBe(true);
    expect(isAdminIdentity({ email: "guiduck02@gmail.com", emailVerifiedAt: null })).toBe(false);
    expect(isAdminIdentity({ email: "client@example.com", emailVerifiedAt: new Date(), role: "user" })).toBe(false);
    expect(isAdminIdentity({ email: "admin@ia-prova.local", role: "admin" })).toBe(true);
  });
  it("does not trust automatic registration verification when email checks are disabled", () => {
    expect(isAdminIdentity({ email: "guiduck02@gmail.com", emailVerifiedAt: new Date(), emailOwnershipVerifiedAt: null })).toBe(false);
  });
  it("has no built-in password when the environment has not enabled local admin login", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(await authenticateAdmin("admin", "admin123")).toBeNull();
    expect(deps.user).not.toHaveBeenCalled(); expect(deps.session).not.toHaveBeenCalled();
  });
  it("creates a session only after successful configured authentication", async () => {
    expect(await authenticateAdmin("admin", "wrong")).toBeNull();
    expect(deps.user).not.toHaveBeenCalled();
    expect(await authenticateAdmin("admin", "test-password")).toEqual({ token: "private-session" });
    expect(deps.user).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "admin@ia-prova.local" }, update: expect.objectContaining({ role: "admin", passwordHash: null }) }));
    expect(deps.revokeSessions).toHaveBeenCalledExactlyOnceWith({ where: { userId: "admin-user" } });
    expect(deps.session).toHaveBeenCalledExactlyOnceWith("admin-user");
  });
  it("blocks after repeated failures and does not create a session while blocked", async () => {
    deps.throttle.findUnique.mockResolvedValue({ failures: 4, windowStart: new Date(), blockedUntil: null });
    expect(await authenticateAdmin("admin", "wrong")).toBeNull();
    expect(deps.throttle.upsert).toHaveBeenCalledWith(expect.objectContaining({ update: expect.objectContaining({ failures: 5, blockedUntil: expect.any(Date) }) }));
    deps.throttle.findUnique.mockResolvedValue({ failures: 5, windowStart: new Date(), blockedUntil: new Date(Date.now() + 60_000) });
    expect(await authenticateAdmin("admin", "test-password")).toBeNull();
    expect(deps.session).not.toHaveBeenCalled();
  });
  it("keeps post-login destinations internal", () => {
    expect(safePostLoginPath("/admin")).toBe("/admin");
    for (const value of ["//evil.test", "javascript:alert(1)", "/\\evil.test", "/\r\nevil"]) expect(safePostLoginPath(value)).toBe("/dashboard");
  });
});
