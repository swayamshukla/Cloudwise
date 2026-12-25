export function formatINR(amount: number, decimals = 2): string {
  if (!Number.isFinite(amount)) return "₹0";
  const rounded = Math.abs(amount - Math.round(amount)) < 0.005 && decimals === 0 ? 0 : decimals;
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: rounded,
    maximumFractionDigits: rounded,
  })}`;
}

export function formatINRCompact(amount: number): string {
  if (!Number.isFinite(amount)) return "₹0";
  const hasFraction = Math.abs(amount - Math.round(amount)) >= 0.01;
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("en-IN");
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}
