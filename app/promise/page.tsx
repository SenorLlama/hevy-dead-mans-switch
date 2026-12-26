import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { PromiseForm } from '@/components/promise-form';
import { shortDay } from '@/lib/copy';
import type { User } from '@/lib/db';
import { lastWorkout } from '@/lib/hevy';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Make a promise' };

async function Last({ user }: { user: User }) {
  const w = await lastWorkout(user).catch(() => null);
  const near = w && Date.now() - Date.parse(w.at) < 6 * 864e5;
  return <>Hevy linked.{w && ` Last workout: ${w.title.slice(0, 40)}${near ? `, ${shortDay(w.at, user.draft?.tz ?? 'America/New_York')}` : ''}`}</>;
}
export default async function Page() {
  const user = await requireUser();
  if (user.live || user.last) redirect('/countdown');
  if (!user.hevy_ok) redirect('/hevy');
  return <PromiseForm goal={user.draft?.goal ?? 4} deadline={user.draft?.deadline ?? null} last={<Suspense fallback="Hevy linked.">{<Last user={user} />}</Suspense>} />;
}
