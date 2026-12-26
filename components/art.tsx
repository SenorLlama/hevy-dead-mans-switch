import type { ReactNode } from 'react';

const CX = 50, CY = 66.6, R = 36;
const at = (deg: number) => { const r = (deg * Math.PI) / 180; return `${(CX + R * Math.sin(r)).toFixed(2)} ${(CY - R * Math.cos(r)).toFixed(2)}`; };

/** One light per workout. Lights go dark as workouts are logged. */
function Ring({ total, done }: { total: number; done: number }) {
  const from = 26, gap = 7, w = (334 - from - gap * (total - 1)) / total;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 110" className="fill ring">
      {Array.from({ length: total }, (_, i) => {
        const s = from + i * (w + gap);
        return <path key={i} d={`M${at(s)} A${R} ${R} 0 ${w > 180 ? 1 : 0} 1 ${at(s + w)}`} className={i < done ? 'off' : ''} />;
      })}
    </svg>
  );
}

const Spark = ({ x, y, s, h }: { x: number; y: number; s: number; h: number }) =>
  <div className="spark" aria-hidden="true" style={{ left: `${x - s / 2}%`, top: `${y - s / 2 / h}%`, width: `${s}%` }} />;

export function Bomb({ ring, big, small, className = '' }: { ring?: { total: number; done: number }; big?: ReactNode; small?: string; className?: string }) {
  return (
    <div className={`bomb ${className}`}>
      {ring && <Ring {...ring} />}
      <img src="/bomb.webp" alt="" className="fill" />
      <Spark x={72.5} y={14.2} s={46} h={1.1} />
      {big !== undefined && <div className="face"><div className="num" aria-live="polite">{big}</div><div>{small}</div></div>}
    </div>
  );
}
export const Envelope = () => <div className="envelope"><img src="/envelope.webp" alt="" className="fill" /><Spark x={66.9} y={14.9} s={38} h={0.909} /></div>;
export const Plug = () => <img src="/plug.webp" alt="" className="plug" />;
export const CutBomb = () => <img src="/cut.webp" alt="" className="cut" />;
