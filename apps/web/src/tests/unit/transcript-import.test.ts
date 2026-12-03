import { describe, expect, it } from "vitest";
import { normalizeTranscriptImport } from "@/utils/normalizers/transcript-import";

describe("transcript file import", () => {
  it("normalizes TXT line endings without treating text as markup or truncating", () => {
    expect(normalizeTranscriptImport("sessao.TXT", "\uFEFF  <relato>\r\nSegunda linha\rFim  ")).toBe("<relato>\nSegunda linha\nFim");
    const large = "a".repeat(200_001);
    expect(normalizeTranscriptImport("sessao.txt", large)).toHaveLength(200_001);
  });
  it("extracts VTT speech and speaker names without cue metadata", () => {
    const input = "WEBVTT\n\nNOTE informação técnica\nignorar\n\nintro\n00:01.000 --> 00:03.000 align:start\n<v Ana>Olá &amp; obrigada.</v>\n\n00:03.000 --> 00:04.000\n123\n";
    expect(normalizeTranscriptImport("sessao.vtt", input)).toBe("Ana: Olá & obrigada.\n123");
  });
  it("extracts SRT speech, preserving plain numeric utterances", () => {
    expect(normalizeTranscriptImport("sessao.srt", "1\r\n00:00:01,000 --> 00:00:02,000\r\n<i>Bom dia.</i>\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n42\r\n")).toBe("Bom dia.\n42");
  });
  it("rejects unsupported or empty files instead of fabricating transcript text", () => {
    expect(() => normalizeTranscriptImport("sessao.docx", "Texto")).toThrow("TXT, VTT ou SRT");
    expect(() => normalizeTranscriptImport("sessao.txt", "  ")).toThrow("não contém texto");
    expect(() => normalizeTranscriptImport("sessao.vtt", "WEBVTT\n\n00:01.000 --> 00:02.000\n")).toThrow("não contém falas");
  });
});
