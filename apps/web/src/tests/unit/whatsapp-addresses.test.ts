import { describe, expect, it } from "vitest";
import { whatsAppAddressCandidates } from "@/utils/whatsapp/addresses";

describe("Brazilian WhatsApp mobile identity", () => {
  it("matches provider IDs with and without the ninth digit, preserving the original first", () => {
    expect(whatsAppAddressCandidates("whatsapp:+5561988887777")).toEqual(["whatsapp:+5561988887777", "whatsapp:+556188887777"]);
    expect(whatsAppAddressCandidates("whatsapp:+556188887777")).toEqual(["whatsapp:+556188887777", "whatsapp:+5561988887777"]);
    expect(whatsAppAddressCandidates("(61) 98888-7777")).toContain("whatsapp:+556188887777");
  });
  it("does not merge countries, area codes, landlines or different subscriber digits", () => {
    expect(whatsAppAddressCandidates("whatsapp:+15673812105")).toEqual(["whatsapp:+15673812105"]);
    expect(whatsAppAddressCandidates("whatsapp:+556132345678")).toEqual(["whatsapp:+556132345678"]);
    expect(whatsAppAddressCandidates("whatsapp:+5561988887777")).not.toContain("whatsapp:+556288887777");
    expect(whatsAppAddressCandidates("whatsapp:+5561988887777")).not.toContain("whatsapp:+556188887778");
  });
});
