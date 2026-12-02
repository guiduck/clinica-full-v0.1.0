import { afterEach, describe, expect, it, vi } from "vitest";
import { getLegalConfig } from "@/services/legal/legal-config";
import { getAdminNotices } from "@/services/admin/admin-notices";

afterEach(() => vi.unstubAllEnvs());
describe("nonblocking legal readiness", () => {
  it("returns pending identification and an admin notice without throwing or blocking", () => {
    vi.stubEnv("LEGAL_OPERATOR_NAME", ""); vi.stubEnv("LEGAL_OPERATOR_DOCUMENT", ""); vi.stubEnv("LEGAL_PRIVACY_EMAIL", "");
    expect(getLegalConfig().complete).toBe(false);
    expect(getAdminNotices()).toContainEqual(expect.objectContaining({ key: "legal", message: expect.stringContaining("não bloqueia") }));
  });
  it("accepts the responsible person's CPF without requiring a company CNPJ", () => {
    vi.stubEnv("LEGAL_OPERATOR_NAME", "Responsável do aplicativo"); vi.stubEnv("LEGAL_OPERATOR_DOCUMENT", "529.982.247-25"); vi.stubEnv("LEGAL_PRIVACY_EMAIL", "privacidade@clinica-teste.com.br");
    expect(getLegalConfig().complete).toBe(true);
  });
});
