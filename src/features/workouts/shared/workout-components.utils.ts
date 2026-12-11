export function formatInputNumber(value: number) {
  return Number.isInteger(value) ? String(value) : String(value);
}
