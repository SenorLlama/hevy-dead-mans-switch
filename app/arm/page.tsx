import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ArmButton, TestButton } from '@/components/arm';
import { Icon } from '@/components/icons';
import { Screen } from '@/components/screen';
import { person, plural, when } from '@/lib/copy';
import { open } from '@/lib/crypto';
import { readEmail } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Arm it' };

export default async function Page() {
  const user = await requireUser(), d = user.draft, email = readEmail(d);
  if (user.live) redirect('/countdown');
  if (!d?.deadline) redirect('/promise');
  if (!email?.to) redirect('/who');
  if (!user.google_ok) redirect('/gmail');
  const now = Date.now(), p = person(d.who), locks = Date.parse(d.deadline) - 864e5;
  return (
    <Screen step={4} back="/who" order="art-low" art={<ArmButton />}
      head={<h1 className="md">{plural(d.goal)} by {when(d.deadline, d.tz, now)}, or {p.name} {p.gets} the email.</h1>}
      form={<ul className="terms">
        <li><Icon n="lock" /><span>{locks > now ? <>Locks {when(new Date(locks).toISOString(), d.tz, now)}. <i>Edit or cancel before then.</i></> : <>Locks right away. <i>You can&apos;t edit or cancel after.</i></>}</span></li>
        <li><Icon n="check" /><span>Counts workouts <i>you start after arming</i></span></li>
        <li><Icon n="med" /><span>{user.pass_used ? <>No sick pass left <i>this month</i></> : <>One sick pass a month, <i>injuries included</i></>}</span></li>
        <li><Icon n="mail" /><span>Sends from <i>{open(user.google_email!)}</i> to <i>{email.to}</i></span></li>
      </ul>}>
      <TestButton />
    </Screen>
  );
}
