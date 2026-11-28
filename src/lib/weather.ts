import { readFile } from 'fs/promises';
import path from 'path';
import { formatTzTime, toTzDateStr } from '@/lib/tz';

// Weather for /frame.png, from MET Norway's Locationforecast (the data behind
// yr.no). Only the coordinates leave the house, rounded to four decimals as
// MET asks. Responses are cached until MET says they expire; if MET is
// unreachable the last good answer is used for a few hours, and after that
// the picture is simply drawn without weather.

const USER_AGENT = process.env.WEATHER_USER_AGENT || 'wall-calendar/1.0';
const STALE_MS = 6 * 60 * 60 * 1000;
const SLOT_HOURS = 3;        // spacing of the forecast strip
const MAX_SLOTS = 8;         // a full day ahead, so the strip runs on into tomorrow

export interface WeatherPlace { name: string; lat: number; lon: number; }
export interface WeatherNow { symbol: string; temp: number; }
export interface WeatherSlot { day: string; hour: string; symbol: string; temp: number; }
export interface WeatherDay { symbol: string | null; min: number; max: number; }
export interface Weather {
  now: WeatherNow | null;
  slots: WeatherSlot[];                 // the next 24 hours: the rest of today, then tomorrow
  days: Record<string, WeatherDay>;     // by YYYY-MM-DD in the display timezone, today included
}

interface Period { summary?: { symbol_code?: string }; details?: { air_temperature_min?: number; air_temperature_max?: number } }
interface Entry {
  time: string;
  data: { instant: { details: { air_temperature?: number } }; next_1_hours?: Period; next_6_hours?: Period; next_12_hours?: Period };
}

export function weatherPlace(settings: Record<string, string>): WeatherPlace | null {
  if (!settings.weather_lat || !settings.weather_lon) return null;
  const lat = Number(settings.weather_lat), lon = Number(settings.weather_lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { name: settings.weather_place || '', lat, lon };
}

const cache = new Map<string, { fetched: number; expires: number; lastModified: string | null; series: Entry[] }>();

async function forecast(place: WeatherPlace): Promise<Entry[] | null> {
  const key = `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`;
  const hit = cache.get(key);
  const nowMs = Date.now();
  if (hit && nowMs < hit.expires) return hit.series;
  try {
    const [lat, lon] = key.split(',');
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat}&lon=${lon}`, {
      headers: { 'User-Agent': USER_AGENT, ...(hit?.lastModified ? { 'If-Modified-Since': hit.lastModified } : {}) },
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    // Never ask again sooner than MET allows, and not more than every ten minutes.
    const expires = Math.max(new Date(res.headers.get('expires') || 0).getTime() || 0, nowMs + 10 * 60 * 1000);
    if (res.status === 304 && hit) {
      cache.set(key, { ...hit, fetched: nowMs, expires });
      return hit.series;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const series = ((await res.json())?.properties?.timeseries || []) as Entry[];
    cache.set(key, { fetched: nowMs, expires, lastModified: res.headers.get('last-modified'), series });
    return series;
  } catch (err) {
    console.error('[weather] forecast failed:', err instanceof Error ? err.message : err);
    if (hit) hit.expires = nowMs + 5 * 60 * 1000;   // back off before trying again
    return hit && nowMs - hit.fetched < STALE_MS ? hit.series : null;
  }
}

const symbolOf = (e: Entry) =>
  e.data.next_1_hours?.summary?.symbol_code || e.data.next_6_hours?.summary?.symbol_code || e.data.next_12_hours?.summary?.symbol_code || null;

export function summarise(series: Entry[], now: Date, tz: string): Weather {
  // Hourly entries are stamped at the start of their hour, so the one in force
  // now started up to an hour ago.
  const from = now.getTime() - 60 * 60 * 1000;
  const upcoming = series
    .filter(e => new Date(e.time).getTime() > from && typeof e.data.instant.details.air_temperature === 'number')
    .map(e => {
      const at = new Date(e.time);
      return { e, at, day: toTzDateStr(at, tz), hour: formatTzTime(e.time, tz).slice(0, 2), temp: e.data.instant.details.air_temperature as number };
    });
  const first = upcoming[0];
  const firstSymbol = first ? symbolOf(first.e) : null;
  const nowW = first && firstSymbol ? { symbol: firstSymbol, temp: first.temp } : null;

  const slots: WeatherSlot[] = [];
  if (first) {
    for (const u of upcoming.slice(1)) {
      if (slots.length >= MAX_SLOTS) break;
      const hoursOn = Math.round((u.at.getTime() - first.at.getTime()) / 3600000);
      const symbol = symbolOf(u.e);
      if (hoursOn % SLOT_HOURS === 0 && symbol) slots.push({ day: u.day, hour: u.hour, symbol, temp: u.temp });
    }
  }

  const days: Record<string, WeatherDay> = {};
  const noonGap: Record<string, number> = {};
  for (const u of upcoming) {
    const d = (days[u.day] ??= { symbol: null, min: u.temp, max: u.temp });
    // The six-hour blocks carry their own extremes, which matters further out
    // where there is only one entry every six hours.
    const six = u.e.data.next_6_hours?.details;
    const sameDayBlock = toTzDateStr(new Date(u.at.getTime() + 5 * 3600000), tz) === u.day;
    d.min = Math.min(d.min, u.temp, sameDayBlock && typeof six?.air_temperature_min === 'number' ? six.air_temperature_min : u.temp);
    d.max = Math.max(d.max, u.temp, sameDayBlock && typeof six?.air_temperature_max === 'number' ? six.air_temperature_max : u.temp);
    // One pictogram for the day: the afternoon's, or the nearest there is.
    const symbol = u.e.data.next_6_hours?.summary?.symbol_code || u.e.data.next_12_hours?.summary?.symbol_code || u.e.data.next_1_hours?.summary?.symbol_code;
    const gap = Math.abs(Number(u.hour) - 12);
    if (symbol && (d.symbol === null || gap < noonGap[u.day])) { d.symbol = symbol; noonGap[u.day] = gap; }
  }
  return { now: nowW, slots, days };
}

export async function getWeather(place: WeatherPlace | null, now: Date, tz: string): Promise<Weather | null> {
  if (!place) return null;
  const series = await forecast(place);
  return series && series.length ? summarise(series, now, tz) : null;
}

// The pictograms are yr's own (public/weather, MIT), inlined as data URIs so
// the renderer never fetches anything.
const icons = new Map<string, Promise<string | null>>();
export function weatherIcon(symbol: string): Promise<string | null> {
  if (!/^[a-z_]+$/.test(symbol)) return Promise.resolve(null);
  let icon = icons.get(symbol);
  if (!icon) {
    icon = readFile(path.join(process.cwd(), 'public', 'weather', `${symbol}.png`))
      .then(buf => `data:image/png;base64,${buf.toString('base64')}`)
      .catch(() => null);
    icons.set(symbol, icon);
  }
  return icon;
}

export async function weatherIcons(weather: Weather | null): Promise<Record<string, string>> {
  if (!weather) return {};
  const symbols = new Set<string>();
  if (weather.now) symbols.add(weather.now.symbol);
  weather.slots.forEach(s => symbols.add(s.symbol));
  Object.values(weather.days).forEach(d => d.symbol && symbols.add(d.symbol));
  const out: Record<string, string> = {};
  await Promise.all(Array.from(symbols).map(async s => { const uri = await weatherIcon(s); if (uri) out[s] = uri; }));
  return out;
}
