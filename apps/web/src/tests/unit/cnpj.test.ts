import { describe, expect, it } from "vitest";
import { isValidCnpj } from "@/utils/validators/brazilian-documents";

describe("CNPJ check digits", () => {
  it("accepts numeric CNPJ and the Receita Federal alphanumeric example", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("12abc34501de35")).toBe(true);
  });
  it("rejects repeated digits, changed check digits and unexpected characters", () => {
    for (const value of ["00000000000000", "12.ABC.345/01DE-34", "garbage11222333000181", "12 ABC34501DE35"]) {
      expect(isValidCnpj(value)).toBe(false);
    }
  });
});
