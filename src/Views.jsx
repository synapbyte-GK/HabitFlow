import { useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { ChevronLeft, ChevronRight, Check, Trophy, Quote } from 'lucide-react';
import { today, parse, pad, monthDays, isScheduled, buildDoneMap, rangeRate, pct } from './lib/stats';

export const CATS = ['General', 'Health', 'Fitness', 'Learning', 'Work', 'Mindfulness', 'Finance', 'Social'];
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900';
export const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50';
export const primary = `${btn} bg-indigo-600 text-white`;
export const ghost = `${btn} border border-slate-300 dark:border-slate-700`;
export const field = 'w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700';

const MSG = [
  'Small steps, every day, add up.',
  'Consistency beats intensity.',
  'Progress over perfection.',
  'You showed up. That is the win.',
  'Your future self is watching you today.',
  'One habit at a time.',
];

const Stat = ({ label, value }) => (
  <div className={card}>
    <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-2 text-2xl font-bold">{value}</p>
  </div>
);

const Panel = ({ title, children }) => (
  <section className={card}>
    <h2 className="mb-3 font-semibold">{title}</h2>
    {children}
  </section>
);

const Chart = ({ children }) => (
  <div style={{ height: 240 }}>
    <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
  </div>
);

const RankList = ({ items }) =>
  items.length ? (
    <ul className="space-y-2">
      {items.map((r) => (
        <li key={r.id} className="flex justify-between rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <span>{r.name}</span>
          <span className="font-semibold">{pct(r.rate)}%</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-sm text-slate-500">Not enough data yet.</p>
  );

export function Dashboard({ a, habits, onToggle }) {
  const pending = a.todayList.filter((x) => !x.done);
  const badges = [
    ['First check-in', a.totalCheckins >= 1],
    ['7-day streak', a.bestLongest >= 7],
    ['30-day streak', a.bestLongest >= 30],
    ['100 check-ins', a.totalCheckins >= 100],
    ['Perfect day', a.today.scheduled > 0 && a.today.pending === 0],
  ];
  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-5 text-white">
        <Quote className="mb-1 h-4 w-4 opacity-70" />
        {MSG[new Date().getDate() % MSG.length]}
      </p>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        <Stat label="Total habits" value={habits.length} />
        <Stat label="Completed today" value={a.today.completed} />
        <Stat label="Pending today" value={a.today.pending} />
        <Stat label="Daily completion" value={`${a.today.pct}%`} />
        <Stat label="Current streak" value={`${a.bestCurrent} d`} />
        <Stat label="Best streak" value={`${a.bestLongest} d`} />
        <Stat label="Weekly progress" value={`${pct(a.weekRate)}%`} />
        <Stat label="Monthly progress" value={`${pct(a.monthRate)}%`} />
        <Stat label="Productivity score" value={a.score} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Reminders: pending today">
          {pending.length === 0 ? (
            <p className="text-sm text-slate-500">{a.today.scheduled ? 'All done for today.' : 'Nothing scheduled today.'}</p>
          ) : (
            <ul className="space-y-2">
              {pending.map((x) => (
                <li key={x.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                  <span className="text-sm">{x.name}</span>
                  <button className={primary} onClick={() => onToggle(x.id, today())}>
                    <Check className="h-4 w-4" />Done
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Achievements">
          <div className="flex flex-wrap gap-2">
            {badges.map(([label, ok]) => (
              <span key={label} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${ok ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
                {ok && <Trophy className="h-3 w-3" />}{label}
              </span>
            ))}
          </div>
          <p className="mt-5 text-sm text-slate-500">Productivity score = 60% this month plus 40% all-time completion rate.</p>
        </Panel>
      </div>
    </div>
  );
}

const tone = (r) => (r === null ? '' : r >= 1 ? 'bg-emerald-500/30' : r >= 0.5 ? 'bg-amber-500/30' : 'bg-rose-500/25');

export function CalendarView({ habits, completions, onToggle }) {
  const t = today();
  const T = parse(t);
  const [y, setY] = useState(T.getFullYear());
  const [m, setM] = useState(T.getMonth());
  const [sel, setSel] = useState(t);
  const done = useMemo(() => buildDoneMap(completions), [completions]);
  const shift = (n) => { const d = new Date(y, m + n, 1); setY(d.getFullYear()); setM(d.getMonth()); };
  const dateOf = (d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const rateOf = (ds) => rangeRate(habits, done, ds, ds).rate;
  const cells = [...Array(new Date(y, m, 1).getDay()).fill(null), ...Array.from({ length: monthDays(y, m) }, (_, i) => i + 1)];
  const dayList = habits
    .filter((h) => h.start_date <= sel && isScheduled(h, sel))
    .map((h) => ({ ...h, done: !!done[h.id]?.has(sel) }));
  const dayDone = dayList.filter((h) => h.done).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className={card}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <button className={ghost} onClick={() => shift(-12)} aria-label="Previous year">«</button>
            <button className={ghost} onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
          </div>
          <h2 className="font-semibold">{new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <div className="flex gap-1">
            <button className={ghost} onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
            <button className={ghost} onClick={() => shift(12)} aria-label="Next year">»</button>
            <button className={ghost} onClick={() => { setY(T.getFullYear()); setM(T.getMonth()); setSel(t); }}>Today</button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
          {DAYS.map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((d, i) => d === null ? <div key={`e${i}`} /> : (
            <button
              key={d}
              onClick={() => setSel(dateOf(d))}
              className={`aspect-square rounded-xl border p-1 text-sm transition ${tone(rateOf(dateOf(d)))} ${dateOf(d) === sel ? 'border-indigo-500 ring-2 ring-indigo-500' : 'border-transparent'} ${dateOf(d) === t ? 'font-bold' : ''}`}
            >
              <span>{d}</span>
              <span className="block text-[10px] opacity-70">{rateOf(dateOf(d)) === null ? '' : `${pct(rateOf(dateOf(d)))}%`}</span>
            </button>
          ))}
        </div>
      </section>
      <section className={card}>
        <h3 className="font-semibold">{parse(sel).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</h3>
        {dayList.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No habits scheduled on this day.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-500">{dayDone} of {dayList.length} completed</p>
            <ul className="mt-3 space-y-2">
              {dayList.map((h) => {
                const label = h.done ? 'Completed' : sel < t ? 'Missed' : sel === t ? 'Pending' : 'Upcoming';
                return (
                  <li key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{h.name}</p>
                      <p className="text-xs text-slate-500">{label}</p>
                    </div>
                    <button disabled={sel > t} className={h.done ? ghost : primary} onClick={() => onToggle(h.id, sel)}>
                      {h.done ? 'Undo' : 'Complete'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

export function AnalyticsView({ a }) {
  const delta = a.thisRate != null && a.lastRate != null ? pct(a.thisRate) - pct(a.lastRate) : null;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Stat label="This month" value={`${pct(a.thisRate)}%`} />
        <Stat label="Last month" value={`${pct(a.lastRate)}%`} />
        <Stat label="Change" value={delta === null ? 'n/a' : `${delta >= 0 ? '+' : ''}${delta} pts`} />
      </div>
      <Panel title="Insights">
        <ul className="list-inside list-disc space-y-1 text-sm">{a.insights.map((s) => <li key={s}>{s}</li>)}</ul>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Weekly productivity (%)">
          <Chart>
            <BarChart data={a.weekly}>
              <XAxis dataKey="label" /><YAxis domain={[0, 100]} /><Tooltip />
              <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </Chart>
        </Panel>
        <Panel title="Monthly productivity (%)">
          <Chart>
            <LineChart data={a.monthly}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="label" /><YAxis domain={[0, 100]} /><Tooltip />
              <Line type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={2} dot={false} />
            </LineChart>
          </Chart>
        </Panel>
        <Panel title="Yearly performance (%)">
          <Chart>
            <BarChart data={a.yearly}>
              <XAxis dataKey="label" /><YAxis domain={[0, 100]} /><Tooltip />
              <Bar dataKey="value" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </Chart>
        </Panel>
        <Panel title="Category performance (%)">
          <Chart>
            <BarChart data={a.category}>
              <XAxis dataKey="label" /><YAxis domain={[0, 100]} /><Tooltip />
              <Bar dataKey="value" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </Chart>
        </Panel>
      </div>
      <Panel title="Habit-wise completion">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr><th className="py-2">Habit</th><th>Category</th><th>Rate</th><th>Current</th><th>Longest</th></tr>
            </thead>
            <tbody>
              {a.habitRows.map((r) => (
                <tr key={r.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-2 font-medium">{r.name}</td>
                  <td>{r.category}</td>
                  <td>{r.scheduled ? `${pct(r.rate)}%` : '—'}</td>
                  <td>{r.current}</td>
                  <td>{r.longest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Most consistent"><RankList items={a.most} /></Panel>
        <Panel title="Least consistent"><RankList items={a.least} /></Panel>
      </div>
    </div>
  );
}
