const numbers = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 6 });
const dateTimes = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" });

export function adminNumber(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "Não informado";
  return numbers.format(value);
}

export function adminUsd(value: string | null) {
  if (value === null || value.trim() === "") return "Sem estimativa";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "Sem estimativa";
  if (parsed > 0 && parsed < 0.000001) return "< US$ 0,000001";
  return dollars.format(parsed);
}

export function adminDateTime(value: string | null) {
  if (!value) return "Ainda não verificado";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Data indisponível";
  return dateTimes.format(date);
}

export function adminCostBasis(value: "provider_usage" | "wav_estimate" | "audio_estimate" | "unknown" | undefined) {
  if (value === "provider_usage") return "Uso do provedor";
  if (value === "wav_estimate") return "Duração WAV estimada";
  if (value === "audio_estimate") return "Duração do áudio estimada";
  return "Não apurada";
}

export function adminUrl(search: string, changes: Record<string, string | null>) {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  if (!query) return "/admin";
  return `/admin?${query}`;
}
