export function normalizeWhatsAppPhone(phone: string) {
  const raw = phone.replace(/^whatsapp:/i, "").trim();
  const digits = raw.replace(/\D/g, "");
  const isBrazilianLocalNumber = !raw.startsWith("+") && (digits.length === 10 || digits.length === 11);
  if (isBrazilianLocalNumber) return `55${digits}`;
  return digits;
}

export function toWhatsAppAddress(phone: string) {
  return `whatsapp:+${normalizeWhatsAppPhone(phone)}`;
}

export function whatsAppPhoneCandidates(phone: string) {
  const digits = normalizeWhatsAppPhone(phone);
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return [digits, digits.slice(2)];
  }
  return [digits];
}
