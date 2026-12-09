/**
 * DELETE /api/account — deletes the signed-in user's account and (by cascade)
 * their synced cards. Needs the user's own access token; the service-role key
 * stays on the server (Vercel env SUPABASE_SERVICE_ROLE_KEY, never VITE_*).
 */
declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'DELETE') return new Response(null, { status: 405, headers: { Allow: 'DELETE' } });

  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return new Response('accounts not configured', { status: 501 });

  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer\s+\S+$/i.test(auth)) return new Response(null, { status: 401 });

  // Who is this? Supabase checks the token; we never trust a user id from the client.
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: auth } });
  if (!who.ok) return new Response(null, { status: 401 });
  const user = (await who.json()) as { id?: string };
  if (!user.id || !/^[0-9a-f-]{36}$/i.test(user.id)) return new Response(null, { status: 401 });

  const del = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'DELETE',
    headers: { apikey: service, Authorization: `Bearer ${service}` },
  });
  if (!del.ok) return new Response(null, { status: 502 });
  return new Response(null, { status: 204 });
}
