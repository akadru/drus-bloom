export type Cadence = "daily" | "weekly" | "monthly" | "quarterly";

/** Returns the Monday of the ISO week containing `d` as a YYYY-MM-DD string (UTC). */
export function weekStartMonday(d: Date = new Date()): string {
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = utc.getUTCDay(); // 0 Sun .. 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diff);
  return utc.toISOString().slice(0, 10);
}

/** Returns the period-anchor date (YYYY-MM-DD) for `d` under the given cadence. */
export function periodStart(cadence: Cadence, d: Date = new Date()): string {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  switch (cadence) {
    case "daily":
      return new Date(Date.UTC(y, m, d.getUTCDate())).toISOString().slice(0, 10);
    case "weekly":
      return weekStartMonday(d);
    case "monthly":
      return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    case "quarterly":
      return new Date(Date.UTC(y, Math.floor(m / 3) * 3, 1)).toISOString().slice(0, 10);
  }
}

/** Returns the last N period anchors (oldest first) for the cadence. */
export function recentPeriodStarts(cadence: Cadence, n: number): string[] {
  const out: string[] = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    switch (cadence) {
      case "daily": d.setUTCDate(d.getUTCDate() - i); break;
      case "weekly": d.setUTCDate(d.getUTCDate() - i * 7); break;
      case "monthly": d.setUTCMonth(d.getUTCMonth() - i); break;
      case "quarterly": d.setUTCMonth(d.getUTCMonth() - i * 3); break;
    }
    out.push(periodStart(cadence, d));
  }
  return out;
}

/** Legacy: last N Mondays. Kept for the weekly Bloom Weekly meeting view. */
export function recentWeekStarts(n: number): string[] {
  return recentPeriodStarts("weekly", n);
}

/** Short display label for a period-start under a given cadence. */
export function formatPeriod(cadence: Cadence, iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  switch (cadence) {
    case "daily":
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
    case "weekly":
      return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    case "monthly":
      return d.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" });
    case "quarterly":
      return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
  }
}

/** Returns the current quarter as 'YYYY-Q#'. */
export function currentQuarter(d: Date = new Date()): string {
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${d.getUTCFullYear()}-Q${q}`;
}

function parseQuarter(q: string): [number, number] {
  const [y, n] = q.split("-Q");
  return [parseInt(y, 10), parseInt(n, 10)];
}

export function prevQuarter(q: string): string {
  const [y, n] = parseQuarter(q);
  return n === 1 ? `${y - 1}-Q4` : `${y}-Q${n - 1}`;
}

export function nextQuarter(q: string): string {
  const [y, n] = parseQuarter(q);
  return n === 4 ? `${y + 1}-Q1` : `${y}-Q${n + 1}`;
}
