import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssistantRecentJobs } from "./assistant-recent-jobs";

describe("assistant job timestamps", () => {
  it("uses the same Brazilian date/time across server and browser timezones", () => {
    render(<AssistantRecentJobs jobs={[{ id: "job", createdAt: "2026-12-02T02:30:00Z", direction: "outbound", status: "pending", resultId: null }]} />);
    expect(screen.getByText("01/12/2026, 23:30 · Resposta")).toBeInTheDocument();
    expect(screen.getByText("Na fila")).toBeInTheDocument();
  });
});
