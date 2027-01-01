import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: "Privacy - Dead Man's Switch" };

export default function Page() {
  return (
    <main className="legal">
      <Link href="/" className="brand">Dead Man&apos;s Switch</Link>
      <h1>Privacy</h1>
      <p>Last updated January 1, 2027</p>
      <h2>What we store</h2>
      <ul>
        <li><b>From Hevy:</b> your user ID, username, and access tokens. While a promise runs, we also keep the title and start time of workouts that count toward it.</li>
        <li><b>From Google:</b> your email address and a token that can send email. It can&apos;t read, search or delete your mail.</li>
        <li><b>From you:</b> your promise, and the email you write, including who it goes to.</li>
      </ul>
      <p>We use one cookie to keep you logged in, and short-lived ones while you link an account. There are no ads, trackers or analytics.</p>
      <h2>How we protect it</h2>
      <p>Your Google tokens and the emails you write are sensitive, so this is how we protect them:</p>
      <ul>
        <li><b>Encrypted in transit.</b> Everything sent between your browser, the app, our database, Google and Hevy travels over HTTPS (TLS).</li>
        <li><b>Encrypted in storage.</b> We encrypt Google and Hevy tokens, your Gmail address, the recipient&apos;s address and your email with AES-256-GCM before they reach the database. The key is kept apart from the database, so a copy of the database alone can&apos;t reveal them. The database&apos;s disks are encrypted too.</li>
        <li><b>Limited access.</b> Only the app&apos;s own server can read or change the database. Public access is blocked. Only the developer who runs the app can manage it, and only to keep it working, fix a problem or meet a legal duty.</li>
        <li><b>Limited permission.</b> We ask Google only for your email address and permission to send. We never see your Google password, and we can&apos;t read your mail.</li>
        <li><b>Protected logins.</b> Login cookies are signed so they can&apos;t be forged, sent only over HTTPS, and hidden from scripts on the page.</li>
      </ul>
      <h2>When we send email</h2>
      <p>We send from your Gmail in two cases: you miss a promise you armed, or you ask for a test, which goes only to you. The person who gets the email sees your Gmail address and a line saying the email was sent automatically. They don&apos;t get anything else from us.</p>
      <h2>Google user data</h2>
      <p>We use your Google email address to show which account is linked and to address your test email. We use the Gmail token only to send the emails described above. We don&apos;t sell Google data, use it for ads, or share it with anyone except the two services below that run the app. We don&apos;t use it, or anything from Google Workspace APIs, to develop, improve or train AI or machine learning models. Our use of information received from Google APIs follows the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
      <h2>Who else handles it</h2>
      <p>The app runs on Vercel, which hosts it, and stores data in Supabase, which hosts the database. They handle data only to provide those services to us. We don&apos;t combine your data with anyone else&apos;s.</p>
      <h2>How long we keep it, and how to delete it</h2>
      <ul>
        <li>We keep your Gmail address and token until you unlink Gmail or delete your account.</li>
        <li>When you keep, cancel or skip a promise, the email is deleted right away.</li>
        <li>After an email sends, we keep a copy so you can see it. It&apos;s deleted when you leave that screen or make a new promise.</li>
        <li>When you unlink Gmail, we delete the token and ask Google to cancel it.</li>
        <li>When you delete your account or unlink Hevy, we delete everything right away. Backups may take a few more days to clear.</li>
      </ul>
      <p>You can do all of this from <Link href="/account">your account</Link>. To ask a question, <a href="https://github.com/SenorLlama/hevy-dead-mans-switch/issues">open an issue on GitHub</a>. Issues are public, so leave out anything private.</p>
    </main>
  );
}
