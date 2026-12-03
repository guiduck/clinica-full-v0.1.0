import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePatientGeneralNotesAction } from "@/actions/patient-general-notes";
import { DomainError } from "@/lib/errors/domain-errors";

const deps = vi.hoisted(() => ({ user: vi.fn(), save: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: deps.user }));
vi.mock("@/services/clinical/patient-general-notes", () => ({ savePatientGeneralNotes: deps.save }));
vi.mock("next/cache", () => ({ revalidatePath: deps.revalidate }));
const input = { chiefComplaint: "Motivo informado", notes: "Nota", revision: "2026-12-02T12:00:00.000Z" };

describe("patient general notes action", () => {
  beforeEach(() => { vi.clearAllMocks(); deps.user.mockResolvedValue({ id: "owner" }); deps.save.mockResolvedValue({ ...input, revision: "2026-12-02T12:01:00.000Z" }); });
  it("authenticates before reaching the service", async () => {
    deps.user.mockRejectedValue(new Error("REDIRECT"));
    await expect(savePatientGeneralNotesAction("patient", input)).rejects.toThrow("REDIRECT");
    expect(deps.save).not.toHaveBeenCalled();
  });
  it("validates input and patient identifiers before mutation", async () => {
    expect(await savePatientGeneralNotesAction("patient", { ...input, notes: "x".repeat(10_001) })).toMatchObject({ ok: false });
    expect(await savePatientGeneralNotesAction("../patient", input)).toMatchObject({ ok: false });
    expect(deps.save).not.toHaveBeenCalled(); expect(deps.revalidate).not.toHaveBeenCalled();
  });
  it("uses the authenticated owner and returns the committed revision", async () => {
    expect(await savePatientGeneralNotesAction("patient", input)).toMatchObject({ ok: true, data: { revision: "2026-12-02T12:01:00.000Z" } });
    expect(deps.save).toHaveBeenCalledExactlyOnceWith("owner", "patient", input);
    expect(deps.revalidate).toHaveBeenCalledExactlyOnceWith("/pacientes/patient");
  });
  it("preserves conflict feedback without claiming success or revalidating", async () => {
    deps.save.mockRejectedValue(new DomainError("VALIDATION", "Os dados foram alterados em outro lugar."));
    expect(await savePatientGeneralNotesAction("patient", input)).toEqual({ ok: false, message: "Os dados foram alterados em outro lugar." });
    expect(deps.revalidate).not.toHaveBeenCalled();
  });
  it("does not expose unexpected errors or configuration details", async () => {
    deps.save.mockRejectedValueOnce(new Error("private database credentials"));
    expect(JSON.stringify(await savePatientGeneralNotesAction("patient", input))).not.toContain("private database");
    deps.save.mockRejectedValueOnce(new DomainError("CONFIGURATION", "private encryption environment value"));
    expect(await savePatientGeneralNotesAction("patient", input)).toMatchObject({ ok: false, message: expect.stringContaining("configuração de segurança") });
    expect(deps.revalidate).not.toHaveBeenCalled();
  });
});
