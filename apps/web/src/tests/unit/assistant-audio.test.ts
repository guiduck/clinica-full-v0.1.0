import { afterEach, describe, expect, it, vi } from "vitest";
import { assertTwilioMediaUrl, downloadAssistantAudio } from "@/services/assistant/assistant-audio";

const account = `AC${"a".repeat(32)}`;
const mediaUrl = `https://api.twilio.com/2010-04-01/Accounts/${account}/Messages/SM${"b".repeat(32)}/Media/ME${"c".repeat(32)}`;
describe("assistant media boundary", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("rejects private hosts, credentials, other accounts and deceptive Twilio hostnames", () => {
    expect(assertTwilioMediaUrl(mediaUrl, account).hostname).toBe("api.twilio.com");
    for (const value of ["http://127.0.0.1/a", mediaUrl.replace("api.twilio.com", "api.twilio.com.evil.test"), mediaUrl.replace(account, `AC${"d".repeat(32)}`), mediaUrl + "?url=http://localhost", mediaUrl.replace("https://", "https://user:pass@")]) {
      expect(() => assertTwilioMediaUrl(value, account)).toThrow();
    }
  });
  it("follows only the protected CDN without forwarding credentials", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", account); vi.stubEnv("TWILIO_AUTH_TOKEN", "secret"); vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://mms.twiliocdn.com/media?sig=short-lived" } })).mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal("fetch", fetcher);
    expect(await downloadAssistantAudio(mediaUrl)).toEqual(Buffer.from([1, 2, 3]));
    expect(fetcher.mock.calls[0][1].headers.Authorization).toContain("Basic ");
    expect(fetcher.mock.calls[1][1].headers).toBeUndefined();
  });
  it("rejects a redirect to an untrusted host before fetching it", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", account); vi.stubEnv("TWILIO_AUTH_TOKEN", "secret"); vi.stubEnv("TWILIO_WHATSAPP_FROM", "whatsapp:+15673812105");
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { Location: "https://evil.test/audio" } })); vi.stubGlobal("fetch", fetcher);
    await expect(downloadAssistantAudio(mediaUrl)).rejects.toMatchObject({ code: "VALIDATION" });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
