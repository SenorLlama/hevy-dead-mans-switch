'use client';
import { useState, useTransition } from 'react';
import { arm, sendTest } from '@/app/actions';

export function ArmButton() {
  const [error, setError] = useState(''), [busy, start] = useTransition();
  return <div className="armwrap"><button className="arm" disabled={busy} onClick={() => start(async () => setError((await arm()) ?? ''))}><img src="/button.webp" alt="" className="fill" /><span>{busy ? 'Arming' : 'Arm it'}</span></button>{error && <p role="alert" className="error">{error}</p>}</div>;
}
export function TestButton() {
  const [r, setR] = useState<{ ok: boolean; text: string } | null>(null), [busy, start] = useTransition();
  return <div className="row"><button className="soft" disabled={busy || r?.ok} onClick={() => start(async () => setR(await sendTest()))}>{busy ? 'Sending test' : r?.ok ? r.text : 'Send myself a test first'}</button>{r && !r.ok && <p role="alert" className="error">{r.text}</p>}</div>;
}
