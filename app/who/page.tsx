import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EmailForm } from '@/components/email-form';
import { drafts, firstName, isWeek } from '@/lib/copy';
import { readEmail } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Pick who finds out' };

export default async function Page() {
  const user = await requireUser(), d = user.draft;
  if (user.live) redirect('/countdown');
  if (!d?.deadline) redirect('/promise');
  const week = isWeek(d.deadline, Date.now()), name = firstName(user.username);
  const [subject, body] = drafts(d.who, d.goal, name, week)[0];
  return <EmailForm who={d.who} goal={d.goal} week={week} step={2} back="/promise" submit={user.google_ok ? 'Next: arm it' : 'Next: link Gmail'}
    email={readEmail(d) ?? { to: '', name, subject, body, joke: 0, edited: false }}
    head={<><h1>Who finds out?</h1><p className="desk">Pick someone and we&apos;ll write the email. Change any word you like.</p></>} />;
}
