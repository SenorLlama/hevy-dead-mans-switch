import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cancelPromise, finishResult, sickPass } from '@/app/actions';
import { Bomb, CutBomb, Plug } from '@/components/art';
import { Ask } from '@/components/ask';
import { Icon } from '@/components/icons';
import { AccountLink, Screen } from '@/components/screen';
import { Timer } from '@/components/timer';
import { person, plural, shortDay, spare, when } from '@/lib/copy';
import { readEmail, stateTag, type PromiseRow } from '@/lib/db';
import { footer } from '@/lib/google';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Countdown' };

function Result({ p, now }: { p: PromiseRow; now: number }) {
  const who = person(p.who), fresh = finishResult.bind(null, 'new'), count = `You logged ${p.logged} of ${plural(p.goal)}`;
  if (p.status === 'defused') return (
    <Screen theme="light" art={<CutBomb />}
      head={<><h1 className="xl">{who.Name} {who.suspects} nothing.</h1><p>You did {p.goal > 1 ? `all ${p.goal} workouts` : 'your workout'} with {spare(Date.parse(p.deadline!) - Date.parse(p.ended_at!))} to spare. The email was deleted.</p></>}>
      <form action={finishResult.bind(null, 'again')} className="wide-form"><button className="pill">Repeat next week</button></form>
      <form action={finishResult.bind(null, 'home')}><button className="soft">Take a week off</button></form>
    </Screen>
  );
  const e = readEmail(p);
  if (p.status === 'sent' && e) return (
    <Screen theme="hot" head={<><h1 className="xxl">{who.Name} {who.knows}.</h1><p>{count}, so this went out from your Gmail.</p></>}
      art={<article className="paper sent"><div className="note">To {e.to}, {when(p.ended_at!, p.tz, now)}</div><h2>{e.subject}</h2><div className="body">{e.body}</div><footer>{footer(e.name)}</footer></article>}>
      <form action={fresh} className="wide-form"><button className="pill">Make a new promise</button></form>
    </Screen>
  );
  const why = p.status === 'unsure' ? `${count}. We tried to send the email, but Gmail never confirmed it. Check your Sent folder. We won't try again.`
    : p.reason === 'hevy' ? "Hevy got unlinked, so we couldn't count your workouts. The email was deleted."
    : p.reason === 'gmail' ? `${count}, but Gmail wouldn't send the email. It was deleted.`
    : p.reason === 'unlinked' ? 'You unlinked Gmail, so the promise ended. The email was deleted.'
    : "We couldn't check your workouts in time, so we didn't send anything. The email was deleted.";
  return (
    <Screen order="art-top" art={<Plug />} head={<><h1 className="lg">{p.status === 'unsure' ? `${who.Name} might know.` : 'Nothing sent.'}</h1><p>{why}</p></>}>
      <form action={fresh} className="wide-form"><button className="pill">Make a new promise</button></form>
    </Screen>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ timer?: string }> }) {
  const user = await requireUser(), p = user.live, now = Date.now();
  if (!p) { if (user.last) return <Result p={user.last} now={now} />; redirect('/'); }
  const who = person(p.who), left = Math.max(0, p.goal - p.logged), over = Date.parse(p.deadline!) <= now;
  const timer = { deadline: p.deadline!, locksAt: p.locks_at!, now, tag: stateTag(user) };
  if (!user.hevy_ok && !over) redirect('/hevy');
  if (!user.google_ok && !over && !(await searchParams).timer) return (
    <Screen order="art-top" art={<Plug />}
      head={<><h1 className="lg">Gmail got unlinked.</h1><p>This can happen when you change your Google password. Link it again by {when(p.deadline!, p.tz, now)}, or the email won&apos;t send.</p></>}
      form={<div className="card"><div className="line"><Timer {...timer} small /><span className="mut">{plural(left)} to go</span></div></div>}>
      <a href="/api/google/start" className="pill">Link Gmail again</a>
      <Link href="/countdown?timer=1" className="soft">Back to countdown</Link>
    </Screen>
  );
  const locked = now >= Date.parse(p.locks_at!);
  const state = <div className="state"><Icon n="lock" s={18} />{over ? 'This takes a minute or two' : Date.parse(p.locks_at!) <= Date.parse(p.starts_at!) ? 'Locked since you armed it' : `${locked ? 'Locked since' : 'Locks'} ${when(p.locks_at!, p.tz, now)}`}</div>;
  return (
    <Screen wide right={<AccountLink />} head={<Timer {...timer} label={over ? 'Checking your workouts' : `until ${who.name} ${who.gets} the email`} />}
      art={<Bomb ring={{ total: p.goal, done: p.logged }} big={left} small="to go" />}
      form={p.workouts.length > 0 && <ul className="card">{p.workouts.slice(0, 3).reverse().map((w) => <li className="line" key={w.id}><Icon n="check" w={2.2} /><b>{w.title}</b><span className="mut">{shortDay(w.at, p.tz)}</span></li>)}</ul>}>
      {over ? state : locked ? (user.pass_used ? state :
        <Ask note={state} label="Use sick pass" question="Use your sick pass? This promise ends and no email sends." keep="Keep going" confirm="Use sick pass" action={sickPass} />)
        : <Ask note={state} label="Cancel promise" question="Cancel this promise? Your email will be deleted." keep="Keep promise" confirm="Cancel promise" action={cancelPromise}
            others={<Link href="/edit" className="soft">Edit the email</Link>} />}
    </Screen>
  );
}
