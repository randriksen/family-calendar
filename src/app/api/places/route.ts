import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// GET /api/places?q=<name> — place search for the weather location setting.
// Asks OpenStreetMap's Nominatim, which wants an identifying User-Agent and no
// more than a request a second, so the settings page searches on a button
// press rather than as you type.
export async function GET(request: NextRequest) {
  const q = (new URL(request.url).searchParams.get('q') || '').trim();
  if (q.length < 2 || q.length > 80) return NextResponse.json([]);
  const lang = (new URL(request.url).searchParams.get('lang') || 'en').replace(/[^a-z-]/gi, '').slice(0, 5) || 'en';
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${lang}&q=${encodeURIComponent(q)}`,
      { headers: { 'User-Agent': process.env.WEATHER_USER_AGENT || 'wall-calendar/1.0' }, signal: AbortSignal.timeout(8000), cache: 'no-store' },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as Array<{ display_name?: string; lat?: string; lon?: string }>;
    return NextResponse.json(
      rows
        .map(r => ({ name: String(r.display_name || ''), lat: Number(r.lat), lon: Number(r.lon) }))
        .filter(r => r.name && Number.isFinite(r.lat) && Number.isFinite(r.lon)),
    );
  } catch (err) {
    console.error('[api/places] search failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Place search failed' }, { status: 502 });
  }
}
