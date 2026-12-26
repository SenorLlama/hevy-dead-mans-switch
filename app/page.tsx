import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Bomb } from '@/components/art';
import { AccountLink, Screen } from '@/components/screen';
import { currentUser } from '@/lib/session';

export default async function Welcome() {
  const user = await currentUser();
  if (user?.live || user?.last) redirect('/countdown');
  return (
    <Screen right={user ? <AccountLink /> : <a href="/api/hevy/start" className="soft">Log in</a>}
      head={<><h1 className="xl">Work out, or your ex gets the email.</h1><p>Promise some workouts and pick who finds out. Miss the deadline, and an embarrassing email sends itself.</p></>}
      art={<Bomb className="hero" />}>
      {user ? <Link href="/promise" className="pill">Make a promise</Link> : <a href="/api/hevy/start" className="pill">Continue with Hevy</a>}
      <div className="note">{user ? `Logged in as ${user.username}` : <>We only read your workouts. <Link href="/privacy">Privacy</Link> and <Link href="/terms">terms</Link></>}</div>
    </Screen>
  );
}
