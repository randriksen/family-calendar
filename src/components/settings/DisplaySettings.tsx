'use client';

import { useEffect, useState } from 'react';
import type { Settings, LocaleData, Person, ViewType } from '@/types';
import { framePersonModes, type FramePersonMode } from '@/lib/frame';
import { availableLocales } from '@/lib/i18n';

interface DisplaySettingsProps {
  settings: Settings;
  t: LocaleData;
  onSaved: () => void;
}

const REFRESH_OPTIONS = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '60', label: '1 hour' },
  { value: '120', label: '2 hours' },
  { value: '360', label: '6 hours' },
];

const DATE_FORMAT_OPTIONS = [
  { value: 'dd/MM/yyyy', label: 'dd/MM/yyyy (31/12/2026)' },
  { value: 'dd.MM.yyyy', label: 'dd.MM.yyyy (31.12.2026)' },
  { value: 'MM/dd/yyyy', label: 'MM/dd/yyyy (12/31/2026)' },
  { value: 'yyyy-MM-dd', label: 'yyyy-MM-dd (2026-12-31)' },
  { value: 'd. MMMM yyyy', label: 'd. MMMM yyyy (31. December 2026)' },
];

const VIEW_OPTIONS: { value: ViewType; labelKey: keyof LocaleData['views'] }[] = [
  { value: 'month', labelKey: 'month' },
  { value: 'week', labelKey: 'week' },
  { value: 'rolling', labelKey: 'rolling' },
  { value: 'agenda', labelKey: 'agenda' },
];

const ROLLING_DAYS_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '31', label: '31 days' },
];

