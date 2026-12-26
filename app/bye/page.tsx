import type { Metadata } from 'next';
import Link from 'next/link';
import { Bomb } from '@/components/art';
import { Screen } from '@/components/screen';

export const metadata: Metadata = { title: 'Logged out' };

export default async function Page({ searchParams }: { searchParams: Promise<{ live?: string }> }) {
  const { live } = await searchParams;
  return (
    <Screen art={<Bomb className="hero" />}
      head={<><h1 className="xl">{live ? 'Logged out. Still ticking.' : 'Logged out.'}</h1><p>{live ? 'Your workouts still count, and the email still sends if you fall short.' : 'Come back when you feel like making a promise.'}</p></>}>
      <a href="/api/hevy/start" className="pill">Log in with Hevy</a>
      <Link href="/" className="soft">Back to the start</Link>
    </Screen>
  );
}
