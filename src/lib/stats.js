// All dates are local 'YYYY-MM-DD' strings to avoid timezone shifts.
export const pad = (n) => String(n).padStart(2, '0');
export const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => fmt(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
export const monthStart = (y, m) => `${y}-${pad(m + 1)}-01`;
export const monthDays = (y, m) => new Date(y, m + 1, 0).getDate();
export const pct = (r) => Math.round((r ?? 0) * 100);

export function isScheduled(h, date) {
  if (date < h.start_date) return false;
  if (h.schedule === 'daily') return true;
  if (h.schedule === 'weekly') return Math.round((parse(date) - parse(h.start_date)) / 864e5) % 7 === 0;
  return (h.days || []).includes(parse(date).getDay());
}

export function buildDoneMap(completions) {
  const m = {};
  for (const c of completions) (m[c.habit_id] ||= new Set()).add(c.date);
  return m;
}

export function rangeRate(habits, done, from, to) {
  const t = today();
  let scheduled = 0, completed = 0;
  for (const h of habits) {
    for (let d = from; d <= to && d <= t; d = addDays(d, 1)) {
      if (!isScheduled(h, d)) continue;
      scheduled++;
      if (done[h.id]?.has(d)) completed++;
    }
  }
  return { scheduled, completed, rate: scheduled ? completed / scheduled : null };
}

export function habitStats(h, done, t) {
  let scheduled = 0, completed = 0, longest = 0, run = 0;
  for (let d = h.start_date; d <= t; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue;
    scheduled++;
    if (done.has(d)) { completed++; run++; longest = Math.max(longest, run); }
    else if (d !== t) run = 0;
  }
  let current = 0;
  for (let d = t; d >= h.start_date; d = addDays(d, -1)) {
    if (!isScheduled(h, d)) continue;
    if (done.has(d)) current++;
    else if (d !== t) break;
  }
  return { scheduled, completed, rate: scheduled ? completed / scheduled : null, current, longest };
}

export function computeAnalytics(habits, completions) {
  const t = today(), T = parse(t), y = T.getFullYear(), m = T.getMonth();
  const done = buildDoneMap(completions);
  const R = (from, to = from) => rangeRate(habits, done, from, to);
  const rows = habits.map((h) => ({ ...h, ...habitStats(h, done[h.id] || new Set(), t) }));
  const scored = rows.filter((r) => r.scheduled > 0);
  const ranked = [...scored].sort((a, b) => b.rate - a.rate || b.scheduled - a.scheduled);
  const lm = m === 0 ? 11 : m - 1, ly = m === 0 ? y - 1 : y;
  const monthFrom = monthStart(y, m), lastFrom = monthStart(ly, lm);
  const lastTo = `${ly}-${pad(lm + 1)}-${pad(monthDays(ly, lm))}`;
  const weekFrom = addDays(t, -6);
  const thisMonth = R(monthFrom, t), lastMonth = R(lastFrom, lastTo);
  const week = R(weekFrom, t), prevWeek = R(addDays(t, -13), addDays(t, -7));
  const totals = rows.reduce((s, r) => ({ sc: s.sc + r.scheduled, dn: s.dn + r.completed }), { sc: 0, dn: 0 });
  const overall = totals.sc ? totals.dn / totals.sc : null;
  const todayList = habits
    .filter((h) => h.start_date <= t && isScheduled(h, t))
    .map((h) => ({ id: h.id, name: h.name, done: !!done[h.id]?.has(t) }));
  const doneToday = todayList.filter((x) => x.done).length;
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekFrom, i);
    return { label: parse(d).toLocaleDateString(undefined, { weekday: 'short' }), value: pct(R(d).rate) };
  });
  const monthly = Array.from({ length: T.getDate() }, (_, i) => ({
    label: String(i + 1), value: pct(R(addDays(monthFrom, i)).rate),
  }));
  const yearly = Array.from({ length: 12 }, (_, i) => ({
    label: new Date(y, i, 1).toLocaleDateString(undefined, { month: 'short' }),
    value: pct(R(monthStart(y, i), `${y}-${pad(i + 1)}-${pad(monthDays(y, i))}`).rate),
  }));
  const groups = {};
  for (const r of rows) { const g = (groups[r.category] ||= { sc: 0, dn: 0 }); g.sc += r.scheduled; g.dn += r.completed; }
  const category = Object.entries(groups).map(([label, g]) => ({ label, value: g.sc ? pct(g.dn / g.sc) : 0 }));
  const bestCurrent = Math.max(0, ...rows.map((r) => r.current));
  const bestLongest = Math.max(0, ...rows.map((r) => r.longest));
  const score = Math.round(100 * (0.6 * (thisMonth.rate ?? 0) + 0.4 * (overall ?? 0)));
  const most = ranked.slice(0, 3), least = ranked.slice(-3).reverse();

  const insights = [];
  if (week.rate != null && prevWeek.rate != null) {
    const d1 = pct(week.rate) - pct(prevWeek.rate);
    insights.push(`Last 7 days: ${pct(week.rate)}% completion, ${d1 >= 0 ? 'up' : 'down'} ${Math.abs(d1)} points on the previous 7 days.`);
  }
  if (thisMonth.rate != null && lastMonth.rate != null) {
    const d2 = pct(thisMonth.rate) - pct(lastMonth.rate);
    insights.push(`This month is at ${pct(thisMonth.rate)}%, ${d2 >= 0 ? 'ahead of' : 'behind'} last month by ${Math.abs(d2)} points.`);
  }
  if (most[0]) insights.push(`${most[0].name} is your most consistent habit at ${pct(most[0].rate)}%.`);
  if (least[0] && least[0].id !== most[0]?.id) insights.push(`${least[0].name} is your least consistent habit at ${pct(least[0].rate)}%. Consider making it easier.`);
  if (bestCurrent >= 3) insights.push(`You are on a ${bestCurrent}-day streak. Keep it going.`);
  if (!insights.length) insights.push('Log some completions to unlock insights.');

  return {
    today: {
      scheduled: todayList.length, completed: doneToday, pending: todayList.length - doneToday,
      pct: todayList.length ? pct(doneToday / todayList.length) : 0,
    },
    todayList, weekRate: week.rate, monthRate: thisMonth.rate, thisRate: thisMonth.rate, lastRate: lastMonth.rate,
    score, bestCurrent, bestLongest, totalCheckins: completions.length,
    weekly, monthly, yearly, category, habitRows: rows, most, least, insights,
  };
}
