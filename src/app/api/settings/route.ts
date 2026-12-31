import { NextRequest, NextResponse } from 'next/server';
import { getSettings, updateSettings } from '@/lib/db';
import { normalizeHaUrl } from '@/lib/locations';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // The Home Assistant token is a secret: the browser only learns whether one is saved.
    const { ha_token, ...settings } = getSettings();
    return NextResponse.json({ ...settings, ha_token_set: ha_token ? '1' : '' });
  } catch (err) {
    console.error('[api/settings] GET error:', err);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();

    if (typeof body !== 'object' || body === null) {
      return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
    }

    const updates: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      if (key === 'ha_token_set' || key === 'ha_token_clear') continue;
      // An empty token means "unchanged" (the form never has the saved one); ha_token_clear removes it.
      if (key === 'ha_token' && !String(value).trim()) continue;
      updates[key] = String(value);
    }
    if (body.ha_token_clear) updates.ha_token = '';
    // The saved token belongs to the address it was saved for. Without this,
    // changing only the address would send that token to the new address.
    if ('ha_url' in updates && !updates.ha_token
        && normalizeHaUrl(updates.ha_url) !== normalizeHaUrl(getSettings().ha_url)) {
      updates.ha_token = '';
    }

    updateSettings(updates);

    // Restart scheduler if refresh interval changed
    if ('refresh_interval_minutes' in updates) {
      const { restartScheduler } = await import('@/lib/scheduler');
      restartScheduler();
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[api/settings] PUT error:', err);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
