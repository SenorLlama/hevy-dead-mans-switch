# Dead Man's Switch for Hevy

Promise some workouts by a deadline. If you fall short, an embarrassing email you approved sends itself from your own Gmail.

**Live app:** https://hevy-dead-mans-switch.vercel.app

![The countdown](docs/countdown.png)

## How it works

1. **Promise.** Log in with Hevy, then pick 1 to 7 workouts and a deadline.
2. **Who.** Pick your ex, Mom, your partner, your boss, your in-laws, your best friend or your gym buddy. The app writes a joke, and you can change any word.
3. **Gmail.** Link Gmail with permission to send, not read.
4. **Arm it.** The countdown starts.

Each workout you finish in Hevy turns off one light on the bomb. Do them all and the email is deleted. Miss, and it sends.

You can edit or cancel until 24 hours before the deadline. After that you have one sick pass a month.

## The Hevy API

| Used for | Call |
|---|---|
| Login | `hevy.com/oauth/authorize`, then `POST hevy.com/api/token` |
| Counting workouts | `GET /v1/workouts` with the `read-workout` scope |
| Live updates | The `workout.created` app webhook, checked with `Hevy-Signature` |

The app never writes to Hevy.

## When it sends, and when it doesn't

- At the deadline, the app recounts from Hevy itself. The webhook only keeps the countdown fresh.
- A workout counts if you start it after arming and finish and save it by the deadline.
- If Hevy is down, the app tries again for six hours, then gives up and sends nothing.
- Before sending, the promise moves from `armed` to `sending` in one database step, so overlapping timers can't send twice.
- If Gmail never confirms a send, the app doesn't try again.

## Run it

You need Node 22, a Supabase project, a [Hevy OAuth app](https://developers.hevy.com/apps) with the `read-workout` scope, and a Google OAuth client with the Gmail API turned on.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and fill it in.
3. Run both files in `supabase/migrations` on your database, in order.
4. Add these addresses, using your own domain:
   - Hevy redirect: `/api/hevy/callback`
   - Hevy webhook: `/api/hevy/webhook`
   - Google redirect: `/api/google/callback`
5. Tell the timer where the app lives:
   ```sql
   insert into app_config values ('sweep_url', 'https://YOUR-APP.vercel.app/api/sweep')
   on conflict (key) do update set value = excluded.value;
   ```
6. Run `npm run dev`.

## Tests

`npm test` runs the rules against real Postgres (PGlite) with stand-ins for Hevy and Google. `npm run build && npm run e2e` clicks through the whole app in a browser, and needs Playwright.

## Privacy

Tokens, email addresses and emails are encrypted with AES-256-GCM before they're stored. Deleting your account deletes everything. See `/privacy` in the app.

Independent project, not made or endorsed by Hevy. [MIT license](LICENSE).
