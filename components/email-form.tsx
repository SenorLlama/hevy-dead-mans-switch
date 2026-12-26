'use client';
import Link from 'next/link';
import { useRef, useState, useTransition, type ReactNode } from 'react';
import { saveEmail } from '@/app/actions';
import { checkEmail, drafts, PEOPLE, type Who } from '@/lib/copy';
import type { Email } from '@/lib/db';
import { Icon } from './icons';
import { Screen } from './screen';

export function EmailForm({ who: who0, email, goal, week, head, submit, step, back, discard }: {
  who: string; email: Email; goal: number; week: boolean; head: ReactNode; submit: string; step?: number; back: string; discard?: boolean;
}) {
  const [who, setWho] = useState(who0), [e, setE] = useState(email), [mine, setMine] = useState<Email | null>(null);
  const [error, setError] = useState(''), [busy, start] = useTransition(), body = useRef<HTMLTextAreaElement>(null);
  const joke = (w: string, i: number, name: string) => { const [subject, text] = drafts(w, goal, name, week)[i]; return { subject, body: text, joke: i, edited: false }; };
  const type = (v: Partial<Email>) => { setMine(null); setError(''); setE({ ...e, ...v, edited: true }); };
  const pick = (w: Who) => { if (w === who) return; setWho(w); setMine(null); setError(''); setE({ ...e, to: '', ...joke(w, 0, e.name) }); };
  const shuffle = () => { if (e.edited) setMine(e); setE({ ...e, ...joke(who, 1 - e.joke, e.name) }); };
  const rename = (name: string) => { setError(''); setE({ ...e, name, ...(e.edited ? {} : joke(who, e.joke, name)) }); };
  const save = () => { const bad = checkEmail(e); if (bad) setError(bad); else start(async () => setError((await saveEmail(who, e)) ?? '')); };
  return (
    <Screen step={step} back={back} order="art-low" head={head}
      form={<div className="chips">{(Object.keys(PEOPLE) as Who[]).map((w) => <button key={w} aria-pressed={w === who} onClick={() => pick(w)}>{w}</button>)}</div>}
      art={<div className="paper mail">
        <div className="mailrow"><label htmlFor="to">To</label><input id="to" type="email" inputMode="email" autoComplete="off" placeholder="name@example.com" value={e.to} onChange={(x) => { setError(''); setE({ ...e, to: x.target.value }); }} /></div>
        <div className="mailrow"><label htmlFor="name">Signed</label><input id="name" autoComplete="given-name" value={e.name} maxLength={60} onChange={(x) => rename(x.target.value)} /></div>
        <input id="subject" aria-label="Subject" value={e.subject} maxLength={200} onChange={(x) => type({ subject: x.target.value })} />
        <textarea ref={body} aria-label="Email" value={e.body} maxLength={4000} onChange={(x) => type({ body: x.target.value })} />
        <div className="mailbar">
          <button onClick={shuffle}><Icon n="dice" />Another joke</button>
          {mine ? <button onClick={() => { setE(mine); setMine(null); }}><Icon n="pen" s={18} />Restore my version</button> : <button onClick={() => body.current?.focus()}><Icon n="pen" s={18} />Edit</button>}
        </div>
      </div>}>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="pill" onClick={save} disabled={busy}>{submit}</button>
      {discard && <Link href={back} className="soft">Discard changes</Link>}
    </Screen>
  );
}
