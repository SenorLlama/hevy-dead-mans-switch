'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clock } from '@/lib/copy';

/** Ticks, names the browser tab, and refreshes the page when something changed. */
export function Timer({ deadline, locksAt, now, label, small }: { deadline: string; locksAt: string; now: number; label?: string; small?: boolean }) {
  const [t, setT] = useState(now), router = useRouter(), end = Date.parse(deadline), lock = Date.parse(locksAt);
  useEffect(() => {
    const skew = now - Date.now(); // trust the server's clock over the device's
    let prev = now, tag = '', live = true;
    const tick = () => {
      const x = Date.now() + skew;
      setT(x);
      document.title = `${clock(end - x)} left`;
      if ((prev < lock && x >= lock) || (prev < end && x >= end)) router.refresh();
      prev = x;
    };
    const poll = async () => {
      if (document.hidden) return;
      const r = await fetch('/api/state').then((x) => x.json()).catch(() => null);
      if (!live || !r) return;
      if (tag && tag !== r.tag) router.refresh();
      tag = r.tag;
    };
    tick(); poll();
    const a = setInterval(tick, 1000), b = setInterval(poll, end < now ? 5000 : 30_000);
    document.addEventListener('visibilitychange', poll);
    return () => { live = false; clearInterval(a); clearInterval(b); document.removeEventListener('visibilitychange', poll); };
  }, [end, lock, now, router]);
  if (small) return <span className="clocksmall">{clock(end - t)}</span>;
  return <><div className="clock" role="timer">{clock(end - t)}</div><h1 className="under">{label}</h1></>;
}
