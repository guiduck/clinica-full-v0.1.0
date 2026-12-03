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

// Some Brazilian WhatsApp IDs still omit the ninth digit. Keep the address
// supplied by the provider for replies and use aliases only for ownership checks.
export function whatsAppAddressCandidates(phone: string) {
  const address = toWhatsAppAddress(phone);
  const digits = normalizeWhatsAppPhone(phone);
  const oldMobile = /^55([1-9]\d)([6-9]\d{7})$/.exec(digits);
  if (oldMobile) return [address, `whatsapp:+55${oldMobile[1]}9${oldMobile[2]}`];
  const mobile = /^55([1-9]\d)9([6-9]\d{7})$/.exec(digits);
  if (mobile) return [address, `whatsapp:+55${mobile[1]}${mobile[2]}`];
  return [address];
}

export function whatsAppPhoneCandidates(phone: string) {
  const digits = normalizeWhatsAppPhone(phone);
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return [digits, digits.slice(2)];
  }
  return [digits];
}
