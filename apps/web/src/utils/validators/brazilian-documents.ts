export function isValidCpf(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const calculateDigit = (length: number) => {
    const sum = digits
      .slice(0, length)
      .split("")
      .reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return calculateDigit(9) === Number(digits[9]) && calculateDigit(10) === Number(digits[10]);
}

/** Receita Federal: numeric and alphanumeric CNPJ use ASCII minus 48 and modulo 11. */
export function isValidCnpj(value: string): boolean {
  const document = value.trim().toUpperCase().replace(/[./-]/g, "");
  if (!/^[A-Z0-9]{12}\d{2}$/.test(document) || /^(\d)\1{13}$/.test(document)) return false;
  const calculateDigit = (length: number) => {
    const sum = [...document.slice(0, length)].reduce((total, character, index) => {
      const weight = ((length - 1 - index) % 8) + 2;
      return total + (character.charCodeAt(0) - 48) * weight;
    }, 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return calculateDigit(12) === Number(document[12]) && calculateDigit(13) === Number(document[13]);
}
