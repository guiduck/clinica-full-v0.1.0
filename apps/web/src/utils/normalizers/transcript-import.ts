const timestamp = /^(?:\d{1,3}:)?\d{2}:\d{2}[.,]\d{3}\s+-->\s+(?:\d{1,3}:)?\d{2}:\d{2}[.,]\d{3}(?:\s.*)?$/;
const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&lrm;": "", "&rlm;": "" };

function cueText(value: string) {
  return value
    .replace(/<v(?:\.[^\s>]+)*\s+([^>]+)>/gi, "$1: ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:amp|lt|gt|nbsp|lrm|rlm);/g, (entity) => entities[entity] ?? entity);
}

/** Converts local text/subtitle files to plain text without using the DOM or truncating. */
export function normalizeTranscriptImport(filename: string, content: string): string {
  const extension = filename.split(".").pop()?.toLowerCase();
  if (!["txt", "vtt", "srt"].includes(extension ?? "")) throw new Error("Escolha um arquivo TXT, VTT ou SRT.");
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (extension === "txt") {
    if (!normalized.trim()) throw new Error("O arquivo não contém texto.");
    return normalized.trim();
  }
  const lines = normalized.split("\n");
  const output: string[] = [];
  let metadataBlock = false;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) { metadataBlock = false; continue; }
    if (/^WEBVTT(?:\s.*)?$|^X-TIMESTAMP-MAP=/i.test(line)) continue;
    if (/^(NOTE(?:\s.*)?|STYLE|REGION)$/.test(line)) { metadataBlock = true; continue; }
    if (metadataBlock || timestamp.test(line)) continue;
    if (index + 1 < lines.length && timestamp.test(lines[index + 1].trim())) continue;
    const plain = cueText(line).trim();
    if (plain) output.push(plain);
  }
  const text = output.join("\n").trim();
  if (!text) throw new Error("O arquivo não contém falas para importar.");
  return text;
}
