import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Envelope, Plug } from '@/components/art';
import { Screen, Tick } from '@/components/screen';
import { person } from '@/lib/copy';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Link Gmail' };

export default async function Page({ searchParams }: { searchParams: Promise<{ missing?: string; error?: string }> }) {
  const user = await requireUser(), q = await searchParams;
  if (!user.live && !user.draft?.email) redirect('/promise');
  if (q.missing || q.error) return (
    <Screen order="art-top" art={<Plug />}
      head={<><h1>Gmail can&apos;t send yet.</h1><p>{q.missing ? "The box that lets us send your email wasn't checked." : "Google didn't finish linking."} Your promise and email are saved.</p></>}
      form={<Tick on={false} caption="Check this box on Google's page" />}>
      <a href="/api/google/start" className="pill">Link Gmail again</a>
      <Link href={user.live ? '/countdown' : '/'} className="soft">Finish later</Link>
    </Screen>
  );
  const p = person((user.live ?? user.draft)!.who);
  return (
    <Screen step={3} back="/who" art={<Envelope />}
      head={<><h1 className="lg">{p.Name} should hear it from you.</h1><p>Link Gmail so the email comes from you. We only send the one you arm, or a test if you ask. We can&apos;t read your mail.</p></>}
      form={<Tick on caption="On Google's page, check this box" />}>
      <a href="/api/google/start" className="pill">Link Gmail</a>
    </Screen>
  );
}
