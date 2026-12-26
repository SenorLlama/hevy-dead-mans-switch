import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: "Privacy - Dead Man's Switch" };

export default function Page() {
  return (
    <main className="legal">
      <Link href="/" className="brand">Dead Man&apos;s Switch</Link>
      <h1>Privacy</h1>
      <p>Last updated December 26, 2026</p>
      <h2>What we store</h2>
      <ul>
        <li><b>From Hevy:</b> your user ID, username, and access tokens. While a promise runs, we also keep the title and start time of workouts that count toward it.</li>
        <li><b>From Google:</b> your email address and a token that can send email. It can&apos;t read, search or delete your mail.</li>
        <li><b>From you:</b> your promise, and the email you write, including who it goes to.</li>
      </ul>
      <p>Tokens, email addresses and emails are encrypted before we store them. We use one cookie to keep you logged in. There are no ads, trackers or analytics.</p>
      <h2>When we send email</h2>
      <p>We send from your Gmail in two cases: you miss a promise you armed, or you ask for a test, which goes only to you. The person who gets the email sees your Gmail address and a line saying the email was sent automatically. They don&apos;t get anything else from us.</p>
      <h2>Google user data</h2>
      <p>We use Google data only to link your account and send those emails. We don&apos;t sell it, share it, use it for ads, or use it to train AI. Our use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
      <h2>Who else handles it</h2>
      <p>The app runs on Vercel and stores data in Supabase. Neither may use it for anything else. We don&apos;t combine your data with anyone else&apos;s.</p>
      <h2>When we delete it</h2>
      <ul>
        <li>When you keep, cancel or skip a promise, the email is deleted right away.</li>
        <li>After an email sends, we keep a copy so you can see it. It&apos;s deleted when you leave that screen or make a new promise.</li>
        <li>When you unlink Gmail, we delete the token and ask Google to cancel it.</li>
        <li>When you delete your account or unlink Hevy, we delete everything right away. Backups may take a few more days to clear.</li>
      </ul>
      <p>You can do all of this from <Link href="/account">your account</Link>. To ask a question, <a href="https://github.com/SenorLlama/hevy-dead-mans-switch/issues">open an issue on GitHub</a>. Issues are public, so leave out anything private.</p>
    </main>
  );
}
