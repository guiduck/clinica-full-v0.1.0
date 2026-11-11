import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

vi.mock("@/actions/documents", () => ({
  savePatientDocumentAction: vi.fn(),
  uploadPatientDocumentAction: vi.fn(),
  uploadWatermarkAction: vi.fn(),
  openPatientDocumentAction: vi.fn(), requestSignatureAction: vi.fn(), revokeSignatureAction: vi.fn(),
  archiveDocumentAction: vi.fn(), receiptPaymentsAction: vi.fn().mockResolvedValue([]), generateReceiptAction: vi.fn(),
}));

class TestResizeObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = TestResizeObserver;

afterEach(() => {
  cleanup();
});
