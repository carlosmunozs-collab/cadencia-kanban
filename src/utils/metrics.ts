import { Board, Card, Column } from '../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, idx))];
}

export function daysBetween(startIso: string, endIso: string): number {
  const diff = new Date(endIso).getTime() - new Date(startIso).getTime();
  return Math.max(0, diff / MS_PER_DAY);
}

export function getCardAgeDays(card: Card, now = Date.now()): number {
  const start = card.committedAt || card.createdAt;
  const end = card.completedAt ? new Date(card.completedAt).getTime() : now;
  return Math.max(0, (end - new Date(start).getTime()) / MS_PER_DAY);
}

export function getCardCycleTimeDays(card: Card): number | null {
  if (!card.committedAt || !card.completedAt) return null;
  return Math.max(0.1, daysBetween(card.committedAt, card.completedAt));
}

export function getCardLeadTimeDays(card: Card): number | null {
  if (!card.completedAt) return null;
  return Math.max(0.1, daysBetween(card.createdAt, card.completedAt));
}

export function formatDays(d: number): string {
  if (d < 1) return `${Math.max(1, Math.round(d * 24))}h`;
  if (d < 10) return `${d.toFixed(1).replace(/\.0$/, '')}d`;
  return `${Math.round(d)}d`;
}

export interface BoardFlowMetrics {
  wipCount: number;
  blockedCount: number;
  completedCount: number;
  throughputPerWeek: number;
  cycleTimes: number[];
  leadTimes: number[];
  sle50: number;
  sle85: number;
  sle95: number;
  lead85: number;
  flowEfficiency: number; // % of unblocked active time
  avgAgeActive: number;
  weeklyThroughputSeries: { label: string; count: number; weekStart: string }[];
  scatterPoints: { id: string; code: string; title: string; completedAt: number; cycleDays: number; serviceClass: Card['serviceClass'] }[];
  agingItems: { id: string; code: string; title: string; columnId: string; columnTitle: string; colIndex: number; ageDays: number; blocked: boolean; serviceClass: Card['serviceClass'] }[];
  cfdSeries: { dateLabel: string; counts: Record<string, number> }[];
}

