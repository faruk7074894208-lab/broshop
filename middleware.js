export const config = { matcher: '/api/:path*' };
export default async function middleware(req) {
  const h = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Guest-Id, X-Payment-Signature',
    'Access-Control-Max-Age': '86400',
  };
  if (req.method === 'OPTIONS') {
    return new Response('OK', { status: 204, headers: h });
  }
  const res = await fetch(req);
  const out = new Response(res.body, { status: res.status, headers: res.headers });
  for (const [k, v] of Object.entries(h)) out.headers.set(k, v);
  return out;
}
