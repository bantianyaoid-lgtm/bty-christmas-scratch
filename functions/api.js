/**
 * Cloudflare Pages Function: same-origin proxy to Google Apps Script.
 * Configure the Pages environment variable GAS_WEB_APP_URL with the Apps Script /exec URL.
 */
export async function onRequest({ request, env }) {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Allow': 'POST' }
    });
  }

  const gasUrl = env.GAS_WEB_APP_URL;
  if (!gasUrl || !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(gasUrl)) {
    return new Response(JSON.stringify({ ok: false, error: 'Backend belum dikonfigurasi. Set GAS_WEB_APP_URL di Cloudflare Pages.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }

  try {
    const body = await request.text();
    if (body.length > 20000) {
      return new Response(JSON.stringify({ ok: false, error: 'Request terlalu besar.' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    // Apps Script ContentService may redirect to script.googleusercontent.com.
    // Cloudflare follows that redirect server-side, avoiding browser CORS issues.
    const upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body,
      redirect: 'follow'
    });
    const responseText = await upstream.text();
    return new Response(responseText, {
      status: upstream.ok ? 200 : 502,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ ok: false, error: 'Tidak dapat menghubungi Google Apps Script. Cek deployment dan URL backend.' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
}
