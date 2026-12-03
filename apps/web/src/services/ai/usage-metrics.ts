export type UsageMetrics = {
  inputTokens: number | null;
  cachedInputTokens: number | null;
  outputTokens: number | null;
  audioSeconds: number | null;
  audioBasis: "provider_usage" | "wav_estimate" | "audio_estimate" | null;
};

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function tokenCount(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2_147_483_647 ? value : null;
}

function duration(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 604_800 ? value : null;
}

export function readUsageMetrics(payload: unknown, wavSeconds: number | null = null, estimateBasis: "wav_estimate" | "audio_estimate" = "wav_estimate"): UsageMetrics {
  const usage = object(object(payload)?.usage);
  const inputTokens = tokenCount(usage?.input_tokens);
  let cachedInputTokens = tokenCount(object(usage?.input_tokens_details)?.cached_tokens);
  if (inputTokens !== null && cachedInputTokens !== null && cachedInputTokens > inputTokens) cachedInputTokens = null;
  const providerSeconds = duration(usage?.seconds);
  const estimate = duration(wavSeconds);
  let audioBasis: UsageMetrics["audioBasis"] = null;
  if (providerSeconds !== null) audioBasis = "provider_usage";
  else if (estimate !== null) audioBasis = estimateBasis;
  return {
    inputTokens,
    cachedInputTokens,
    outputTokens: tokenCount(usage?.output_tokens),
    audioSeconds: providerSeconds ?? estimate,
    audioBasis,
  };
}

// FFmpeg writes streaming WAVs with a 0xffffffff data size. Only bounded RIFF
// chunk headers are inspected; no audio content is decoded or persisted here.
export function estimatePcmWavSeconds(wav: Uint8Array): number | null {
  const bytes = Buffer.from(wav.buffer, wav.byteOffset, wav.byteLength);
  if (bytes.length < 44 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") return null;
  let offset = 12;
  let byteRate: number | null = null;
  for (let chunks = 0; chunks < 64 && offset + 8 <= bytes.length; chunks += 1) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    const remaining = bytes.length - start;
    if (id === "fmt ") {
      if (size < 16 || size > remaining) return null;
      const format = bytes.readUInt16LE(start);
      const channels = bytes.readUInt16LE(start + 2);
      const sampleRate = bytes.readUInt32LE(start + 4);
      const rate = bytes.readUInt32LE(start + 8);
      const blockAlign = bytes.readUInt16LE(start + 12);
      const bits = bytes.readUInt16LE(start + 14);
      if (![1, 3].includes(format) || channels < 1 || channels > 32 || sampleRate < 1 || sampleRate > 384_000 || ![8, 16, 24, 32, 64].includes(bits)) return null;
      if (blockAlign !== channels * bits / 8 || rate !== sampleRate * blockAlign) return null;
      byteRate = rate;
    }
    if (id === "data") {
      if (!byteRate || (size > remaining && size !== 0xffffffff)) return null;
      const dataBytes = size === 0xffffffff ? remaining : size;
      return duration(dataBytes / byteRate);
    }
    if (size > remaining) return null;
    offset = start + size + size % 2;
  }
  return null;
}
