/**
 * Validates an EAN-8 / EAN-13 barcode (check digit included) and returns it as digits.
 * A 12-digit UPC-A code is accepted as the EAN-13 with a leading zero.
 */
export function normalizeEan(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const code = digits.length === 12 ? `0${digits}` : digits;
  if (code.length !== 8 && code.length !== 13) return null;

  let sum = 0;
  // Weights alternate 3,1,3… starting from the digit left of the check digit.
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) {
    sum += Number(code[i]) * weight;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(code[code.length - 1]) ? code : null;
}
