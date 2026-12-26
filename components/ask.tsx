'use client';
import { useState, useTransition, type ReactNode } from 'react';

type Act = () => Promise<string | void>;
/** A button that asks first, in place, and says what will happen. */
export function Ask({ label, aria, question, keep, confirm, action, note, others }: {
  label: string; aria?: string; question: string; keep: string; confirm: string; action: Act; note?: ReactNode; others?: ReactNode;
}) {
  const [asking, setAsking] = useState(false), [error, setError] = useState(''), [busy, start] = useTransition();
  if (!asking) return <div className="ask">{note}<div className="row">{others}<button className="soft" aria-label={aria} onClick={() => setAsking(true)}>{label}</button></div></div>;
  return (
    <div className="ask">
      <p role="alert" className="question">{error || question}</p>
      <div className="row">
        <button className="soft" autoFocus disabled={busy} onClick={() => { setAsking(false); setError(''); }}>{keep}</button>
        {!error && <button className="soft" disabled={busy} onClick={() => start(async () => { const e = await action(); if (e) setError(e); })}>{confirm}</button>}
      </div>
    </div>
  );
}
