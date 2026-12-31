import type { CSSProperties } from 'react';
import {
  FRAME_BAR_W, FRAME_CELL_PAD, FRAME_DAY_BADGE_H, FRAME_DAY_WEATHER_H, FRAME_HEAD_H, FRAME_PAD, FRAME_ROW_PAD, FRAME_SUBCOL_GAP,
  type FrameCell, type FrameDay, type FrameModel,
} from '@/lib/frame';

// The picture behind /frame.png. It is drawn by next/og (Satori), not a
// browser: every element is a flexbox, there are no tables, grids or floats,
// and any element with more than one child must say display: flex.

const PAPER = '#f6f2e9';
const INK = '#26241f';
const MUTED = '#7b756a';
const RULE = '#d8d1c2';
const TODAY_BG = '#fffdf7';
const ACCENT = '#b4532a';
const PAST_INK = '#b3ada0';

// Three things are deliberately absent from this file, because each makes the
// rasteriser crawl at 4K: opacity, overflow: hidden and one-sided borders
// (borderLeft and friends took a render from under a second to ten). Every
// rule is a thin filled box, and finished events are greyed by blending their
// colours towards the background by hand.
function fade(hex: string, bg: string, amount = 0.65): string {
  const rgb = (h: string) => /^#[0-9a-f]{6}$/i.test(h) ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : null;
  const a = rgb(hex), b = rgb(bg);
  if (!a || !b) return hex;
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}

function Cell({ m, cell, weight, today }: { m: FrameModel; cell: FrameCell; weight: number; today: boolean }) {
  const line = `${Math.round(m.fontSize * m.lineHeight)}px`;
  return (
    <div style={{ display: 'flex', flexGrow: weight, flexShrink: 0, flexBasis: 0 }}>
     <div style={{ display: 'flex', width: 2, flexShrink: 0, backgroundColor: RULE }} />
     <div style={{
       display: 'flex', flexGrow: 1, flexShrink: 0, flexBasis: 0,
       padding: `${FRAME_ROW_PAD}px ${FRAME_CELL_PAD}px`, backgroundColor: today ? TODAY_BG : PAPER,
     }}>
      {cell.columns.map((items, c) => (
        <div key={c} style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 0, flexBasis: 0, marginLeft: c > 0 ? FRAME_SUBCOL_GAP : 0 }}>
          {items.map(it => (
            <div key={it.key} style={{ display: 'flex', marginBottom: m.itemGap, color: it.past ? PAST_INK : INK }}>
              <div style={{ display: 'flex', width: FRAME_BAR_W, borderRadius: FRAME_BAR_W / 2, backgroundColor: it.past ? fade(it.color, today ? TODAY_BG : PAPER) : it.color, marginRight: 14, flexShrink: 0 }} />
              {it.time && (
                <div style={{ display: 'flex', width: m.timeWidth, flexShrink: 0, fontSize: m.timeFontSize, fontWeight: 700, color: it.past ? PAST_INK : MUTED, lineHeight: line }}>
                  {it.time}
                </div>
              )}
              <div style={{ display: 'block', flexGrow: 1, flexShrink: 1, flexBasis: 0, lineClamp: 2, fontWeight: it.time ? 400 : 700, wordBreak: 'break-word', lineHeight: line } as CSSProperties}>
                {it.title}
              </div>
            </div>
          ))}
          {cell.hidden > 0 && c === cell.columns.length - 1 && (
            <div style={{ display: 'flex', fontSize: m.timeFontSize, fontWeight: 700, color: MUTED }}>{`+${cell.hidden}`}</div>
          )}
        </div>
      ))}
     </div>
    </div>
  );
}

const COLD = '#2f6fb0';

// Temperatures the way yr writes them: whole degrees, a real minus sign, and
// blue below zero.
function degrees(t: number): string {
  const r = Math.round(t);
  return `${r < 0 ? '\u2212' : ''}${Math.abs(r)}\u00b0`;
}
const tempColor = (t: number, warm: string) => (Math.round(t) < 0 ? COLD : warm);

type Icons = Record<string, string>;

function Pictogram({ icons, symbol, size }: { icons: Icons; symbol: string | null; size: number }) {
  const src = symbol ? icons[symbol] : undefined;
  if (!src) return <div style={{ display: 'flex', width: size, height: size, flexShrink: 0 }} />;
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={src} width={size} height={size} style={{ flexShrink: 0 }} />;
}

// A day's forecast: pictogram, then the high and the low.
function DayWeather({ d, icons, size, compact }: { d: FrameDay; icons: Icons; size: number; compact?: boolean }) {
  if (!d.weather) return null;
  const font = Math.round(size * 0.68);
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
      <Pictogram icons={icons} symbol={d.weather.symbol} size={size} />
      <div style={{ display: 'flex', marginLeft: 12, fontSize: font, fontWeight: 700, lineHeight: 1.1, color: tempColor(d.weather.max, INK) }}>{degrees(d.weather.max)}</div>
      {!compact && (
        <div style={{ display: 'flex', marginLeft: 14, fontSize: font, lineHeight: 1.1, color: tempColor(d.weather.min, MUTED) }}>{degrees(d.weather.min)}</div>
      )}
    </div>
  );
}

