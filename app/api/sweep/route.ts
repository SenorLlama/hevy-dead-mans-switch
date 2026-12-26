import { rpc } from '@/lib/db';
import { sweep } from '@/lib/sweep';

export const maxDuration = 60;

/** Called every minute by the database. See supabase/migrations/0002_timer.sql. */
export async function POST(req: Request) {
  const secret = req.headers.get('x-sweep-secret');
  if (!secret || !(await rpc('sweep_ok', { p_secret: secret }))) return new Response('No', { status: 401 });
  return Response.json(await sweep());
}
