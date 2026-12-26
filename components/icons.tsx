const D = {
  back: 'M15 5 L8 12 L15 19',
  minus: 'M5 12 H19',
  plus: 'M5 12 H19 M12 5 V19',
  lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 a3.5 3.5 0 0 1 7 0 V11',
  med: 'M12 7 V17 M7 12 H17 M22 12 a10 10 0 1 1 -20 0 a10 10 0 1 1 20 0',
  mail: 'M3 6 H21 V18 H3 Z M4 7.5 L12 13 L20 7.5',
  pen: 'M4 20 L5 15.5 L16 4.5 L19.5 8 L8.5 19 Z M13.5 7 L17 10.5',
  dice: 'M4 7 H8 L16 17 H20 M4 17 H8 L10 14.5 M14 9.5 L16 7 H20 M18 4.5 L20.5 7 L18 9.5 M18 14.5 L20.5 17 L18 19.5',
  person: 'M16 8 a4 4 0 1 1 -8 0 a4 4 0 1 1 8 0 M4.5 20.5 a7.5 7.5 0 0 1 15 0',
  check: 'M5 12.5 L10 17.5 L19 7',
};
export function Icon({ n, s = 20, w = 1.8 }: { n: keyof typeof D; s?: number; w?: number }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><path d={D[n]} /></svg>;
}
