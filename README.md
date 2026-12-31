# Family Calendar

<p align="center">
  <img src="public/icons/icon-192.png" alt="Family Calendar logo" width="128" height="128" />
</p>

A self-hosted family wall calendar that aggregates multiple iCal feeds into a single shared view. Each family member gets a color-coded column, events are rendered with smart vertical alignment across columns, and multi-day events appear as continuous ribbons.

## Repository Notes

- This repository is safe to publish: runtime data is excluded via `.gitignore` (`data/`, `.env*`, build output).
- API documentation is maintained in `docs/API.md`.
- Optional deployment helpers are documented in `contrib/README.md`.
- Contribution guide: `CONTRIBUTING.md`.
- Security policy: `SECURITY.md`.
- Release summary: `RELEASE_NOTES.md`.
- Maintainer checklist: `docs/MAINTAINER_CHECKLIST.md`.

## Features

- **Multiple views** — Month, Week, Rolling (configurable day range), and Agenda
- **Compact / aligned toggle** — switch between a compact stacked layout and a slot-aligned layout where same-day events appear at the same vertical position across all person columns; available in Month, Week, and Rolling views
- **Per-person color coding** — each family member has a unique color applied to their events and column background
- **Multi-day event ribbons** — spans render as continuous colored strips across days
- **iCal support** — subscribe to URLs (Google Calendar, iCloud, etc.) or upload `.ics` files
- **Event overrides** — restrict specific events to only show under certain people
- **Auto-refresh** — configurable background sync interval (default 60 minutes)
- **Dark mode** — system-aware dark/light theme
- **PWA** — installable on mobile and desktop
- **Localization** — English and Norwegian, including Norwegian public holidays (2025–2027)
- **Timezone support** — configurable display timezone (default: Europe/Oslo)

## Screenshots

### Demo
![Family Calendar demo](docs/screenshots/family-calendar-demo.gif)
Quick tour of the Family Calendar UI, including view switching and event layout behavior.

### Rolling view — compact layout (toggle off)
![Rolling view compact](docs/screenshots/rolling-compact.png)

### Rolling view — aligned layout (toggle on)
![Rolling view aligned](docs/screenshots/rolling-aligned.png)

### Rolling view — dark mode
![Rolling view dark](docs/screenshots/rolling-compact-dark.png)

### Week view
![Week view](docs/screenshots/week-compact.png)

### Month view
![Month view](docs/screenshots/month-compact.png)

### Agenda view
![Agenda view](docs/screenshots/agenda.png)

### Mobile
![Mobile](docs/screenshots/mobile-rolling.png)

## Quick Start

### With Docker Compose (recommended)

```bash
git clone https://github.com/randriksen/family-calendar.git
cd family-calendar
docker-compose up -d
```

Then open **http://localhost:3000** in your browser.

The `./data` directory is created automatically on first run and contains the SQLite database and uploaded files. Nothing is stored inside the container.

### First-time setup

1. Go to **http://localhost:3000/settings**
2. Under **People** — add each family member and assign them a color
3. Under **Calendars** — add iCal sources (URL or `.ics` file upload) and assign them to people
4. Return to the main page to see the calendar

## Docker

### Production

```bash
docker-compose up -d
```

| Resource | Value |
|---|---|
| Port | `3000` |
| Data volume | `./data:/data` |
| Database | `./data/calendar.db` |
| Uploads | `./data/uploads/` |

### Development (live reload)

```bash
docker-compose -f docker-compose.dev.yml up
```

Source code is mounted into the container and the Next.js dev server reloads on changes.

### Building manually

```bash
docker build -t family-calendar .
docker run -d \
  --name family-calendar \
  -p 3000:3000 \
  -v /path/to/data:/data \
  family-calendar
```

## Proxmox LXC

Docker has compatibility issues with some Proxmox VE kernels (AppArmor/runc). Running inside an LXC container with Node.js directly avoids this entirely.

### 1. Create the LXC container

In the Proxmox web UI, create a new LXC container using the **Debian 12** template. Recommended specs: 1 CPU, 512 MB RAM, 4 GB disk. Enable **nesting** if you want to run Docker inside the LXC later, but it's not required here.

Start the container and open a shell.

### 2. Install Node.js 20

```bash
apt-get update && apt-get install -y curl git build-essential python3
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
```

### 3. Install the app