// What a "house" calendar has on a day (post, waste collection, …) as
// pictograms. An event nothing was drawn for is a dot and its title.
function Badges({ d, icons, size }: { d: FrameDay; icons: Icons; size: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexShrink: 1, minWidth: 0 }}>
      {d.badges.map(b => {
        const src = b.icon ? icons[`frame:${b.icon}`] : undefined;
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        if (src) return <img key={b.key} src={src} width={size} height={size} style={{ flexShrink: 0, marginRight: Math.round(size * 0.14) }} />;
        return (
          <div key={b.key} style={{ display: 'flex', alignItems: 'center', flexShrink: 1, minWidth: 0, marginRight: 14 }}>
            <div style={{ display: 'flex', width: 18, height: 18, borderRadius: 9, backgroundColor: b.color, marginRight: 10, flexShrink: 0 }} />
            <div style={{ display: 'block', lineClamp: 1, fontSize: Math.round(size * 0.56), fontWeight: 700, lineHeight: 1.2, color: MUTED } as CSSProperties}>{b.title}</div>
          </div>
        );
      })}
    </div>
  );
}

const dayColor = (d: FrameDay) => (d.isToday || d.isWeekend || d.holiday ? ACCENT : INK);

export default function FrameImage({ m, icons = {} }: { m: FrameModel; icons?: Icons }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: FRAME_PAD,
      backgroundColor: PAPER, color: INK, fontFamily: 'Noto Sans', fontSize: m.fontSize, lineHeight: m.lineHeight,
    }}>
      <div style={{ display: 'flex', height: FRAME_HEAD_H, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', fontSize: 124, fontWeight: 700, lineHeight: 1.1 }}>{m.title}</div>
        <div style={{ display: 'flex', alignItems: 'flex-start' }}>
          {m.weather && (
            <div style={{ display: 'flex', alignItems: 'center', height: 150, marginRight: 70 }}>
              {m.weather.now && (
                <div style={{ display: 'flex', alignItems: 'center', marginRight: 40 }}>
                  <Pictogram icons={icons} symbol={m.weather.now.symbol} size={150} />
                  <div style={{ display: 'flex', marginLeft: 24, fontSize: 112, fontWeight: 700, lineHeight: 1, color: tempColor(m.weather.now.temp, INK) }}>{degrees(m.weather.now.temp)}</div>
                </div>
              )}
              {m.weather.slots.map(s => (
                <div key={`${s.day}${s.hour}`} style={{ display: 'flex', alignItems: 'center' }}>
                  {s.newDay && <div style={{ display: 'flex', width: 3, height: 130, margin: '0 16px', backgroundColor: RULE }} />}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: s.newDay ? 150 : 124 }}>
                    <div style={{ display: 'flex', fontSize: 32, fontWeight: 700, color: s.newDay ? ACCENT : MUTED, lineHeight: 1.1 }}>{s.newDay ? `${s.newDay} ${s.hour}` : s.hour}</div>
                    <Pictogram icons={icons} symbol={s.symbol} size={72} />
                    <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, lineHeight: 1.1, color: tempColor(s.temp, INK) }}>{degrees(s.temp)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', fontSize: 60, color: MUTED, lineHeight: 1.1, marginTop: 44 }}>{m.subtitle}</div>
        </div>
      </div>

      {/* column headings: people in the vertical layout, days in the horizontal one */}
      <div style={{ display: 'flex', height: m.colHeadHeight }}>
        <div style={{ display: 'flex', width: m.labelWidth, flexShrink: 0 }} />
        {m.cols.map((c, i) => c.person ? (
          <div key={c.person.id} style={{
            display: 'flex', alignItems: 'flex-end', flexGrow: m.colWeights[i], flexShrink: 0, flexBasis: 0,
            padding: `0 ${FRAME_CELL_PAD}px 14px ${FRAME_CELL_PAD + 2}px`,
          }}>
            <div style={{ display: 'flex', width: 28, height: 28, borderRadius: 14, backgroundColor: c.person.color, marginRight: 20, marginBottom: 24, flexShrink: 0 }} />
            <div style={{ display: 'block', flexShrink: 0, maxWidth: '70%', lineClamp: 1, fontSize: 64, fontWeight: 700, lineHeight: 1.15 } as CSSProperties}>{c.person.name}</div>
            {m.places[c.person.id] && (
              <div style={{ display: 'block', flexGrow: 1, flexShrink: 1, flexBasis: 0, marginLeft: 26, marginBottom: 7, lineClamp: 1, fontSize: 40, color: MUTED, lineHeight: 1.15 } as CSSProperties}>{m.places[c.person.id]}</div>
            )}
          </div>
        ) : (
          <div key={c.day.key} style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', flexGrow: m.colWeights[i], flexShrink: 0, flexBasis: 0,
            padding: `0 ${FRAME_CELL_PAD}px 14px ${FRAME_CELL_PAD + 2}px`,
            backgroundColor: c.day.isToday ? TODAY_BG : PAPER,
          }}>
            {c.day.holiday && (
              <div style={{ display: 'block', lineClamp: 1, fontSize: 34, color: ACCENT, lineHeight: 1.2 } as CSSProperties}>{c.day.holiday}</div>
            )}
            <div style={{ display: 'flex', fontSize: 64, fontWeight: 700, lineHeight: 1.15, color: dayColor(c.day) }}>{c.day.label}</div>
            {m.dayWeather !== 'none' && (
              <div style={{ display: 'flex', height: FRAME_DAY_WEATHER_H, alignItems: 'center' }}>
                <DayWeather d={c.day} icons={icons} size={m.cols.length > 9 ? 44 : 54} />
              </div>
            )}
            {m.cols.some(o => o.day && o.day.badges.length > 0) && (
              <div style={{ display: 'flex', height: FRAME_DAY_BADGE_H, alignItems: 'center' }}>
                <Badges d={c.day} icons={icons} size={m.cols.length > 9 ? 46 : 56} />
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', height: 4, flexShrink: 0, backgroundColor: INK }} />

      <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
        {m.empty && (
          <div style={{ display: 'flex', flexGrow: 1, alignItems: 'center', justifyContent: 'center', fontSize: 96, color: MUTED }}>{m.emptyText}</div>
        )}
        {!m.empty && m.rows.map(r => {
          const d = r.head.day;
          return (
          <div key={d ? d.key : r.head.person.id} style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 0, flexBasis: `${r.height}px` }}>
           <div style={{ display: 'flex', flexGrow: 1, flexShrink: 0, flexBasis: 0, backgroundColor: d?.isToday ? TODAY_BG : PAPER }}>
            {d ? (
              <div style={{ display: 'flex', flexDirection: 'column', width: m.labelWidth, flexShrink: 0, padding: `${FRAME_ROW_PAD - 6}px 16px ${FRAME_ROW_PAD}px ${d.isToday ? 20 : 0}px` }}>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexGrow: 1, fontSize: m.labelFontSize, fontWeight: 700, lineHeight: 1.15, color: dayColor(d) }}>{d.label}</div>
                  {m.dayWeather === 'beside' && <DayWeather d={d} icons={icons} size={44} compact />}
                  {m.badgesBeside && d.badges.length > 0 && (
                    <div style={{ display: 'flex', marginLeft: 14 }}><Badges d={d} icons={icons} size={44} /></div>
                  )}
                </div>
                {m.dayWeather === 'below' && d.weather && (
                  <div style={{ display: 'flex', height: FRAME_DAY_WEATHER_H, alignItems: 'center' }}>
                    <DayWeather d={d} icons={icons} size={54} />
                  </div>
                )}
                {!m.badgesBeside && d.badges.length > 0 && (
                  <div style={{ display: 'flex', height: FRAME_DAY_BADGE_H, alignItems: 'center' }}>
                    <Badges d={d} icons={icons} size={56} />
                  </div>
                )}
                {d.holiday && (
                  <div style={{ display: 'block', lineClamp: 1, fontSize: 34, color: ACCENT, lineHeight: 1.2 } as CSSProperties}>{d.holiday}</div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', width: m.labelWidth, flexShrink: 0, alignItems: 'flex-start', padding: `${FRAME_ROW_PAD}px 16px ${FRAME_ROW_PAD}px 0` }}>
                <div style={{ display: 'flex', width: 28, height: 28, borderRadius: 14, backgroundColor: r.head.person.color, marginRight: 20, marginTop: Math.round(m.labelFontSize * 0.44), flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
                  <div style={{ display: 'block', lineClamp: 1, fontSize: m.labelFontSize, fontWeight: 700, lineHeight: 1.3 } as CSSProperties}>{r.head.person.name}</div>
                  {m.places[r.head.person.id] && (
                    <div style={{ display: 'block', lineClamp: 1, fontSize: 38, color: MUTED, lineHeight: 1.2 } as CSSProperties}>{m.places[r.head.person.id]}</div>
                  )}
                </div>
              </div>
            )}
            {r.cells.map((cell, i) => (
              <Cell key={i} m={m} cell={cell} weight={m.colWeights[i]} today={r.today[i]} />
            ))}
           </div>
           <div style={{ display: 'flex', height: 2, flexShrink: 0, backgroundColor: RULE }} />
          </div>
          );
        })}
      </div>
    </div>
  );
}
