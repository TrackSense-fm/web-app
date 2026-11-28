import { useEffect, useRef, useState, type RefObject } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { onValue, ref } from 'firebase/database'
import { Area, AreaChart, Bar, BarChart, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../../components/ui/chart'
import { database } from '../../firebase'
import { useDashboard } from './shared'
import { ensureMusicKit, artworkUrl } from '../../lib/musickit'
import type { Song } from '@/components/musicItems/SongRow'

const TABS: { id: string; label: string }[] = [
  { id: 'stats', label: 'Insights' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'credits', label: 'Credits' },
]

function contrastRatio(hex: string): number {
  const h = hex.replace('#', '')
  const toLinear = (c: number) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  const r = toLinear(parseInt(h.slice(0, 2), 16) / 255)
  const g = toLinear(parseInt(h.slice(2, 4), 16) / 255)
  const b = toLinear(parseInt(h.slice(4, 6), 16) / 255)
  const l1 = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const l2 = 0.0169 // luminance of #151420
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function pickAccentColor(bgColor: string | null, textColor1: string | null): string | null {
  if (bgColor && contrastRatio(bgColor) >= 3) return bgColor
  return textColor1
}

function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function formatDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function StatsTab({ songId, uid, accent, durationMs, genreNames }: { songId: string; uid: string; accent: string | null; durationMs?: number; genreNames?: string[] }) {
  const color = accent ?? '#9B97B8'
  const [cumulative, setCumulative] = useState<{ date: string; plays: number }[]>([])

  useEffect(() => {
    const songKey = songId.replace(/\./g, '_')
    return onValue(ref(database, `users/${uid}/songs/${songKey}/history`), snap => {
      const val = snap.val()
      if (val && typeof val === 'object') {
        const sorted = Object.entries(val as Record<string, any>)
          .map(([date, v]) => ({ date, plays: typeof v === 'number' ? v : (v?.plays ?? 0) }))
          .sort((a, b) => a.date.localeCompare(b.date))
        setCumulative(sorted)
      } else {
        setCumulative([])
      }
    })
  }, [uid, songId])

  const dailyDeltas = cumulative.slice(1).map((e, i) => ({ date: e.date, plays: Math.max(0, e.plays - cumulative[i].plays) }))
  const bestDayEntry = dailyDeltas.length ? dailyDeltas.reduce((a, b) => b.plays > a.plays ? b : a) : null
  const bestDay = bestDayEntry?.plays ?? 0
  const totalPlays = cumulative.length ? cumulative[cumulative.length - 1].plays : null

  const chartConfig = { plays: { label: 'Plays', color } } satisfies ChartConfig

  return (
    <div className="px-5 pt-4 pb-6 flex flex-col gap-3">
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3">
        {totalPlays != null && (
          <div className="rounded-xl px-5 pt-4 pb-4 flex flex-col gap-1 border border-[#2E2C45]">
            <span className="text-2xl font-bold tracking-tight" style={{ color }}>{totalPlays.toLocaleString()}</span>
            <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">total plays</span>
          </div>
        )}
        {totalPlays != null && (durationMs ?? 0) > 0 && (
          <div className="rounded-xl px-5 pt-4 pb-4 flex flex-col gap-1 border border-[#2E2C45]">
            <span className="text-2xl font-bold tracking-tight" style={{ color }}>{Math.round(totalPlays * durationMs! / 60000).toLocaleString()}</span>
            <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">minutes listened (estimated)</span>
          </div>
        )}
        {bestDayEntry && bestDay > 0 && (
          <div className="col-span-2 rounded-xl px-5 pt-4 pb-4 flex items-center justify-between border border-[#2E2C45]">
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-bold tracking-tight" style={{ color }}>{bestDay.toLocaleString()}</span>
              <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">daily best</span>
            </div>
            <div className="flex flex-col gap-1 items-end">
              <span className="text-base font-bold tracking-tight" style={{ color }}>{formatDate(bestDayEntry.date)}</span>
              <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">best day</span>
            </div>
          </div>
        )}
      </div>
      {(genreNames?.length ?? 0) > 0 && (
        <div className="rounded-xl px-5 pt-4 pb-4 flex flex-col gap-1 border border-[#2E2C45]">
          <span className="text-2xl font-bold tracking-tight" style={{ color }}>{(genreNames ?? []).join(', ')}</span>
          <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">genre</span>
        </div>
      )}

      {/* Charts */}
      {cumulative.length > 0 && (
        <div className="flex gap-3">
          <div className="rounded-xl border border-[#2E2C45] p-4 flex flex-col gap-3 flex-1 min-w-0">
            <div>
              <p className="text-base font-bold tracking-tight text-[#E8E4FF]">Play History</p>
              <p className="text-xs font-semibold tracking-tight text-[#534F6E]">Cumulative plays over time</p>
            </div>
            <ChartContainer config={chartConfig} className="h-56 w-full" style={{ fontFamily: "'Montserrat', system-ui, sans-serif" }}>
              <AreaChart data={cumulative} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="playsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <ChartTooltip content={<ChartTooltipContent hideIndicator labelFormatter={(val) => formatDate(val as string)} />} />
                <Area type="monotone" dataKey="plays" stroke={color} strokeWidth={2.5} fill="url(#playsGrad)" dot={false} activeDot={{ r: 4, fill: color, strokeWidth: 0 }} />
              </AreaChart>
            </ChartContainer>
          </div>
          {dailyDeltas.length > 0 && (
            <div className="rounded-xl border border-[#2E2C45] p-4 flex flex-col gap-3 flex-1 min-w-0">
              <div>
                <p className="text-base font-bold tracking-tight text-[#E8E4FF]">Daily Plays</p>
                <p className="text-xs font-semibold tracking-tight text-[#534F6E]">Plays per day</p>
              </div>
              <ChartContainer config={chartConfig} className="h-56 w-full" style={{ fontFamily: "'Montserrat', system-ui, sans-serif" }}>
                <BarChart data={dailyDeltas} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <XAxis dataKey="date" hide />
                  <YAxis hide />
                  <ChartTooltip content={<ChartTooltipContent hideIndicator labelFormatter={(val) => formatDate(val as string)} />} />
                  <Bar dataKey="plays" fill={color} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function LyricsTab({ song, accent }: { song: Song; accent: string | null }) {
  const [lyrics, setLyrics] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const getParams = new URLSearchParams({
      artist_name: song.artistName,
      track_name: song.title,
      album_name: song.albumName,
      duration: String(Math.round(song.durationMs / 1000)),
    })
    const searchParams = new URLSearchParams({
      artist_name: song.artistName,
      track_name: song.title,
    })

    const fetchGet = fetch(`https://lrclib.net/api/get?${getParams}`, { signal })
      .then(r => r.ok ? r.json() : null)
      .catch(() => null)

    const fetchSearch = fetch(`https://lrclib.net/api/search?${searchParams}`, { signal })
      .then(r => r.ok ? r.json() : [])
      .then((results: any[]) => results.find(r => r.plainLyrics || r.instrumental) ?? null)
      .catch(() => null)

    Promise.all([fetchGet, fetchSearch]).then(([exact, fuzzy]) => {
      if (signal.aborted) return
      const data = (exact?.plainLyrics || exact?.instrumental) ? exact : fuzzy
      if (!data) { setError('No lyrics found.') }
      else if (data.instrumental) { setError('This track is instrumental.') }
      else { setLyrics(data.plainLyrics) }
      setLoading(false)
    })

    return () => controller.abort()
  }, [song.title, song.artistName, song.albumName, song.durationMs])

  if (loading) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-4 h-4 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )

  if (error) return (
    <div className="flex-1 flex items-start px-5 py-6">
      <p className="text-sm tracking-tight text-[#3E3B56]">{error}</p>
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4">
      <p className="text-lg font-bold leading-8 tracking-tight whitespace-pre-line" style={{ color: accent ?? '#C8C4E0' }}>{lyrics}</p>
    </div>
  )
}

function PlaceholderTab({ label }: { label: string }) {
  return (
    <div className="flex-1 flex items-start px-5 py-6">
      <p className="text-sm tracking-tight text-[#3E3B56]">{label} coming soon.</p>
    </div>
  )
}

export function CustomPicker({pickerRef, tabs, activeTab, setActiveTab}: {pickerRef: any, tabs: { id: string; label: string }[], activeTab: any, setActiveTab: any}) {
  return (
    <div 
      ref={pickerRef} 
      className="sticky top-14 z-20 flex px-4 pt-1 pb-2.5 gap-1 border-b border-white/[0.06]"
      style={{
        background: '#151420',
        // backdropFilter: 'blur(18px)',
      }}>
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={[
            'px-3 py-1.5 rounded-full text-[13px] font-semibold tracking-tight transition-all duration-150 cursor-pointer',
            activeTab === tab.id
              ? 'bg-white/[0.08] text-[#E8E4FF] font-bold'
              : 'text-[#534F6E] hover:text-[#9B97B8] font-medium',
          ].join(' ')}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function StickyHeader({
  headerRef, largeArtwork, accent, title, artistName, navigate, onPlay
}: {
  headerRef: RefObject<HTMLDivElement | null>
  largeArtwork: string | null
  accent: string | null
  title: string
  artistName: string
  navigate: (delta: number) => void
  onPlay?: () => void
}) {
  return (
    <div
      ref={headerRef}
      className="sticky top-0 left-0 right-0 z-30 h-14 pt-3 pb-2 px-3 flex items-center gap-2 opacity-0 pointer-events-none"
      style={{
        background: '#151420',
        // backdropFilter: 'blur(18px)',
      }}
    >
      <button
        onClick={() => navigate(-1)}
        className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full cursor-pointer pointer-events-auto"
        style={{ background: '#211F35' }}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8L10 13" stroke="#9B97B8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {largeArtwork ? (
        <img
          src={largeArtwork}
          alt=""
          className="w-8 h-8 rounded object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-8 h-8 rounded bg-[#16152A] flex-shrink-0" />
      )}

      <div className="min-w-0 flex-1">
        <p
          className="text-sm font-bold tracking-tight truncate"
          style={{ color: accent ?? '#E8E4FF' }}
        >
          {title}
        </p>

        <p
          className="text-xs tracking-tight truncate"
          style={{ color: accent ? `${accent}AA` : '#9B97B8' }}
        >
          {artistName}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={onPlay}
          disabled={!onPlay}
          className={`flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-full pointer-events-auto transition-opacity ${onPlay ? 'cursor-pointer hover:opacity-80 active:opacity-60' : 'opacity-40 cursor-not-allowed'}`}
          style={{ background: accent ?? '#2E2C45' }}
        >
          <svg width="16" height="16" viewBox="0 0 10 11" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: accent ? '#151420' : '#E8E4FF' }}>
            <path
              d="M1 1.5L9 5.5L1 9.5V1.5Z"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          disabled
          className="flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-full cursor-not-allowed opacity-40"
          style={{ background: '#211F35' }}
        >
          <svg width="24" height="24" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="3" cy="8" r="1.6" fill="#9B97B8" />
            <circle cx="8" cy="8" r="1.6" fill="#9B97B8" />
            <circle cx="13" cy="8" r="1.6" fill="#9B97B8" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export function addScrollBehaviour(headerRef: any, el: HTMLElement | null) {
  while (el) {
    const { overflowY } = getComputedStyle(el)
    if (overflowY === 'auto' || overflowY === 'scroll') break
    el = el.parentElement
  }
  if (!el) return
  const onScroll = () => {
    const s = el!.scrollTop

    if (headerRef.current) {
      headerRef.current.style.opacity = String(
        Math.min(1, Math.max(0, (s - 80) / 40))
      )
    }
  }

  el.addEventListener('scroll', onScroll, { passive: true })
  return () => el!.removeEventListener('scroll', onScroll)
}

export function SongDetailView() {
  const { id: rawId } = useParams<{ id: string }>()
  const id = rawId ? `i.${rawId}` : undefined
  const { state } = useLocation()
  const navigate = useNavigate()
  const { uid, playQueue } = useDashboard()

  const [song, setSong] = useState<Song | null>(state?.song ?? null)
  const [loading, setLoading] = useState(!state?.song)
  const [activeTab, setActiveTab] = useState<string>('stats')
  
  const headerRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let el: HTMLElement | null = containerRef.current?.parentElement ?? null
    return addScrollBehaviour(headerRef, el)
  }, [])

  useEffect(() => {
    if (song?.title) document.title = `${song.title} — TrackSense.fm`
  }, [song?.title])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    ensureMusicKit().then(music =>
      music.api.music(`/v1/me/library/songs/${id}`)
    ).then(res => {
      if (cancelled) return
      const r = (res.data as any)?.data?.[0]
      if (!r) { setLoading(false); return }
      setSong(prev => ({
        id: r.id,
        title: r.attributes?.name ?? prev?.title ?? '',
        artistName: r.attributes?.artistName ?? prev?.artistName ?? '',
        albumName: r.attributes?.albumName ?? '',
        artwork: artworkUrl(r.attributes?.artwork?.url, 400),
        durationMs: r.attributes?.durationInMillis ?? 0,
        bgColor: r.attributes?.artwork?.bgColor ? `#${r.attributes.artwork.bgColor}` : null,
        textColor1: r.attributes?.artwork?.textColor1 ? `#${r.attributes.artwork.textColor1}` : null,
        genreNames: r.attributes?.genreNames ?? [],
      }))
      setLoading(false)
    }).catch(() => setLoading(false))
    return () => { cancelled = true }
  }, [id])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
      </div>
    )
  }

  if (!song) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-[#3E3B56]">Song not found.</p>
        <button onClick={() => navigate(-1)} className="text-sm text-[#9B97B8] hover:text-[#E8E4FF] transition-colors cursor-pointer">
          Go back
        </button>
      </div>
    )
  }

  const largeArtwork = song.artwork?.replace(/\d+x\d+/, '400x400') ?? null
  const accent = pickAccentColor(song.bgColor, song.textColor1)

  return (
    <div ref={containerRef} className="flex-1 flex flex-col">
      {/* Sticky header */}
      <StickyHeader
        headerRef={headerRef}
        largeArtwork={largeArtwork}
        accent={accent}
        title={song.title}
        artistName={song.artistName}
        navigate={navigate}
        onPlay={id ? () => playQueue({ songs: [id] }) : undefined}
      />
      {/* Hero */}
      <div className="z-10 px-5 pt-0 mt-[-32px] pb-6" style={{ background: '#151420' }}>
        <button onClick={() => navigate(-1)} className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-full cursor-pointer mb-3" style={{ background: '#211F35' }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M10 3L5 8L10 13" stroke="#9B97B8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="flex items-start gap-5">
          {largeArtwork ? (
            <img
              src={largeArtwork}
              alt=""
              className="rounded-md object-cover flex-shrink-0"
              style={{ width: 180, height: 180 }}
            />
          ) : (
            <div
              className="rounded-md bg-[#16152A] flex-shrink-0"
              style={{ width: 180, height: 180 }}
            />
          )}
          <div className="flex flex-col min-w-0 flex-1 self-stretch">
            <h1 className="text-2xl font-bold tracking-tight leading-snug truncate" style={{ color: accent ?? '#E8E4FF' }}>{song.title}</h1>
            <p className="text-base font-medium tracking-tight mt-1 truncate" style={{ color: accent ? `${accent}BB` : '#9B97B8' }}>{song.artistName}</p>
            {song.albumName && (
              <p className="text-xs tracking-tight truncate" style={{ color: accent ? `${accent}77` : '#534F6E', marginTop: 8, maxHeight: 24, overflow: 'hidden' }}>{song.albumName}</p>
            )}
            {song.durationMs > 0 && (
              <div className='flex mt-auto gap-3'>
                <button
                  onClick={id ? () => playQueue({ songs: [id] }) : undefined}
                  className="self-start flex items-center px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 active:opacity-60 cursor-pointer"
                  style={{ maxHeight: 48, overflow: 'hidden', background: accent ?? '#2E2C45' }}
                >
                  <svg width="12" height="13" viewBox="0 0 10 11" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: accent ? '#151420' : '#E8E4FF' }}>
                    <path
                      d="M1 1.5L9 5.5L1 9.5V1.5Z"
                      fill="currentColor"
                      stroke="currentColor"
                      strokeWidth="0.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="text-sm font-semibold tracking-tight ml-1.5" style={{ color: accent ? '#151420' : '#E8E4FF' }}>Play</span>
                  <span className="text-sm font-semibold tracking-tight ml-10" style={{ color: accent ? '#15142077' : '#9B97B8' }}>{formatDuration(song.durationMs)}</span>
                </button>
                <button
                  disabled
                  className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full cursor-not-allowed opacity-40"
                  style={{ background: '#211F35' }}
                >
                  <svg width="24" height="24" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="3" cy="8" r="1.6" fill="#9B97B8" />
                    <circle cx="8" cy="8" r="1.6" fill="#9B97B8" />
                    <circle cx="13" cy="8" r="1.6" fill="#9B97B8" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>        
      </div>

      <CustomPicker 
        pickerRef={pickerRef} 
        tabs={TABS}
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
      />

      {/* Tab content */}
      <div>
        {activeTab === 'stats' && id && <StatsTab songId={id} uid={uid} accent={accent} durationMs={song.durationMs} genreNames={song.genreNames} />}
        {activeTab === 'lyrics' && <LyricsTab song={song} accent={accent} />}
        {activeTab === 'credits' && <PlaceholderTab label="Credits" />}
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