const TIMEZONE_OPTIONS = [
  { value: 'Europe/Oslo', label: 'Oslo (CET/CEST)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
  { value: 'Europe/Stockholm', label: 'Stockholm (CET/CEST)' },
  { value: 'Europe/Copenhagen', label: 'Copenhagen (CET/CEST)' },
  { value: 'Europe/Helsinki', label: 'Helsinki (EET/EEST)' },
  { value: 'Europe/Amsterdam', label: 'Amsterdam (CET/CEST)' },
  { value: 'Europe/Rome', label: 'Rome (CET/CEST)' },
  { value: 'Europe/Madrid', label: 'Madrid (CET/CEST)' },
  { value: 'Europe/Athens', label: 'Athens (EET/EEST)' },
  { value: 'Europe/Moscow', label: 'Moscow (MSK)' },
  { value: 'America/New_York', label: 'New York (EST/EDT)' },
  { value: 'America/Chicago', label: 'Chicago (CST/CDT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'Mumbai/Kolkata (IST)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { value: 'Pacific/Auckland', label: 'Auckland (NZST/NZDT)' },
  { value: 'UTC', label: 'UTC' },
];

export default function DisplaySettings({ settings, t, onSaved }: DisplaySettingsProps) {
  const [appName, setAppName] = useState(settings.app_name || 'Family Calendar');
  const [locale, setLocale] = useState(settings.locale || 'en');
  const [refreshInterval, setRefreshInterval] = useState(settings.refresh_interval_minutes || '60');
  const initialDefaultView = (settings.default_view as ViewType) === 'day' ? 'week' : (settings.default_view as ViewType);
  const [defaultView, setDefaultView] = useState<ViewType>(initialDefaultView || 'month');
  const [dateFormat, setDateFormat] = useState(settings.date_format || 'dd/MM/yyyy');
  const [timezone, setTimezone] = useState(settings.display_timezone || 'Europe/Oslo');
  const [rollingDays, setRollingDays] = useState(settings.rolling_days || '31');
  const [place, setPlace] = useState<{ name: string; lat: string; lon: string } | null>(
    settings.weather_lat && settings.weather_lon
      ? { name: settings.weather_place || '', lat: settings.weather_lat, lon: settings.weather_lon }
      : null,
  );
  // How each person appears on /frame.png; people not listed have a column.
  const [people, setPeople] = useState<Person[]>([]);
  const [frameModes, setFrameModes] = useState<Record<string, FramePersonMode>>(
    () => framePersonModes(settings as unknown as Record<string, string>),
  );
  useEffect(() => {
    fetch('/api/people').then(r => (r.ok ? r.json() : [])).then(list => setPeople(Array.isArray(list) ? list : [])).catch(() => {});
  }, []);
  // Home Assistant, for where people are. The saved token is never sent to
  // the browser, so the field starts empty and empty means "keep it".
  const [haUrl, setHaUrl] = useState(settings.ha_url || '');
  const [haToken, setHaToken] = useState('');
  const [haTokenSet, setHaTokenSet] = useState(!!settings.ha_token_set);
  const [haClear, setHaClear] = useState(false);
  const [haEntities, setHaEntities] = useState<{ id: string; name: string; state: string }[] | null>(null);
  const [haStatus, setHaStatus] = useState<'ok' | 'fail' | null>(null);
  const [personEntities, setPersonEntities] = useState<Record<string, string>>(() => {
    try {
      const raw = JSON.parse(settings.frame_locations || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch { return {}; }
  });
  useEffect(() => {
    if (!settings.ha_url || !settings.ha_token_set) return;
    fetch('/api/ha/entities')
      .then(async r => {
        const list = r.ok ? await r.json() : null;
        setHaEntities(Array.isArray(list) ? list : null);
        setHaStatus(Array.isArray(list) ? 'ok' : 'fail');
      })
      .catch(() => setHaStatus('fail'));
  }, [settings.ha_url, settings.ha_token_set]);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<{ name: string; lat: number; lon: number }[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const searchPlaces = async () => {
    const q = placeQuery.trim();
    if (q.length < 2 || searching) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/places?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(locale)}`);
      const rows = res.ok ? await res.json() : [];
      setPlaceResults(Array.isArray(rows) ? rows : []);
    } catch {
      setPlaceResults([]);
    } finally {
      setSearching(false);
    }
  };
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app_name: appName,
          locale,
          refresh_interval_minutes: refreshInterval,
          default_view: defaultView,
          date_format: dateFormat,
          display_timezone: timezone,
          rolling_days: rollingDays,
          weather_place: place?.name ?? '',
          weather_lat: place?.lat ?? '',
          weather_lon: place?.lon ?? '',
          frame_people: JSON.stringify(frameModes),
          frame_locations: JSON.stringify(Object.fromEntries(Object.entries(personEntities).filter(([, e]) => e.trim()))),
          ha_url: haUrl.trim(),
          ha_token: haToken.trim(),
          ...(haClear && !haToken.trim() ? { ha_token_clear: true } : {}),
        }),
      });
      if (res.ok) {
        setSaved(true);
        onSaved();
        // Full reload so server re-renders with new locale/app-name
        setTimeout(() => window.location.reload(), 800);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-md">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t.settings.display.title}</h2>

      {/* App Name */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.appName}
        </label>
        <input
          type="text"
          value={appName}
          onChange={e => setAppName(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Locale */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.locale}
        </label>
        <select
          value={locale}
          onChange={e => setLocale(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {availableLocales.map(l => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>

      {/* Refresh interval */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.refreshInterval}
        </label>
        <select
          value={refreshInterval}
          onChange={e => setRefreshInterval(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {REFRESH_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Default view */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.defaultView}
        </label>
        <select
          value={defaultView}
          onChange={e => setDefaultView(e.target.value as ViewType)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {VIEW_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{t.views[opt.labelKey]}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.dateFormat}
        </label>
        <select
          value={dateFormat}
          onChange={e => setDateFormat(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {DATE_FORMAT_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Timezone */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.timezone}
        </label>
        <select
          value={timezone}
          onChange={e => setTimezone(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {TIMEZONE_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Rolling window */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.rollingDays}
        </label>
        <select
          value={rollingDays}
          onChange={e => setRollingDays(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {ROLLING_DAYS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Weather location */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.weatherPlace}
        </label>
        <div className="flex items-center justify-between gap-3 text-sm text-gray-900 dark:text-gray-100 mb-2">
          <span className={place ? '' : 'text-gray-500 dark:text-gray-400'}>
            {place ? (place.name || `${place.lat}, ${place.lon}`) : t.settings.display.weatherNone}
          </span>
          {place && (
            <button type="button" onClick={() => setPlace(null)} className="shrink-0 text-red-600 dark:text-red-400 hover:underline">
              {t.settings.display.weatherRemove}
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={placeQuery}
            placeholder={t.settings.display.weatherSearchPlaceholder}
            onChange={e => setPlaceQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); searchPlaces(); } }}
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={searchPlaces}
            disabled={searching || placeQuery.trim().length < 2}
            className="shrink-0 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50"
          >
            {searching ? '...' : t.settings.display.weatherSearch}
          </button>
        </div>
        {placeResults && placeResults.length === 0 && (
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t.settings.display.weatherNoResults}</p>
        )}
        {placeResults && placeResults.length > 0 && (
          <ul className="mt-2 border border-gray-300 dark:border-gray-600 rounded-lg divide-y divide-gray-200 dark:divide-gray-700 overflow-hidden">
            {placeResults.map(r => (
              <li key={`${r.lat},${r.lon}`}>
                <button
                  type="button"
                  onClick={() => {
                    setPlace({ name: r.name, lat: r.lat.toFixed(4), lon: r.lon.toFixed(4) });
                    setPlaceResults(null);
                    setPlaceQuery('');
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{t.settings.display.weatherHint}</p>
      </div>

      {/* People on the Frame picture */}
      {people.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {t.settings.display.framePeople}
          </label>
          <ul className="border border-gray-300 dark:border-gray-600 rounded-lg divide-y divide-gray-200 dark:divide-gray-700">
            {people.map(p => (
              <li key={p.id} className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 px-3 py-2">
                <span className="flex items-center gap-2 min-w-0 mr-auto text-sm text-gray-900 dark:text-gray-100">
                  <span className="shrink-0 w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="truncate">{p.name}</span>
                </span>
                <select
                  aria-label={`${t.settings.display.framePeople}: ${p.name}`}
                  value={frameModes[p.id] ?? 'column'}
                  onChange={e => {
                    const mode = e.target.value as FramePersonMode;
                    setFrameModes(prev => {
                      const next = { ...prev };
                      if (mode === 'column') delete next[p.id]; else next[p.id] = mode;
                      return next;
                    });
                  }}
                  className="shrink-0 border border-gray-300 dark:border-gray-600 rounded-lg px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="column">{t.settings.display.frameModeColumn}</option>
                  <option value="icons">{t.settings.display.frameModeIcons}</option>
                  <option value="hidden">{t.settings.display.frameModeHidden}</option>
                </select>
                {(haEntities || personEntities[p.id]) && (
                  <select
                    aria-label={`${t.settings.display.haEntity}: ${p.name}`}
                    value={personEntities[p.id] || ''}
                    onChange={e => setPersonEntities(prev => ({ ...prev, [p.id]: e.target.value }))}
                    className="shrink min-w-0 max-w-[45%] border border-gray-300 dark:border-gray-600 rounded-lg px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">{t.settings.display.haEntityNone}</option>
                    {personEntities[p.id] && !(haEntities || []).some(e => e.id === personEntities[p.id]) && (
                      <option value={personEntities[p.id]}>{personEntities[p.id]}</option>
                    )}
                    {(haEntities || []).map(e => (
                      <option key={e.id} value={e.id}>{`${e.name} (${e.id})`}</option>
                    ))}
                  </select>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{t.settings.display.framePeopleHint}</p>
        </div>
      )}

      {/* Home Assistant */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {t.settings.display.haTitle}
          {haStatus === 'ok' && <span className="ml-2 text-xs font-normal text-green-600 dark:text-green-400">{t.settings.display.haOk}</span>}
        </label>
        <input
          type="url"
          value={haUrl}
          placeholder="http://homeassistant.local:8123"
          aria-label={`${t.settings.display.haTitle}: ${t.settings.display.haUrl}`}
          onChange={e => setHaUrl(e.target.value)}
          className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="password"
          value={haToken}
          autoComplete="off"
          placeholder={t.settings.display.haToken}
          aria-label={t.settings.display.haToken}
          onChange={e => { setHaToken(e.target.value); setHaClear(false); }}
          className="mt-2 w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {/* a saved token is dropped when the address changes, so say so only while it still applies */}
        {haTokenSet && !haClear && haUrl.trim().replace(/\/+$/, '') === (settings.ha_url || '').trim().replace(/\/+$/, '') && (
          <p className="mt-2 flex items-center justify-between gap-3 text-xs text-gray-500 dark:text-gray-400">
            <span>{t.settings.display.haTokenSaved}</span>
            <button type="button" onClick={() => { setHaClear(true); setHaTokenSet(false); }} className="shrink-0 text-red-600 dark:text-red-400 hover:underline">
              {t.settings.display.haTokenRemove}
            </button>
          </p>
        )}
        {haStatus === 'fail' && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{t.settings.display.haFail}</p>}
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{t.settings.display.haHint}</p>
      </div>

      {/* Save button */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={save}
          disabled={saving}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {saving ? '...' : t.settings.display.save}
        </button>
        {saved && (
          <span className="text-sm text-green-600 dark:text-green-400 font-medium">{t.settings.display.saved}</span>
        )}
      </div>
    </div>
  );
}
