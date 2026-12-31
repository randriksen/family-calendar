import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/db';
import { haConfig, listHaEntities } from '@/lib/locations';

export const dynamic = 'force-dynamic';

// The person and device_tracker entities in Home Assistant, for tying people
// to them in settings. Also the way to find out whether the address and token work.
export async function GET() {
  const cfg = haConfig(getSettings());
  if (!cfg) return NextResponse.json({ error: 'not_configured' }, { status: 400 });
  try {
    return NextResponse.json(await listHaEntities(cfg));
  } catch (err) {
    console.warn('[api/ha/entities]', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}
