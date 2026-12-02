import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAdmin } from "@/lib/auth/require-admin";

const deps = vi.hoisted(() => ({ session: vi.fn(), user: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: deps.session }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findUnique: deps.user } } }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`REDIRECT:${path}`); }, notFound: () => { throw new Error("NOT_FOUND"); } }));

describe("admin data guard", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("redirects guests before reading administrative data", async () => {
    deps.session.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toThrow("REDIRECT:/admin/login");
    expect(deps.user).not.toHaveBeenCalled();
  });
  it("rejects clients even if a stale session DTO claims admin", async () => {
    deps.session.mockResolvedValue({ id: "client", isAdmin: true });
    deps.user.mockResolvedValue({ id: "client", email: "client@example.com", role: "user", emailVerifiedAt: null });
    await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
  });
  it("authorizes a stored administrative role", async () => {
    deps.session.mockResolvedValue({ id: "admin" });
    deps.user.mockResolvedValue({ id: "admin", email: "admin@ia-prova.local", role: "admin", emailVerifiedAt: new Date() });
    expect(await requireAdmin()).toMatchObject({ id: "admin" });
  });
});
