import { readFile } from 'fs/promises';
import path from 'path';
import { FRAME_BADGE_ICONS, type FrameModel } from '@/lib/frame';

// The pictograms shown under a date (public/frame, drawn by
// scripts/frame-icons.py), inlined as data URIs like the weather symbols so
// the renderer never fetches anything. Keyed "frame:<name>".
const cache = new Map<string, Promise<string | null>>();
function load(name: string): Promise<string | null> {
  let icon = cache.get(name);
  if (!icon) {
    icon = readFile(path.join(process.cwd(), 'public', 'frame', `${name}.png`))
      .then(buf => `data:image/png;base64,${buf.toString('base64')}`)
      .catch(() => null);
    cache.set(name, icon);
  }
  return icon;
}

export async function frameBadgeIcons(m: FrameModel): Promise<Record<string, string>> {
  const days = [...m.cols, ...m.rows.map(r => r.head)].flatMap(h => (h.day ? [h.day] : []));
  const wanted = new Set(days.flatMap(d => d.badges.map(b => b.icon)).filter((i): i is string => !!i && FRAME_BADGE_ICONS.includes(i)));
  const out: Record<string, string> = {};
  await Promise.all(Array.from(wanted).map(async name => { const uri = await load(name); if (uri) out[`frame:${name}`] = uri; }));
  return out;
}
