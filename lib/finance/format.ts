const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

/** Display stored decimal amounts as INR (₹). */
export function formatInrAmount(amount: string | number): string {
  const n = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(n)) return inrFormatter.format(0);
  return inrFormatter.format(n);
}

export function formatInrSignedAmount(
  amount: string | number,
  kind: "income" | "expense",
): string {
  const formatted = formatInrAmount(amount);
  return kind === "income" ? `+${formatted}` : `−${formatted}`;
}