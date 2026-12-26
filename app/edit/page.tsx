import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EmailForm } from '@/components/email-form';
import { isWeek, when } from '@/lib/copy';
import { readEmail } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Edit the email' };

export default async function Page() {
  const user = await requireUser(), p = user.live, email = readEmail(p), now = Date.now();
  if (!p || !email || now >= Date.parse(p.locks_at!)) redirect('/countdown');
  return <EmailForm who={p.who} goal={p.goal} week={isWeek(p.deadline, Date.parse(p.starts_at!))} email={email} back="/countdown" submit="Save changes" discard
    head={<><h1>Edit the email.</h1><p>You can change it until {when(p.locks_at!, p.tz, now)}.</p></>} />;
}