export function computeBoardMetrics(board: Board, allCards: Card[], now = Date.now()): BoardFlowMetrics {
  const boardCards = allCards.filter((c) => c.boardId === board.id);
  const colMap = new Map<string, Column>(board.columns.map((c) => [c.id, c]));
  const colOrder = new Map<string, number>(board.columns.map((c, i) => [c.id, i]));

  const activeCards = boardCards.filter((c) => colMap.get(c.columnId)?.stage === 'active');
  const completedCards = boardCards.filter((c) => colMap.get(c.columnId)?.stage === 'done' && c.completedAt);

  const cycleTimes = completedCards
    .map(getCardCycleTimeDays)
    .filter((v): v is number => v !== null);
  const leadTimes = completedCards
    .map(getCardLeadTimeDays)
    .filter((v): v is number => v !== null);

  const sle50 = percentile(cycleTimes, 50);
  const sle85 = board.sleTargetDays ?? (percentile(cycleTimes, 85) || 0);
  const sle95 = percentile(cycleTimes, 95);
  const lead85 = percentile(leadTimes, 85);

  // Weekly throughput over last 8 weeks
  const weeks = 8;
  const weeklyThroughputSeries: { label: string; count: number; weekStart: string }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const end = now - w * 7 * MS_PER_DAY;
    const start = end - 7 * MS_PER_DAY;
    const count = completedCards.filter((c) => {
      const t = new Date(c.completedAt!).getTime();
      return t >= start && t < end;
    }).length;
    const d = new Date(start);
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    weeklyThroughputSeries.push({ label, count, weekStart: d.toISOString() });
  }
  const recent4Weeks = weeklyThroughputSeries.slice(-4);
  const throughputPerWeek =
    recent4Weeks.reduce((acc, w) => acc + w.count, 0) / Math.max(1, recent4Weeks.length);

  // Flow efficiency approximation: (total active time - blocked time) / total active time
  let totalElapsed = 0;
  let totalBlocked = 0;
  for (const c of [...activeCards, ...completedCards]) {
    if (!c.committedAt) continue;
    const end = c.completedAt ? new Date(c.completedAt).getTime() : now;
    const elapsed = Math.max(0, end - new Date(c.committedAt).getTime());
    const extraBlocked = c.blocked && c.blockedAt ? Math.max(0, now - new Date(c.blockedAt).getTime()) : 0;
    totalElapsed += elapsed;
    totalBlocked += Math.min(elapsed, (c.totalBlockedMs || 0) + extraBlocked);
  }
  const flowEfficiency =
    totalElapsed > 0 ? Math.max(0, Math.min(100, ((totalElapsed - totalBlocked) / totalElapsed) * 100)) : 100;

  const avgAgeActive =
    activeCards.length > 0
      ? activeCards.reduce((sum, c) => sum + getCardAgeDays(c, now), 0) / activeCards.length
      : 0;

  const scatterPoints = completedCards
    .map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      completedAt: new Date(c.completedAt!).getTime(),
      cycleDays: getCardCycleTimeDays(c) ?? 0,
      serviceClass: c.serviceClass,
    }))
    .sort((a, b) => a.completedAt - b.completedAt);

  const agingItems = activeCards
    .map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      columnId: c.columnId,
      columnTitle: colMap.get(c.columnId)?.title || '—',
      colIndex: colOrder.get(c.columnId) ?? 0,
      ageDays: getCardAgeDays(c, now),
      blocked: c.blocked,
      serviceClass: c.serviceClass,
    }))
    .sort((a, b) => b.ageDays - a.ageDays);

  // Reconstruct Cumulative Flow Diagram (last 21 days) from history
  const cfdSeries: { dateLabel: string; counts: Record<string, number> }[] = [];
  const daysBack = 21;
  for (let d = daysBack - 1; d >= 0; d--) {
    const pointTime = now - d * MS_PER_DAY;
    const counts: Record<string, number> = {};
    for (const col of board.columns) counts[col.id] = 0;

    for (const card of boardCards) {
      if (new Date(card.createdAt).getTime() > pointTime) continue;
      // Determine last known column <= pointTime
      const hist = (card.history || [])
        .filter((h) => new Date(h.at).getTime() <= pointTime)
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
      const colId = hist.length > 0 ? hist[hist.length - 1].toColumnId : card.columnId;
      if (counts[colId] !== undefined) counts[colId]++;
    }
    const dt = new Date(pointTime);
    cfdSeries.push({ dateLabel: `${dt.getDate()}/${dt.getMonth() + 1}`, counts });
  }

  return {
    wipCount: activeCards.length,
    blockedCount: activeCards.filter((c) => c.blocked).length,
    completedCount: completedCards.length,
    throughputPerWeek,
    cycleTimes,
    leadTimes,
    sle50,
    sle85,
    sle95,
    lead85,
    flowEfficiency,
    avgAgeActive,
    weeklyThroughputSeries,
    scatterPoints,
    agingItems,
    cfdSeries,
  };
}

export interface MonteCarloWhenResult {
  samples: { days: number; count: number; cumPct: number }[];
  p50Days: number;
  p85Days: number;
  p95Days: number;
  p50Date: string;
  p85Date: string;
  p95Date: string;
}

