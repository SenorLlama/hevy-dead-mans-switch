import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './icons';

const STEPS = ['Promise', 'Who', 'Gmail', 'Arm'];
type Props = {
  theme?: 'dark' | 'light' | 'hot'; order?: 'art-mid' | 'art-low' | 'art-top'; wide?: boolean; back?: string; step?: number; right?: ReactNode;
  head: ReactNode; art?: ReactNode; form?: ReactNode; children?: ReactNode;
};
/** Phone: one column. Desktop: words on the left, picture on the right. */
export function Screen({ theme = 'dark', order = 'art-mid', wide, back, step, right, head, art, form, children }: Props) {
  return (
    <main className={`screen ${theme} ${order} ${wide ? 'wide' : ''}`}>
      <header className="bar">
        {back ? <Link href={back} className="back" aria-label="Back"><Icon n="back" s={24} /></Link> : <Link href="/" className="brand">Dead Man&apos;s Switch</Link>}
        {step && (
          <ol className="steps" aria-label={`Step ${step} of 4`}>
            {STEPS.map((s, i) => <li key={s} aria-current={i + 1 === step ? 'step' : undefined} className={i < step ? 'on' : ''}><span>{s}</span></li>)}
          </ol>
        )}
        <div className="right">{right}</div>
      </header>
      <div className="grid">
        <div className="head">{head}</div>
        {art && <div className="art">{art}</div>}
        {form && <div className="form">{form}</div>}
        <div className="acts">{children}</div>
      </div>
    </main>
  );
}
export const AccountLink = () => <Link href="/account" className="soft account" aria-label="Your account"><Icon n="person" s={18} /><span>Account</span></Link>;
export const Tick = ({ on, caption }: { on: boolean; caption: string }) => (
  <div className="stack"><div className="note">{caption}</div><div className="card"><div className="line"><span className={`box ${on ? 'on' : ''}`}>{on && <Icon n="check" s={16} w={2.6} />}</span><b>Send email on your behalf</b></div></div></div>
);