```bash
useradd -r -m -d /opt/family-calendar -s /bin/bash family-calendar
git clone https://github.com/randriksen/family-calendar.git /opt/family-calendar
cd /opt/family-calendar
npm install
npm run build
mkdir -p /opt/family-calendar/data/uploads
chown -R family-calendar:family-calendar /opt/family-calendar/data
```

### 4. Install the systemd service

```bash
cp /opt/family-calendar/contrib/family-calendar.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now family-calendar
```

The app will be available at **http://\<LXC-IP\>:3000** and will start automatically on boot.

### Updating

```bash
cd /opt/family-calendar
git pull
npm install
npm run build
systemctl restart family-calendar
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_PATH` | `/data/calendar.db` | SQLite database file path |
| `UPLOADS_PATH` | `/data/uploads` | Directory for photos and uploaded `.ics` files |
| `NODE_ENV` | `production` | Node environment |
| `PORT` | `3000` | HTTP port |
| `HOSTNAME` | `0.0.0.0` | Bind address |

## Settings

All settings are configurable from the **Settings → Display** tab:

| Setting | Default | Description |
|---|---|---|
| `locale` | `en` | UI language (`en` or `no`) |
| `app_name` | `Family Calendar` | Name shown in the browser title |
| `default_view` | `rolling` | Starting view: `month`, `week`, `rolling`, or `agenda` |
| `refresh_interval_minutes` | `60` | How often to sync iCal sources |
| `rolling_days` | `31` | Number of days shown in Rolling view |
| `display_timezone` | `Europe/Oslo` | Timezone for rendering events |
| `date_format` | `dd/MM/yyyy` | Date format string |

## Lite Mode

`/lite` is a deliberately plain version of the calendar for old or weak devices — an Android 4.4 tablet on the wall, for example. It shows one month, week, day, seven-day schedule (timeplan) or single-day plan at a time and sends **no client-side JavaScript at all**: every page is static HTML, navigation is ordinary links, and the page reloads itself with `<meta http-equiv="refresh">` to pick up new events. The stylesheet avoids CSS Grid, custom properties and `position: sticky`, so it renders on a stock KitKat WebView as well as on modern browsers.

```
http://<host>:3000/lite
http://<host>:3000/lite?view=week&date=2026-10-29
http://<host>:3000/lite?view=day&person=<person-id>&refresh=120
```

| Parameter | Values | Default |
|---|---|---|
| `view` | `month`, `week`, `day`, `schedule` (7-day timeplan), `dayplan` (one day as a timeplan) | the app's default view |
| `date` | `YYYY-MM-DD` | today in the display timezone |
| `person` | a person id | all people |
| `refresh` | seconds between reloads (30–3600), `0` to disable | `300` |

Month cells show up to four events and link to the day view for the rest, which keeps the DOM small on slow hardware.

### Running it on a Philips signage tablet

On a Philips/TPV Android signage display (tested on a 10BDL3051T, Android 4.4, 1 GB RAM) use the built-in **Browser** source rather than Firefox or Chrome. It launches Chromium's bare content shell, which showed `/lite` at ~45–60 MB total versus ~100 MB for an idle Firefox, and it is the only option the display can start by itself after a power cut:

1. Browser source → **Settings** → put `http://<host>:3000/lite` in URL slot 1 → OK.
2. Admin menu → Settings → Signage Display → Source settings → **Boot on source** → Input: Browser, Playlist: 1.

## Frame Picture

`/frame.png` is the coming week as a single 3840×2160 picture: laid out like a paper family calendar with one row per day running down the picture, today at the top, and one column per person. It exists for TVs that show pictures rather than web pages, chiefly Samsung The Frame in Art Mode.

```
http://<server>:3000/frame.png            # today and the next 6 days
http://<server>:3000/frame.png?days=3     # 1 to 14 days; fewer days means larger type
http://<server>:3000/frame.png?layout=horizontal   # one row per person, one column per day
```

Everything still to come is shown: the type size adapts, using the largest size at which it all fits, and busy cells are set in two columns when that allows larger type. Today's events that are over stay in place but greyed out, so the day shows what has been and what is left. Only if even the smallest type overflows is a cell cut short with a `+N`. `layout=vertical` is the default; `layout=horizontal` turns the grid round, with people down the side and days across, today's column widest. People with nothing in view are left out. The picture is drawn in-process in about a second, with fonts shipped in `public/fonts`, and characters those fonts lack (emoji, CJK) are removed rather than fetched from a font CDN, so no calendar text leaves the server.

