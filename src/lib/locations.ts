// Where people are, for /frame.png, from Home Assistant: each person on the
// picture can be tied to a `person.*` (or `device_tracker.*`) entity, whose
// state is the zone it is in — "home", the name of another zone, or
// "not_home". Only the calendar talks to Home Assistant, with a long-lived
// access token that never leaves the server (the settings API masks it).

import { lookup } from 'dns/promises';
import { BlockList } from 'net';

export interface HaConfig { url: string; token: string; }

export type PersonLocation =
  | { kind: 'home' | 'away' }
  | { kind: 'zone'; name: string };

export interface HaEntity { id: string; name: string; }

const FRESH_MS = 60 * 1000;            // ask Home Assistant at most once a minute
const KEEP_MS = 12 * 60 * 60 * 1000;   // "last known": shown this long if it stops answering
const TIMEOUT_MS = 4000;

export const normalizeHaUrl = (url: string | undefined) => (url || '').trim().replace(/\/+$/, '');

// Just scheme, host, optional port and path: no user:password@, query or
// fragment for a URL parser and the HTTP client to read differently.
function isPlainHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password && !u.search && !u.hash;
  } catch { return false; }
}

// The address and the token always come from the same place: both from
// settings, or both from the environment. Mixing them would let whoever can
// change the address in settings have the environment's token sent to it.
// (The settings API likewise drops a saved token when the address changes.)
export function haConfig(settings: Record<string, string>): HaConfig | null {
  const fromSettings = !!normalizeHaUrl(settings.ha_url);
  const url = normalizeHaUrl(fromSettings ? settings.ha_url : process.env.HA_URL);
  const token = ((fromSettings ? settings.ha_token : process.env.HA_TOKEN) || '').trim();
  return isPlainHttpUrl(url) && token ? { url, token } : null;
}

// Link-local addresses (169.254.0.0/16, fe80::/10) are where cloud metadata
// services live and never where Home Assistant does.
const linkLocal = new BlockList();
linkLocal.addSubnet('169.254.0.0', 16, 'ipv4');
linkLocal.addSubnet('fe80::', 10, 'ipv6');

async function assertNotLinkLocal(url: string): Promise<void> {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  const addresses = await lookup(host, { all: true });
  for (const { address, family } of addresses) {
    // BlockList compares parsed addresses, so the many spellings of one
    // address (and IPv4 mapped into IPv6) are all caught.
    if (linkLocal.check(address, family === 6 ? 'ipv6' : 'ipv4')) throw new Error('link-local address refused');
  }
}

// The frame_locations setting: { personId: entityId }.
export function locationEntities(settings: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const raw = JSON.parse(settings.frame_locations || '{}');
    if (raw && typeof raw === 'object') {
      for (const [id, entity] of Object.entries(raw)) {
        if (typeof entity === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(entity.trim())) out[id] = entity.trim();
      }
    }
  } catch { /* unreadable setting: no locations */ }
  return out;
}

async function ha(cfg: HaConfig, path: string): Promise<unknown> {
  await assertNotLinkLocal(cfg.url);
  // Redirects are not followed: the token goes to the configured address only.
  const res = await fetch(`${cfg.url}${path}`, {
    headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
    redirect: 'manual',
  });
  if (!res.ok) throw new Error(`Home Assistant answered ${res.status}`);
  return res.json();
}

function toLocation(state: unknown): PersonLocation | null {
  if (typeof state !== 'string') return null;
  const s = state.trim();
  if (!s || s === 'unknown' || s === 'unavailable') return null;
  if (s === 'home') return { kind: 'home' };
  if (s === 'not_home') return { kind: 'away' };
  return { kind: 'zone', name: s };
}

const cache = new Map<string, { at: number; value: PersonLocation | null }>();

async function entityLocation(cfg: HaConfig, entity: string, now: number): Promise<PersonLocation | null> {
  const key = `${cfg.url}|${entity}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < FRESH_MS) return hit.value;
  try {
    const body = await ha(cfg, `/api/states/${encodeURIComponent(entity)}`) as { state?: unknown };
    const value = toLocation(body?.state);
    // An entity that has gone "unavailable" keeps its last known place too.
    if (value || !hit) cache.set(key, { at: now, value });
    return value ?? (hit && now - hit.at < KEEP_MS ? hit.value : null);
  } catch (err) {
    console.warn(`[locations] ${entity}: ${err instanceof Error ? err.message : err}`);
    return hit && now - hit.at < KEEP_MS ? hit.value : null;
  }
}

// Location per person id; people without an entity, or one nothing is known about, are left out.
export async function getLocations(settings: Record<string, string>, now = Date.now()): Promise<Record<string, PersonLocation>> {
  const cfg = haConfig(settings);
  const entities = locationEntities(settings);
  if (!cfg || Object.keys(entities).length === 0) return {};
  const out: Record<string, PersonLocation> = {};
  await Promise.all(Object.entries(entities).map(async ([personId, entity]) => {
    const loc = await entityLocation(cfg, entity, now);
    if (loc) out[personId] = loc;
  }));
  return out;
}

// For the settings page: the entities a person can be tied to.
export async function listHaEntities(cfg: HaConfig): Promise<HaEntity[]> {
  const states = await ha(cfg, '/api/states');
  if (!Array.isArray(states)) throw new Error('Unexpected answer from Home Assistant');
  return states
    .filter((s): s is { entity_id: string; state?: unknown; attributes?: { friendly_name?: unknown } } =>
      !!s && typeof s.entity_id === 'string' && /^(person|device_tracker)\./.test(s.entity_id))
    .map(s => ({
      id: s.entity_id,
      name: typeof s.attributes?.friendly_name === 'string' ? s.attributes.friendly_name : s.entity_id,
    }))
    .sort((a, b) => Number(b.id.startsWith('person.')) - Number(a.id.startsWith('person.')) || a.name.localeCompare(b.name));
}
