import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminLoginAction, refreshAdminHealthAction } from "@/actions/admin";

const deps = vi.hoisted(() => ({ guard: vi.fn(), login: vi.fn(), cookie: vi.fn(), check: vi.fn(), revalidate: vi.fn(), audit: vi.fn() }));
vi.mock("@/lib/auth/require-admin", () => ({ requireAdmin: deps.guard }));
vi.mock("@/services/admin/admin-auth", () => ({ authenticateAdmin: deps.login }));
vi.mock("@/lib/auth/session", () => ({ setSessionCookie: deps.cookie }));
vi.mock("@/services/admin/service-health", () => ({ runServiceHealthChecks: deps.check }));
vi.mock("@/services/audit/safe-audit-log", () => ({ safeAuditLog: deps.audit }));
vi.mock("next/cache", () => ({ revalidatePath: deps.revalidate }));

describe("administrative action boundaries", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("does not run provider probes for a client or guest", async () => {
    deps.guard.mockRejectedValue(new Error("NOT_FOUND"));
    await expect(refreshAdminHealthAction()).rejects.toThrow("NOT_FOUND");
    expect(deps.check).not.toHaveBeenCalled();
  });
  it("runs checks only after current administrative authorization", async () => {
    deps.guard.mockResolvedValue({ id: "admin" }); deps.check.mockResolvedValue({});
    expect(await refreshAdminHealthAction()).toMatchObject({ ok: true });
    expect(deps.check).toHaveBeenCalledOnce();
    expect(deps.audit).toHaveBeenCalledWith(expect.objectContaining({ userId: "admin", action: "SERVICE_HEALTH_CHECK" }));
  });
  it("does not set a cookie after failed authentication", async () => {
    deps.login.mockResolvedValue(null);
    expect(await adminLoginAction({ username: "admin", password: "wrong" })).toMatchObject({ ok: false });
    expect(deps.cookie).not.toHaveBeenCalled();
  });
  it("sets an HttpOnly session through the shared session helper only after authentication", async () => {
    const expiresAt = new Date(); deps.login.mockResolvedValue({ token: "private-token", expiresAt });
    expect(await adminLoginAction({ username: "admin", password: "configured-test" })).toEqual({ ok: true });
    expect(deps.cookie).toHaveBeenCalledExactlyOnceWith("private-token", expiresAt);
  });
});
