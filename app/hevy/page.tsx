import type { Metadata } from 'next';
import Link from 'next/link';
import { Plug } from '@/components/art';
import { Screen } from '@/components/screen';
import { when } from '@/lib/copy';
import { currentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Link Hevy' };

export default async function Page({ searchParams }: { searchParams: Promise<{ soon?: string }> }) {
  if ((await searchParams).soon) return (
    <Screen order="art-top" art={<Plug />} head={<><h1 className="lg">Not open yet.</h1><p>We&apos;re still setting up the link to Hevy. Check back soon.</p></>}>
      <Link href="/" className="soft">Back to the start</Link>
    </Screen>
  );
  const user = await currentUser(), p = user?.live;
  return (
    <Screen order="art-top" art={<Plug />} head={<><h1 className="lg">We can&apos;t count workouts without Hevy.</h1><p>Link Hevy so we can see when you finish a workout. We only read your workouts and never change them.{p && ` Link it by ${when(p.deadline!, p.tz, Date.now())}, or the email won't send.`}</p></>}>
      <a href="/api/hevy/start" className="pill">Link Hevy</a>
      <Link href={user ? '/account' : '/'} className="soft">{user ? 'Your account' : 'Not now'}</Link>
    </Screen>
  );
}
