export type DashboardPeriodKind = 'last_7' | 'this_month' | 'this_fy' | 'custom';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function lastDayOfMonth(year: number, month1to12: number): string {
  const d = new Date(year, month1to12, 0);
  return isoDate(d);
}

export function addMonths(year: number, month1to12: number, delta: number): { year: number; month: number } {
  const idx = year * 12 + (month1to12 - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

export function fyRange(today: Date, fyEndMonth: number): { start: string; end: string } {
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  if (fyEndMonth === 12) {
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }
  if (m <= fyEndMonth) {
    const startMonth = fyEndMonth + 1;
    return {
      start: `${y - 1}-${pad2(startMonth)}-01`,
      end: lastDayOfMonth(y, fyEndMonth),
    };
  }
  const startMonth = fyEndMonth + 1;
  return {
    start: `${y}-${pad2(startMonth)}-01`,
    end: lastDayOfMonth(y + 1, fyEndMonth),
  };
}

export function monthRange(today: Date): { start: string; end: string } {
  const y = today.getFullYear();
  const m = today.getMonth() + 1;
  return { start: `${y}-${pad2(m)}-01`, end: lastDayOfMonth(y, m) };
}

export function previousMonthRange(today: Date): { start: string; end: string } {
  const prev = addMonths(today.getFullYear(), today.getMonth() + 1, -1);
  return {
    start: `${prev.year}-${pad2(prev.month)}-01`,
    end: lastDayOfMonth(prev.year, prev.month),
  };
}

export function last7Range(today: Date): { start: string; end: string } {
  const end = new Date(today);
  const start = new Date(today);
  start.setDate(start.getDate() - 6);
  return { start: isoDate(start), end: isoDate(end) };
}

export function freeExportWindow(today: Date): { start: string; end: string } {
  const prev = previousMonthRange(today);
  const cur = monthRange(today);
  return { start: prev.start, end: cur.end };
}

export function periodFullyInside(inner: { start: string; end: string }, outer: { start: string; end: string }): boolean {
  return inner.start >= outer.start && inner.end <= outer.end;
}

export function dateInRange(date: string, range: { start: string; end: string }): boolean {
  return date >= range.start && date <= range.end;
}

export function monthLabel(dateIso: string): string {
  const [y, m] = dateIso.split('-').map(Number);
  const name = new Date(y, m - 1, 1).toLocaleString('en-ZA', { month: 'long', year: 'numeric' });
  return name;
}

export function formatDisplayDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
