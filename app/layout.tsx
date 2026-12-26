import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import './globals.css';

export const metadata: Metadata = {
  title: "Dead Man's Switch",
  description: 'Promise some workouts. Miss the deadline, and an embarrassing email sends itself.',
};
export const viewport: Viewport = { themeColor: '#0B0B0D', colorScheme: 'dark' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={GeistSans.variable}><body>{children}</body></html>;
}
