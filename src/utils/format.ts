/** Formats a number with a fixed number of decimal places, using the Brazilian comma: 6.0 → "6,0". */
export function formatDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}