### People and pictograms

Under **Settings → Display → People on the Frame picture** each person is given a column of their own (the default), shown as pictograms under the date, or hidden. Pictograms are meant for a "house" calendar of post deliveries and waste collection: an event is drawn as a letter or as a bin in the colour of what is collected, chosen from words in its title (`levering`/`post`, `mat`, `rest`, `papp`/`papir`, `glass`/`metall`, `plast`). An event with no matching pictogram is a coloured dot and its title. The pictograms live in `public/frame` and are drawn by `scripts/frame-icons.py`.

### Where people are

With Home Assistant, the picture can show where each person was last seen next to their name: "Home", "Away", or the name of the zone they are in. Under **Settings → Display → Home Assistant** enter its address (e.g. `http://homeassistant.local:8123`) and a long-lived access token (Home Assistant → your profile → Security), save, and then pick a `person` or `device_tracker` entity for each person in the list above it. `HA_URL` and `HA_TOKEN` in the environment work too.

The calendar asks Home Assistant for those entities' states at most once a minute. If Home Assistant stops answering, the last known place is shown for up to twelve hours. The token stays on the server: the settings API only says whether one is saved. It is tied to the address it was saved with, so changing the address means entering the token again, and it is never sent along a redirect or to a link-local address. The calendar itself has no login, so anyone on your network who can open its settings can point it at a Home Assistant of their own with a token of their own, but not get yours.

### Weather

Pick a place under **Settings → Display → Weather location** and the picture gains a forecast from MET Norway (the data behind yr.no): the current pictogram and temperature in the heading, followed by the next 24 hours in three-hour steps (the rest of today running on into tomorrow), and each day's pictogram, high and low under its label. With no place chosen the picture is drawn without weather.

Only the coordinates are sent to `api.met.no`, and the place search sends what you type to OpenStreetMap's Nominatim. Forecasts are cached for as long as MET allows; if MET cannot be reached the last forecast is used for up to six hours. Both services ask for an identifying `User-Agent`; set `WEATHER_USER_AGENT` to override the default `wall-calendar/1.0`. The pictograms in `public/weather` are yr's own, MIT licensed.

### Showing it on Samsung The Frame

