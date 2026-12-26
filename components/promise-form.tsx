'use client';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { savePromise } from '@/app/actions';
import { Bomb } from './art';
import { Icon } from './icons';
import { Screen } from './screen';

const DAYS = [['Fri', 5], ['Sat', 6], ['Sun', 0]] as const;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The next Friday, Saturday or Sunday whose chosen time is still ahead. */
function next(weekday: number, time: string): Date {
  const [h, m] = time.split(':').map(Number), now = new Date();
  for (let i = 0; ; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    if (d.getDay() === weekday && d.getTime() > now.getTime() + 30 * 6e4) return d;
  }
}

export function PromiseForm({ goal, deadline, last }: { goal: number; deadline: string | null; last: ReactNode }) {
  const [n, setN] = useState(goal), [day, setDay] = useState('Sun'), [time, setTime] = useState('21:00'), [date, setDate] = useState('');
  const [error, setError] = useState(''), [busy, start] = useTransition();
  useEffect(() => {
    // Dates belong to the person's own clock, so they are worked out here.
    const d = deadline ? new Date(deadline) : null;
    if (!d || d.getTime() < Date.now()) { setDate(ymd(new Date(Date.now() + 3 * 864e5))); return; }
    const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const hit = DAYS.find(([, w]) => next(w, t).getTime() === d.getTime());
    setTime(t); setDate(ymd(d)); setDay(hit ? hit[0] : 'Other');
  }, [deadline]);
  const submit = () => start(async () => {
    if (!time || (day === 'Other' && !date)) { setError('Pick a day and time.'); return; }
    const w = DAYS.find(([t]) => t === day);
    const at = w ? next(w[1], time) : new Date(`${date}T${time}`);
    setError((await savePromise(n, at.toISOString(), Intl.DateTimeFormat().resolvedOptions().timeZone)) ?? '');
  });
  return (
    <Screen step={1} back="/" head={<h1>How many workouts?</h1>}
      art={<div className="stepper">
        <button className="round" aria-label="One fewer workout" disabled={n === 1} onClick={() => setN(n - 1)}><Icon n="minus" s={24} /></button>
        <Bomb ring={{ total: n, done: 0 }} big={n} small={n === 1 ? 'workout' : 'workouts'} />
        <button className="round" aria-label="One more workout" disabled={n === 7} onClick={() => setN(n + 1)}><Icon n="plus" s={24} /></button>
      </div>}
      form={<fieldset className="stack">
        <legend className="note">Finish by</legend>
        <div className="segments">{[...DAYS.map(([t]) => t), 'Other'].map((t) => <button type="button" key={t} aria-pressed={t === day} onClick={() => setDay(t)}>{t}</button>)}</div>
        {day === 'Other' && <div className="field"><label htmlFor="date">Date</label><input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>}
        <div className="field"><label htmlFor="time">Time</label><input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
      </fieldset>}>
      <button className="pill" onClick={submit} disabled={busy}>Choose who finds out</button>
      {error ? <p role="alert" className="error">{error}</p> : <div className="note">{last}</div>}
    </Screen>
  );
}