export function runMonteCarloWhen(
  weeklySamples: number[],
  itemCount: number,
  iterations = 5000
): MonteCarloWhenResult {
  const safeSamples = weeklySamples.some((v) => v > 0) ? weeklySamples : [1, 2, 2, 3];
  const dailyRatePool = safeSamples.map((w) => w / 7);
  const results: number[] = [];

  for (let i = 0; i < iterations; i++) {
    let remaining = itemCount;
    let days = 0;
    while (remaining > 0 && days < 365) {
      // Pick a random week's throughput converted to daily cadence with slight integer variation
      const wSample = safeSamples[Math.floor(Math.random() * safeSamples.length)];
      remaining -= wSample;
      days += 7;
    }
    // Smooth fractional last week using pool
    if (remaining < 0) {
      const avg = dailyRatePool.reduce((a, b) => a + b, 0) / dailyRatePool.length || 0.2;
      days = Math.max(1, Math.round(days + remaining / avg));
    }
    results.push(Math.max(1, days));
  }

  const p50Days = percentile(results, 50);
  const p85Days = percentile(results, 85);
  const p95Days = percentile(results, 95);

  // Bucket into histogram (max 14 buckets)
  const countsMap = new Map<number, number>();
  for (const r of results) {
    const bucket = Math.round(r / 7) * 7 || 7;
    countsMap.set(bucket, (countsMap.get(bucket) || 0) + 1);
  }
  const sortedBuckets = [...countsMap.entries()].sort((a, b) => a[0] - b[0]);
  let cum = 0;
  const samples = sortedBuckets.map(([days, count]) => {
    cum += (count / iterations) * 100;
    return { days, count, cumPct: Math.round(cum) };
  });

  const now = Date.now();
  const fmt = (d: number) =>
    new Date(now + d * MS_PER_DAY).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return {
    samples,
    p50Days,
    p85Days,
    p95Days,
    p50Date: fmt(p50Days),
    p85Date: fmt(p85Days),
    p95Date: fmt(p95Days),
  };
}

export interface MonteCarloHowManyResult {
  p50Items: number;
  p85Items: number;
  p95Items: number;
  samples: { items: number; count: number }[];
}

export function runMonteCarloHowMany(
  weeklySamples: number[],
  horizonDays: number,
  iterations = 5000
): MonteCarloHowManyResult {
  const safeSamples = weeklySamples.some((v) => v > 0) ? weeklySamples : [1, 2, 2, 3];
  const weeksFloat = Math.max(0.2, horizonDays / 7);
  const fullWeeks = Math.floor(weeksFloat);
  const frac = weeksFloat - fullWeeks;
  const results: number[] = [];

  for (let i = 0; i < iterations; i++) {
    let total = 0;
    for (let w = 0; w < fullWeeks; w++) {
      total += safeSamples[Math.floor(Math.random() * safeSamples.length)];
    }
    if (frac > 0) {
      const sample = safeSamples[Math.floor(Math.random() * safeSamples.length)];
      total += Math.round(sample * frac);
    }
    results.push(total);
  }

  // Note: for "how many at least", p85 confidence is the 15th percentile (conservative lower bound)
  const sorted = [...results].sort((a, b) => a - b);
  const atPct = (p: number) => sorted[Math.max(0, Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length)))];

  const countsMap = new Map<number, number>();
  for (const r of results) countsMap.set(r, (countsMap.get(r) || 0) + 1);
  const samples = [...countsMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([items, count]) => ({ items, count }));

  return {
    p50Items: atPct(50),
    p85Items: atPct(15),
    p95Items: atPct(5),
    samples,
  };
}

/** Calculates approximate time spent in each column from card history */
export function computeTimeInColumns(card: Card, board: Board, now = Date.now()): { columnId: string; title: string; days: number }[] {
  const colTitle = new Map(board.columns.map((c) => [c.id, c.title]));
  const events = [...(card.history || [])].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const totals = new Map<string, number>();

  if (events.length === 0) {
    totals.set(card.columnId, getCardAgeDays(card, now));
  } else {
    for (let i = 0; i < events.length; i++) {
      const start = new Date(events[i].at).getTime();
      const end = i + 1 < events.length ? new Date(events[i + 1].at).getTime() : card.completedAt ? new Date(card.completedAt).getTime() : now;
      const colId = events[i].toColumnId;
      totals.set(colId, (totals.get(colId) || 0) + Math.max(0, (end - start) / MS_PER_DAY));
    }
  }

  return [...totals.entries()]
    .filter(([, days]) => days > 0.01)
    .map(([columnId, days]) => ({ columnId, title: colTitle.get(columnId) || columnId, days }));
}
