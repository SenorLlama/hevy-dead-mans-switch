import type { Email } from './db';

/** How each person is named mid-sentence. `many` picks the verb. */
export const PEOPLE = {
  Ex: { name: 'your ex', many: false },
  Mom: { name: 'Mom', many: false },
  Partner: { name: 'your partner', many: false },
  Boss: { name: 'your boss', many: false },
  'In-laws': { name: 'your in-laws', many: true },
  'Best friend': { name: 'your best friend', many: false },
  'Gym buddy': { name: 'your gym buddy', many: false },
} as const;
export type Who = keyof typeof PEOPLE;
export const FIRST: Who = 'Ex';
export const isWho = (w: unknown): w is Who => typeof w === 'string' && Object.hasOwn(PEOPLE, w);

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export function person(who: string) {
  const p = PEOPLE[isWho(who) ? who : FIRST];
  return { name: p.name, Name: cap(p.name), gets: p.many ? 'get' : 'gets', knows: p.many ? 'know' : 'knows', suspects: p.many ? 'suspect' : 'suspects' };
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const plural = (n: number) => `${n} ${n === 1 ? 'workout' : 'workouts'}`;

type Draft = [subject: string, body: string];
/** Each email stays true whether someone missed one workout or all of them. */
export function drafts(who: string, goal: number, name: string, week = true): Draft[] {
  const n = `${WORDS[goal]} ${goal === 1 ? 'workout' : 'workouts'}`;
  const times = goal === 1 ? 'once' : goal === 2 ? 'twice' : `${WORDS[goal]} times`;
  const tw = week ? ' this week' : '';
  const all: Record<Who, Draft[]> = {
    Ex: [
      ['Update on my revenge body', `Hi,\n\nI told everyone I would be in the best shape of my life by now. I promised ${n}${tw}. I did not do ${n}.\n\nThe revenge body is now a revenge nap. It is going very well.\n\nNo reply needed, ${name}`],
      ['You can keep the gym hoodie', `Hi,\n\nIf you still have my gym hoodie, keep it. One of us should wear it to a gym.\n\nI missed my workout goal${tw}. You always said I was all talk. My phone now agrees with you.\n\nNo reply needed, ${name}`],
    ],
    Mom: [
      ['You were right about the drums', `Hi Mom,\n\nI promised ${n}${tw}. I did not do ${n}.\n\nYou said I never finish anything. The drum kit, the sourdough, and now this. You may bring it up at dinner until further notice.\n\nYour least athletic child, ${name}`],
      ['Please stop telling people I lift', `Hi Mom,\n\nYou told the neighbors I am "very into fitness now". I need you to walk that back.\n\nI missed my workout goal${tw}. The couch and I are very happy together.\n\nLove, ${name}`],
    ],
    Partner: [
      ['You win the chore bet', `Hi love,\n\nI said ${n}. You laughed. You were right to laugh.\n\nI am on dishes for a week, and I will not sigh loudly while doing them.\n\nYours, slightly softer than promised, ${name}`],
      ['About my "gym clothes"', `Hi love,\n\nThe clothes in the wash were not sweaty. I wore them to the couch.\n\nI missed my workout goal and would like to confess before you check the app.\n\n${name}`],
    ],
    Boss: [
      ['Weekly fitness results: below target', `Hi,\n\nI am writing to share that I missed my personal workout target${tw}.\n\nRoot cause: the couch. Next steps: standing up. I will circle back with a deck.\n\nRegards, ${name}`],
      ['Out of office, out of shape', `Hi,\n\nYou may notice me taking the elevator to the second floor.\n\nI missed my workout goal${tw}. No action needed on your side.\n\nBest, ${name}`],
    ],
    'In-laws': [
      ['You had doubts. Fair.', `Hello both,\n\nI told your family I was getting in shape. ${week ? 'This week' : 'So far'} I did not get in shape.\n\nI remain good at grilling and opening jars, most jars.\n\nWarmly, ${name}`],
      ['Regarding the family hike', `Hello both,\n\nI said I would be ready for the big hike. I have fallen behind on my training.\n\nPlease plan a route with benches.\n\nWarmly, ${name}`],
    ],
    'Best friend': [
      ['Screenshot this, I dare you', `Hey,\n\nI swore I would work out ${times}${tw}. I did not, and my phone told on me.\n\nYou get one free joke at my expense. Use it at brunch.\n\n${name}`],
      ['I owe you a coffee', `Hey,\n\nI missed my workout goal. Yes, after that whole speech.\n\nCoffee is on me. I will be taking the bus there.\n\n${name}`],
    ],
    'Gym buddy': [
      ['I was not "at the other gym"', `Hey,\n\nThere is no other gym. There never was.\n\nI missed my workout goal, and I let you think I was training in secret. Leg day is yours to choose.\n\n${name}`],
      ['Requesting a spot, emotionally', `Hey,\n\nI missed my workout goal${tw}. My heaviest lift was a burrito.\n\nYou may add ten pounds to my next set without telling me.\n\n${name}`],
    ],
  };
  return all[isWho(who) ? who : FIRST];
}

export const isWeek = (deadline: string | null, now: number) => !deadline || Date.parse(deadline) - now < 8 * 864e5;

/** alex_lifts becomes Alex. People can change it on the email. */
export function firstName(username: string): string {
  const w = username.match(/\p{L}+/u)?.[0] ?? 'Me';
  return cap(w).slice(0, 30);
}

export const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/;

export function checkEmail(e: Partial<Email>): string | null {
  if (!EMAIL.test(e.to ?? '') || e.to!.length > 254) return 'Enter one full email address, like name@example.com.';
  if (!e.name?.trim()) return 'Enter the name to sign with.';
  if (!e.subject?.trim()) return 'Add a subject.';
  if (!e.body?.trim()) return 'Write something in the email.';
  if (e.name.length > 60 || e.subject.length > 200) return 'Shorten the name or subject.';
  if (e.body.length > 4000) return 'Shorten the email to 4,000 characters.';
  return null;
}

/** "Sunday at 9 pm", or with the date when it is a week or more away. */
export function when(iso: string, tz: string, now: number): string {
  const d = new Date(iso);
  const near = Math.abs(d.getTime() - now) < 6.5 * 864e5;
  const day = new Intl.DateTimeFormat('en-US', near ? { weekday: 'long', timeZone: tz } : { weekday: 'long', month: 'long', day: 'numeric', timeZone: tz }).format(d);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${day} at ${p.hour}${p.minute === '00' ? '' : ':' + p.minute}\u00a0${p.dayPeriod.toLowerCase()}`;
}
export const shortDay = (iso: string, tz: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: tz }).format(new Date(iso));

export function spare(ms: number): string {
  const m = Math.max(1, Math.floor(ms / 6e4)), h = Math.floor(m / 60), d = Math.floor(h / 24);
  const say = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return d ? say(d, 'day') : h ? say(h, 'hour') : say(m, 'minute');
}

/** 4d 4h until the last day, then a ticking 19:42:07. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), p = (n: number) => String(n).padStart(2, '0');
  return s >= 86400 ? `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h` : `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
