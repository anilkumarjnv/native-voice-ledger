/** Device-local calendar date as YYYY-MM-DD (not UTC, so late-night entries land on the right day). */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function localYesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDate(d);
}

/** ₹1,23,450 — Indian digit grouping, no decimals unless needed. */
export function rupees(amount: number): string {
  const [whole = "0", frac] = Math.abs(amount).toFixed(2).replace(/\.00$/, "").split(".");
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = rest ? `${rest},${last3}` : last3;
  return `${amount < 0 ? "-" : ""}₹${grouped}${frac ? `.${frac}` : ""}`;
}
