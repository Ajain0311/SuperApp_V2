export function formatInr(value: string | number) {
  const [whole, fraction = ""] = String(value).split(".");
  return `₹${BigInt(whole).toLocaleString("en-IN")}.${fraction.padEnd(2, "0")}`;
}
