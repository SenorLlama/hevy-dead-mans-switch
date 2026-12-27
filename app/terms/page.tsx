import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: "Terms - Dead Man's Switch" };

export default function Page() {
  return (
    <main className="legal">
      <Link href="/" className="brand">Dead Man&apos;s Switch</Link>
      <h1>Terms</h1>
      <p>Last updated December 27, 2026</p>
      <h2>What you agree to</h2>
      <ul>
        <li>You must be 16 or older and have your own Hevy account.</li>
        <li>If you miss a promise you armed, we send your email from your Gmail to the person you picked. It can&apos;t be unsent.</li>
        <li>You can edit or cancel until 24 hours before the deadline. After that, only a sick pass, unlinking an account or deleting your account stops it.</li>
        <li>You wrote or approved the email, so you&apos;re responsible for what it says. Send it only to someone you know who will take it as a joke, never to someone who has asked you not to contact them.</li>
        <li>Don&apos;t use this to threaten, harass, spam, or pretend to be someone else. We may remove accounts that do.</li>
      </ul>
      <h2>How workouts count</h2>
      <p>A workout counts if you start it after arming and finish and save it in Hevy by the deadline. If we can&apos;t check your workouts or reach Gmail, nothing sends.</p>
      <h2>Your health comes first</h2>
      <p>Don&apos;t train sick or hurt to beat a timer. That&apos;s what the sick pass is for. This app doesn&apos;t give medical or training advice.</p>
      <h2>The rest</h2>
      <p>This is a free hobby project, provided as is, with no guarantee that it always works or that an email always sends. It&apos;s an independent app, not made or endorsed by Hevy or Google.</p>
      <p>See also <Link href="/privacy">privacy</Link>.</p>
    </main>
  );
}
