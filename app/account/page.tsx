import type { Metadata } from 'next';
import Link from 'next/link';
import { deleteAccount, logOut, unlinkGmail } from '@/app/actions';
import { Ask } from '@/components/ask';
import { Screen } from '@/components/screen';
import { open } from '@/lib/crypto';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Your account' };

export default async function Page() {
  const user = await requireUser();
  return (
    <Screen order="art-low" back={user.live ? '/countdown' : '/'} head={<h1>Your account</h1>}
      art={<div className="stack account-cards">
        <div className="card">
          <div className="line tall"><div className="grow"><b>Hevy</b><small>{user.username} (your login)</small></div>
            <Ask label="Unlink" aria="Unlink Hevy" question="Unlink Hevy? It's your login, so this deletes your account and ends any promise." keep="Keep Hevy" confirm="Unlink and delete" action={deleteAccount} /></div>
          <div className="line tall"><div className="grow"><b>Gmail</b><small>{user.google_email ? open(user.google_email) + (user.google_ok ? '' : ' (needs linking again)') : 'Not linked'}</small></div>
            {user.google_email && <Ask label="Unlink" aria="Unlink Gmail" question={user.live ? 'Unlink Gmail? This promise ends and no email sends.' : 'Unlink Gmail?'} keep="Keep Gmail" confirm="Unlink Gmail" action={unlinkGmail} />}</div>
        </div>
        <div className="note">If you unlink either one during a promise, the promise ends and no email sends.</div>
        <div className="card"><div className="line"><b className="grow">Sick pass</b><span className="mut">{user.pass_used ? 'Used this month' : '1 left this month'}</span></div></div>
      </div>}>
      <Ask label="Delete account" question="Delete your account? Any promise ends, your data is erased, and you can't undo it." keep="Keep account" confirm="Delete account" action={deleteAccount}
        others={<form action={logOut}><button className="soft">Log out</button></form>} />
      <div className="note"><Link href="/privacy">Privacy</Link> and <Link href="/terms">terms</Link></div>
    </Screen>
  );
}