The TV has no way to display a live page as art, so something on the network must upload the picture on a timer. With Home Assistant and the [TheFab21/ha-samsungtv-smart](https://github.com/TheFab21/ha-samsungtv-smart) integration:

1. Create a text helper named `frame_calendar_content_id` (Settings → Devices & services → Helpers → Text).
2. Add to `configuration.yaml` and restart Home Assistant:

   ```yaml
   shell_command:
     fetch_family_calendar: >-
       curl -fsS -m 30 -o /config/www/family-calendar.png
       "http://<server>:3000/frame.png"
   ```

3. Add this automation, replacing `media_player.samsung_frame` with your TV's entity:

   ```yaml
   alias: Family calendar on The Frame
   mode: single
   triggers:
     - trigger: time_pattern
       minutes: "/10"
   conditions:
     # Only while art is on screen. Uploading to a TV that is off would wake it.
     - condition: state
       entity_id: media_player.samsung_frame
       attribute: art_mode_status
       state: "on"
   actions:
     - action: shell_command.fetch_family_calendar
       response_variable: fetched
     - condition: template
       value_template: "{{ fetched.returncode == 0 }}"
     - action: samsungtv_smart.art_upload
       target:
         entity_id: media_player.samsung_frame
       data:
         file_path: /config/www/family-calendar.png
         file_type: png
         matte_id: none
         show: true
       response_variable: uploaded
     - condition: template
       value_template: "{{ uploaded.values() | selectattr('content_id', 'defined') | list | count > 0 }}"
     - variables:
         new_id: "{{ (uploaded.values() | selectattr('content_id', 'defined') | first).content_id }}"
         old_id: "{{ states('input_text.frame_calendar_content_id') }}"
     - if: "{{ old_id.startswith('MY') and old_id != new_id }}"
       then:
         - action: samsungtv_smart.art_delete
           target:
             entity_id: media_player.samsung_frame
           data:
             content_id: "{{ old_id }}"
     - action: input_text.set_value
       target:
         entity_id: input_text.frame_calendar_content_id
       data:
         value: "{{ new_id }}"
   ```

Each run uploads a fresh picture, shows it, and deletes the previous one so the TV's storage does not fill up. The picture is exactly the panel's 16:9 4K size, which is what lets the TV show it without a matte.

## Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router, standalone output) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 3 |
| Database | SQLite via `better-sqlite3` |
| Calendar parsing | `node-ical` |
| Date utilities | `date-fns` |
| Runtime | Node.js 20 (Alpine Linux) |

## Architecture

```
src/
├── app/
│   ├── page.tsx              # Main calendar page
│   ├── settings/page.tsx     # Admin settings UI
│   └── api/
│       ├── people/           # People CRUD + photo upload
│       ├── sources/          # Calendar source CRUD + refresh + overrides
│       ├── events/           # Event queries + force refresh
│       ├── settings/         # App settings
│       └── upload/           # iCal file upload
├── components/
│   ├── calendar/
│   │   ├── CalendarView.tsx  # Top-level view switcher
│   │   ├── MonthView.tsx
│   │   ├── WeekView.tsx
│   │   ├── RollingView.tsx
│   │   ├── AgendaView.tsx
│   │   ├── DayCell.tsx       # Per-day cell with ribbons and event badges
│   │   └── calendarUtils.ts  # Layout algorithms (lanes, slot alignment)
│   └── settings/
│       ├── PeopleSettings.tsx
│       ├── CalendarSettings.tsx
│       └── DisplaySettings.tsx
└── lib/
    ├── db.ts                 # SQLite schema, migrations, all CRUD
    ├── ical.ts               # iCal fetch, parse, normalize
    ├── scheduler.ts          # Background auto-refresh
    ├── colorUtils.ts         # Color helpers (hexWithAlpha)
    └── i18n.ts               # Localization
instrumentation.ts            # Next.js startup hook — initializes DB & scheduler
```

## Database Schema

The SQLite database is created and migrated automatically on startup. No manual setup is required.

| Table | Description |
|---|---|
| `people` | Family members (name, color, display order, photo) |
| `calendar_sources` | iCal feed definitions (URL or file path, assigned people) |
| `source_people` | Many-to-many junction between sources and people |
| `events` | Parsed calendar events (title, dates, all-day flag, etc.) |
| `event_person_overrides` | Restricts specific events to selected people |
| `settings` | Key-value application configuration |

## API Reference

Full API docs are available in `docs/API.md`.

### Quick Endpoint Index

| Method | Endpoint |
|---|---|
| `GET` | `/api/people` |
| `POST` | `/api/people` |
| `GET` | `/api/people/:id` |
| `PUT` | `/api/people/:id` |
| `DELETE` | `/api/people/:id` |
| `POST` | `/api/people/:id/photo` |
| `GET` | `/api/sources` |
| `POST` | `/api/sources` |
| `GET` | `/api/sources/:id` |
| `PUT` | `/api/sources/:id` |
| `DELETE` | `/api/sources/:id` |
| `POST` | `/api/sources/:id/refresh` |
| `GET` | `/api/sources/:id/events` |
| `GET` | `/api/sources/:id/overrides` |
| `PUT` | `/api/sources/:id/overrides` |
| `POST` | `/api/sources/:id/check-event` |
| `GET` | `/api/events` |
| `POST` | `/api/events/refresh` |
| `GET` | `/api/settings` |
| `PUT` | `/api/settings` |
| `POST` | `/api/upload` |

## Public Release Checklist

- Confirm no private data exists under `data/` before publishing (this folder is ignored, but check local copies).
- If exposing publicly, protect the app with reverse-proxy auth (the API currently has no auth layer).
- Review branding fields in `unraid-template.xml` and Docker labels if you fork/rename.

## Data Persistence

All persistent data lives under the mapped `/data` volume:

```
data/
├── calendar.db       # SQLite database
└── uploads/
    ├── *.ics         # Uploaded calendar files
    └── *.jpg / *.png # Person photos
```

Back up the `data/` directory to preserve all calendar data, photos, and settings.

## Localization

Set the locale in **Settings → Display**. Currently supported:

- `en` — English
- `no` — Norwegian (includes Norwegian public holidays for 2025–2027)

## License

MIT
