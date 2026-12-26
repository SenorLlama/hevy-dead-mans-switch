import { expect, test } from 'vitest';
import { checkEmail, clock, drafts, firstName, PEOPLE, person, spare, when } from '@/lib/copy';

const good = { to: 'mom@example.com', name: 'Alex', subject: 'Hi', body: 'Hello' };

test('every draft is a valid email for every goal, with no em dashes', () => {
  for (const who of Object.keys(PEOPLE)) for (let goal = 1; goal <= 7; goal++) for (const week of [true, false]) {
    const all = drafts(who, goal, 'Alex', week);
    expect(all).toHaveLength(2);
    for (const [subject, body] of all) {
      expect(checkEmail({ ...good, subject, body })).toBeNull();
      expect(body).toContain('Alex');
      expect(subject + body).not.toMatch(/\u2014|undefined/);
      if (!week) expect(body).not.toContain('this week');
    }
  }
});
test('drafts use the promised number', () => {
  expect(drafts('Ex', 3, 'Alex')[0][1]).toContain('I promised three workouts this week. I did not do three workouts.');
  expect(drafts('Mom', 1, 'Alex')[0][1]).toContain('I promised one workout this week');
  expect(drafts('Best friend', 2, 'Alex')[0][1]).toContain('work out twice this week');
});
test('one valid recipient only', () => {
  for (const to of ['', 'mom', 'a@b', 'a@b.com, c@d.com', 'a@b.com c@d.com', 'Mom <a@b.com>', 'a@b.com\r\nBcc: c@d.com']) expect(checkEmail({ ...good, to })).not.toBeNull();
  expect(checkEmail(good)).toBeNull();
});
test('verbs match the person', () => {
  expect(`${person('In-laws').Name} ${person('In-laws').gets}`).toBe('Your in-laws get');
  expect(`${person('Ex').Name} ${person('Ex').knows}`).toBe('Your ex knows');
  expect(`${person('Boss').name} ${person('Boss').gets}`).toBe('your boss gets');
});
test('times read naturally in the person\'s zone', () => {
  const now = Date.parse('2026-12-26T15:00:00Z');
  expect(when('2026-12-28T02:00:00Z', 'America/New_York', now)).toBe('Sunday at 9\u00a0pm');
  expect(when('2026-12-28T02:30:00Z', 'America/New_York', now)).toBe('Sunday at 9:30\u00a0pm');
  expect(when('2027-01-11T02:00:00Z', 'America/New_York', now)).toBe('Sunday, January 10 at 9\u00a0pm');
  expect([clock(4 * 864e5 + 4 * 36e5), clock(70927e3), clock(-5)]).toEqual(['4d 4h', '19:42:07', '00:00:00']);
  expect([spare(3 * 36e5), spare(36e5), spare(5000)]).toEqual(['3 hours', '1 hour', '1 minute']);
  expect([firstName('alex_lifts'), firstName('123'), firstName('\u00e9lodie9')]).toEqual(['Alex', 'Me', '\u00c9lodie']);
});
