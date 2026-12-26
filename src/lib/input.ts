import { check } from "./db";
export function field(value: unknown, password = false) {
  check(
    typeof value === "string" &&
      value.trim() &&
      value.length <= (password ? 256 : 100) &&
      !/[\x00-\x1f]/.test(value),
    "Isian kosong atau tidak valid",
  );
  return password ? value : value.trim();
}
export function numberField(value: unknown, min = 1, max = 1000000000) {
  check(
    typeof value === "number" &&
      Number.isInteger(value) &&
      value >= min &&
      value <= max,
    "Angka di luar batas",
  );
  return value;
}
