import { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';
import { today, addDays, isScheduled, buildDoneMap, computeAnalytics } from './lib/stats';
import { Dashboard, CalendarView, AnalyticsView, CATS, DAYS, card, primary, ghost, field } from './Views';
import { LayoutDashboard, ListChecks, CalendarDays, BarChart3, Database, LogOut, Plus, Pencil, Trash2, Moon, Sun, Search, Download, Upload, X } from 'lucide-react';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'habits', label: 'Habits', icon: ListChecks },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'data', label: 'Data', icon: Database },
];

const AUTH_REDIRECT_URL = import.meta.env.VITE_AUTH_REDIRECT_URL || 'https://habitflow-20261216.netlify.app';

const Message = ({ title, text }) => (
  <div className="flex min-h-screen items-center justify-center p-6 text-center">
    <div>
      <h1 className="text-xl font-semibold">{title}</h1>
      {text && <p className="mt-2 max-w-md text-sm text-slate-500">{text}</p>}
    </div>
  </div>
);

const Banner = ({ tone, children, onClose }) => (
  <div className={`flex items-start justify-between gap-3 rounded-xl p-3 text-sm ${tone === 'err' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>
    <span>{children}</span>
    <button onClick={onClose} aria-label="Dismiss"><X className="h-4 w-4" /></button>
  </div>
);

export default function App() {
  const [session, setSession] = useState(null);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return setReady(true);
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecoveringPassword(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!supabase) return <Message title="Configuration missing" text="Copy .env.example to .env, add your Supabase URL and anon key, then restart the dev server." />;
  if (!ready) return <Message title="Loading…" />;
  if (!session || recoveringPassword) {
    return <Auth recoveringPassword={recoveringPassword} onPasswordUpdated={() => setRecoveringPassword(false)} />;
  }
  return <Workspace user={session.user} />;
}

function Auth({ recoveringPassword = false, onPasswordUpdated }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [showResendConfirmation, setShowResendConfirmation] = useState(false);

  async function resendConfirmation() {
    setErr(''); setInfo('');
    if (!email.includes('@')) return setErr('Enter your email address first.');
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: AUTH_REDIRECT_URL },
      });
      if (error) throw error;
      setInfo('Confirmation email requested. Check your inbox and spam folder; email delivery may be limited by the project settings.');
    } catch (error) {
      setErr(error.message || 'Unable to resend the confirmation email. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setErr(''); setInfo('');
    if (!recoveringPassword && !email.includes('@')) return setErr('Enter a valid email.');
    if (mode !== 'reset' && password.length < 6) return setErr('Password must be at least 6 characters.');
    setBusy(true);
    try {
      if (recoveringPassword) {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onPasswordUpdated();
        return;
      }

      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: AUTH_REDIRECT_URL });
        if (error) throw error;
        setInfo('Password reset link sent. Check your email.');
        return;
      }

      const { data, error } = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: AUTH_REDIRECT_URL },
        });
      if (error) {
        const message = error.message.toLowerCase();
        if (mode === 'signin' && message.includes('email not confirmed')) {
          setErr('Confirm your email before signing in. If the email did not arrive, request another below.');
          setShowResendConfirmation(true);
        } else if (mode === 'signin' && message === 'invalid login credentials') {
          setErr('Email or password is incorrect. If you just signed up, confirm your email or request another confirmation below. Otherwise, reset your password.');
          setShowResendConfirmation(true);
        } else {
          setErr(error.message);
        }
      } else if (mode === 'signup' && !data.session) {
        setShowResendConfirmation(true);
        setInfo(data.user?.identities?.length === 0
          ? 'An account may already exist for this email. Try signing in, resetting your password, or requesting a confirmation email below.'
          : 'This Supabase project still requires email confirmation. To sign in immediately after signup, turn off Confirm email in Supabase Auth settings.');
      }
    } catch (error) {
      setErr(error.message || 'Unable to complete the request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const title = recoveringPassword
    ? 'Choose a new password'
    : mode === 'reset'
      ? 'Reset your password'
      : mode === 'signin'
        ? 'Sign in to your account'
        : 'Create your account';

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className={`${card} w-full max-w-sm space-y-4`}>
        <h1 className="text-2xl font-bold">HabitFlow</h1>
        <p className="text-sm text-slate-500">{title}</p>
        {!recoveringPassword && (
          <input className={field} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        )}
        {mode !== 'reset' && (
          <input
            className={field}
            type="password"
            placeholder={recoveringPassword ? 'New password (min 6 characters)' : 'Password (min 6 characters)'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        )}
        {err && <p className="text-sm text-rose-500">{err}</p>}
        {info && <p className="text-sm text-emerald-600">{info}</p>}
        <button className={`${primary} w-full`} disabled={busy}>
          {busy ? 'Please wait…' : recoveringPassword ? 'Update password' : mode === 'reset' ? 'Send reset link' : mode === 'signin' ? 'Sign in' : 'Sign up'}
        </button>
        {!recoveringPassword && (
          <>
            {mode === 'signin' && (
              <button type="button" className="w-full text-sm text-indigo-600" onClick={() => { setMode('reset'); setErr(''); setInfo(''); }}>
                Forgot password?
              </button>
            )}
            {(mode === 'signin' || mode === 'signup') && showResendConfirmation && (
              <button type="button" className="w-full text-sm text-indigo-600" onClick={resendConfirmation} disabled={busy}>
                Resend confirmation email
              </button>
            )}
            {mode !== 'reset' && (
              <button type="button" className="w-full text-sm text-indigo-600" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setErr(''); setInfo(''); }}>
                {mode === 'signin' ? 'No account? Sign up' : 'Have an account? Sign in'}
              </button>
            )}
            {mode === 'reset' && (
              <button type="button" className="w-full text-sm text-indigo-600" onClick={() => { setMode('signin'); setErr(''); setInfo(''); }}>
                Back to sign in
              </button>
            )}
          </>
        )}
      </form>
    </div>
  );
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

function exportCSV(habits, completions) {
  const t = today();
  const done = buildDoneMap(completions);
  const rows = [['Date', 'Habit', 'Category', 'Status']];
  for (const h of habits) {
    for (let d = h.start_date; d <= t; d = addDays(d, 1)) {
      if (!isScheduled(h, d)) continue;
      rows.push([d, h.name, h.category, done[h.id]?.has(d) ? 'Completed' : d === t ? 'Pending' : 'Missed']);
    }
  }
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  download(`habitflow-${t}.csv`, csv, 'text/csv');
}

async function importJSON(file, user) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data.habits)) throw new Error('The file has no "habits" array.');
  const valid = data.habits.filter((h) => typeof h.name === 'string' && h.name.trim());
  if (!valid.length) throw new Error('No valid habits found in the file.');
  const rows = valid.map((h) => ({
    user_id: user.id,
    name: h.name.trim().slice(0, 120),
    description: String(h.description || ''),
    category: h.category || 'General',
    schedule: ['daily', 'weekly', 'custom'].includes(h.schedule) ? h.schedule : 'daily',
    days: Array.isArray(h.days) ? h.days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6) : [],
    start_date: /^\d{4}-\d{2}-\d{2}$/.test(h.start_date) ? h.start_date : today(),
  }));
  const { data: inserted, error } = await supabase.from('habits').insert(rows).select('id');
  if (error) throw error;
  const idMap = {};
  valid.forEach((h, i) => { if (h.id) idMap[h.id] = inserted[i].id; });
  const seen = new Set();
  const cs = (Array.isArray(data.completions) ? data.completions : [])
    .filter((c) => {
      const k = `${idMap[c.habit_id]}|${c.date}`;
      if (!idMap[c.habit_id] || !/^\d{4}-\d{2}-\d{2}$/.test(c.date) || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((c) => ({ habit_id: idMap[c.habit_id], date: c.date, user_id: user.id }));
  if (cs.length) {
    const r = await supabase.from('completions').upsert(cs, { onConflict: 'habit_id,date', ignoreDuplicates: true });
    if (r.error) throw r.error;
  }
  return { habits: rows.length, completions: cs.length };
}

function Workspace({ user }) {
  const [tab, setTab] = useState('dashboard');
  const [habits, setHabits] = useState([]);
  const [completions, setCompletions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('hf-theme') || 'light');
  const a = useMemo(() => computeAnalytics(habits, completions), [habits, completions]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('hf-theme', theme);
  }, [theme]);

  async function load() {
    setLoading(true);
    const [h, c] = await Promise.all([
      supabase.from('habits').select('*').order('created_at'),
      supabase.from('completions').select('habit_id,date').range(0, 99999),
    ]);
    if (h.error || c.error) setError((h.error || c.error).message);
    else { setHabits(h.data); setCompletions(c.data); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function toggle(habitId, date) {
    const prev = completions;
    const isDone = prev.some((c) => c.habit_id === habitId && c.date === date);
    setCompletions(isDone
      ? prev.filter((c) => !(c.habit_id === habitId && c.date === date))
      : [...prev, { habit_id: habitId, date }]);
    const q = isDone
      ? supabase.from('completions').delete().eq('habit_id', habitId).eq('date', date)
      : supabase.from('completions').upsert({ habit_id: habitId, date, user_id: user.id }, { onConflict: 'habit_id,date', ignoreDuplicates: true });
    const { error: e } = await q;
    if (e) { setCompletions(prev); setError(e.message); }
  }

  async function saveHabit(form, id) {
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      schedule: form.schedule,
      days: form.schedule === 'custom' ? form.days : [],
      start_date: form.start_date,
    };
    const { error: e } = id
      ? await supabase.from('habits').update(payload).eq('id', id)
      : await supabase.from('habits').insert({ ...payload, user_id: user.id });
    if (e) return setError(e.message);
    setModal(null);
    setNotice(id ? 'Habit updated.' : 'Habit created.');
    load();
  }

  async function deleteHabit(h) {
    if (!window.confirm(`Delete "${h.name}" and its entire history? This cannot be undone.`)) return;
    const { error: e } = await supabase.from('habits').delete().eq('id', h.id);
    if (e) setError(e.message);
    else { setNotice('Habit deleted.'); load(); }
  }

  async function handleImport(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const r = await importJSON(file, user);
      setNotice(`Imported ${r.habits} habits and ${r.completions} completions.`);
      load();
    } catch (err) {
      setError(err.message || 'Import failed.');
    }
  }

  const navBtn = (n) => (
    <button key={n.id} onClick={() => setTab(n.id)}
      className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${tab === n.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
      <n.icon className="h-4 w-4" />{n.label}
    </button>
  );

  const views = {
    dashboard: <Dashboard a={a} habits={habits} onToggle={toggle} />,
    habits: <HabitList habits={habits} completions={completions} onToggle={toggle} onEdit={(h) => setModal(h)} onDelete={deleteHabit} />,
    calendar: <CalendarView habits={habits} completions={completions} onToggle={toggle} />,
    analytics: <AnalyticsView a={a} />,
    data: (
      <DataPanel
        habits={habits}
        completions={completions}
        onExportJSON={() => download(`habitflow-${today()}.json`, JSON.stringify({ app: 'HabitFlow', version: 1, exported_at: new Date().toISOString(), habits, completions }, null, 2), 'application/json')}
        onExportCSV={() => exportCSV(habits, completions)}
        onImport={handleImport}
        onSignOut={() => supabase.auth.signOut()}
      />
    ),
  };

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1 border-r border-slate-200 p-4 dark:border-slate-800 md:flex">
        <div className="mb-4 flex items-center gap-2 px-2 py-3">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600" />
          <span className="text-lg font-bold">HabitFlow</span>
        </div>
        {NAV.map(navBtn)}
        <div className="mt-auto">
          <button className={`${ghost} w-full`} onClick={() => supabase.auth.signOut()}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-100/90 px-4 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90 md:px-8">
          <div>
            <h1 className="text-xl font-bold">{NAV.find((n) => n.id === tab).label}</h1>
            <p className="text-xs text-slate-500">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          </div>
          <div className="flex gap-2">
            <button className={ghost} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button className={primary} onClick={() => setModal({})}><Plus className="h-4 w-4" />New habit</button>
          </div>
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 p-3 dark:border-slate-800 md:hidden">{NAV.map(navBtn)}</nav>

        <div className="space-y-4 p-4 md:p-8">
          {error && <Banner tone="err" onClose={() => setError('')}>{error}</Banner>}
          {notice && <Banner tone="ok" onClose={() => setNotice('')}>{notice}</Banner>}
          {loading ? <p className="text-sm text-slate-500">Loading your data…</p> : views[tab]}
        </div>
      </main>

      {modal && <HabitForm initial={modal.id ? modal : null} onSave={saveHabit} onClose={() => setModal(null)} />}
    </div>
  );
}

function HabitList({ habits, completions, onToggle, onEdit, onDelete }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const t = today();
  const done = useMemo(() => buildDoneMap(completions), [completions]);
  const list = habits.filter((h) => (cat === 'All' || h.category === cat) && h.name.toLowerCase().includes(q.toLowerCase()));
  const cats = ['All', ...new Set(habits.map((h) => h.category))];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className={`${field} pl-9`} placeholder="Search habits" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className={`${field} w-auto`} value={cat} onChange={(e) => setCat(e.target.value)}>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-slate-500">{habits.length ? 'No habits match your search.' : 'No habits yet. Add your first habit to get started.'}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((h) => {
            const scheduledToday = h.start_date <= t && isScheduled(h, t);
            const isDone = !!done[h.id]?.has(t);
            return (
              <div key={h.id} className={card}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{h.name}</h3>
                    <p className="text-xs text-slate-500">
                      {h.category} · {h.schedule}{h.schedule === 'custom' ? ` (${h.days.map((d) => DAYS[d]).join(', ')})` : ''} · since {h.start_date}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => onEdit(h)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => onDelete(h)} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
                {h.description && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{h.description}</p>}
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{scheduledToday ? 'Scheduled today' : 'Not scheduled today'}</span>
                  <button disabled={!scheduledToday} onClick={() => onToggle(h.id, t)} className={isDone ? ghost : primary}>
                    {isDone ? 'Mark not completed' : 'Mark completed'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function HabitForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({
    name: '', description: '', category: 'General', schedule: 'daily', days: [], start_date: today(), ...initial,
  });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggleDay = (d) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() });

  function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return setErr('Name is required.');
    if (f.name.trim().length > 120) return setErr('Name must be 120 characters or fewer.');
    if (f.schedule === 'custom' && !f.days.length) return setErr('Pick at least one day for a custom schedule.');
    if (!f.start_date) return setErr('Start date is required.');
    setErr('');
    onSave(f, initial?.id);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className={`${card} max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto`}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{initial ? 'Edit habit' : 'New habit'}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <input className={field} placeholder="Habit name *" value={f.name} onChange={set('name')} maxLength={120} />
        <textarea className={field} rows={2} placeholder="Description" value={f.description} onChange={set('description')} />
        <div className="grid grid-cols-2 gap-3">
          <select className={field} value={f.category} onChange={set('category')}>
            {CATS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className={field} value={f.schedule} onChange={set('schedule')}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly (every 7 days)</option>
            <option value="custom">Custom days</option>
          </select>
        </div>
        {f.schedule === 'custom' && (
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d, i) => (
              <button type="button" key={d} onClick={() => toggleDay(i)}
                className={`rounded-lg px-3 py-1 text-sm ${f.days.includes(i) ? 'bg-indigo-600 text-white' : 'border border-slate-300 dark:border-slate-700'}`}>{d}</button>
            ))}
          </div>
        )}
        <label className="block text-sm">Start date
          <input type="date" className={`${field} mt-1`} value={f.start_date} onChange={set('start_date')} />
        </label>
        {err && <p className="text-sm text-rose-500">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={ghost} onClick={onClose}>Cancel</button>
          <button className={primary}>Save</button>
        </div>
      </form>
    </div>
  );
}

function DataPanel({ habits, completions, onExportJSON, onExportCSV, onImport, onSignOut }) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className={card}>
        <h2 className="font-semibold">Export</h2>
        <p className="mt-1 text-sm text-slate-500">Download a full copy of your data. Exporting never changes anything.</p>
        <div className="mt-4 flex gap-2">
          <button className={primary} onClick={onExportJSON}><Download className="h-4 w-4" />JSON</button>
          <button className={ghost} onClick={onExportCSV}><Download className="h-4 w-4" />CSV</button>
        </div>
      </section>
      <section className={card}>
        <h2 className="font-semibold">Import JSON</h2>
        <p className="mt-1 text-sm text-slate-500">Imports add habits and history to your account. Existing data is never replaced or deleted.</p>
        <label className={`${primary} mt-4 cursor-pointer`}>
          <Upload className="h-4 w-4" />Choose file
          <input type="file" accept="application/json,.json" className="hidden" onChange={onImport} />
        </label>
      </section>
      <section className={`${card} md:col-span-2`}>
        <h2 className="font-semibold">Account</h2>
        <p className="mt-1 text-sm text-slate-500">{habits.length} habits and {completions.length} check-ins stored in your account.</p>
        <button className={`${ghost} mt-4`} onClick={onSignOut}><LogOut className="h-4 w-4" />Sign out</button>
      </section>
    </div>
  );
}
