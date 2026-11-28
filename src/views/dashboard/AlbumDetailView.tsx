import { useEffect, useRef, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { onValue, ref } from 'firebase/database'
import { Area, AreaChart, Bar, BarChart, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../../components/ui/chart'
import { database } from '../../firebase'
import { useDashboard } from './shared'
import { ensureMusicKit, artworkUrl } from '../../lib/musickit'
import type { Album } from './AlbumsView'
import { addScrollBehaviour, CustomPicker, StickyHeader } from './SongDetailView'

const TABS: { id: string; label: string }[] = [
  { id: 'stats', label: 'Insights' },
  { id: 'tracks', label: 'Tracks' },
]

interface Track {
  id: string
  trackNumber: number
  title: string
  artistName: string
  durationMs: number
}

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function contrastRatio(hex: string): number {
  const h = hex.replace('#', '')
  const toLinear = (c: number) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  const r = toLinear(parseInt(h.slice(0, 2), 16) / 255)
  const g = toLinear(parseInt(h.slice(2, 4), 16) / 255)
  const b = toLinear(parseInt(h.slice(4, 6), 16) / 255)
  const l1 = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const l2 = 0.0169
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

function pickAccentColor(bgColor: string | null, textColor1: string | null): string | null {
  if (bgColor && contrastRatio(bgColor) >= 3) return bgColor
  return textColor1
}

function formatDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function StatsTab({ albumKey, uid, accent }: { albumKey: string; uid: string; accent: string | null }) {
  const color = accent ?? '#9B97B8'
  const [minutes, setMinutes] = useState<number | null>(null)
  const [totalPlaysFb, setTotalPlaysFb] = useState<number | null>(null)
  const [cumulative, setCumulative] = useState<{ date: string; plays: number }[]>([])

  useEffect(() => {
    if (!albumKey) return
    return onValue(ref(database, `users/${uid}/albums/${albumKey}`), snap => {
      const val = snap.val()
      setMinutes(val?.minutes ?? null)
      setTotalPlaysFb(val?.totalPlays ?? null)
    })
  }, [uid, albumKey])

  useEffect(() => {
    return onValue(ref(database, `users/${uid}/albums/${albumKey}/history`), snap => {
      const val = snap.val()
      if (val && typeof val === 'object') {
        const sorted = Object.entries(val as Record<string, unknown>)
          .map(([date, v]) => ({ date, plays: typeof v === 'number' ? v : ((v as any)?.totalPlays ?? 0) }))
          .sort((a, b) => a.date.localeCompare(b.date))
        setCumulative(sorted)
      } else {
        setCumulative([])
      }
    })
  }, [uid, albumKey])

  const dailyDeltas = cumulative.slice(1).map((e, i) => ({ date: e.date, plays: Math.max(0, e.plays - cumulative[i].plays) }))
  const bestDayEntry = dailyDeltas.length ? dailyDeltas.reduce((a, b) => b.plays > a.plays ? b : a) : null
  const bestDay = bestDayEntry?.plays ?? 0
  const totalPlays = cumulative.length ? cumulative[cumulative.length - 1].plays : totalPlaysFb

  const chartConfig = { plays: { label: 'Plays', color } } satisfies ChartConfig

  if (totalPlays == null && minutes == null && cumulative.length === 0) {
    return (
      <div className="flex-1 flex items-start px-5 py-6">
        <p className="text-sm tracking-tight text-[#3E3B56]">No stats yet for this album.</p>
      </div>
    )
  }

  return (
    <div className="px-5 pt-4 pb-6 flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        {totalPlays != null && (
          <div className="rounded-xl px-5 pt-4 pb-4 flex flex-col gap-1 border border-[#2E2C45]">
            <span className="text-2xl font-bold tracking-tight" style={{ color }}>{totalPlays.toLocaleString()}</span>
            <span className="text-[12px] font-semibold tracking-tight text-[#534F6E] lowercase">total plays</span>
          </div>
        )}
        {minutes != null && (
          <div className="rounded-xl px-5 pt-4 pb-4 flex flex-col gap-1 border border-[#2E2C45]">
            <span className="text-2xl font-bold tracking-tight" style={{ color }}>{minutes.toLocaleString()}</span>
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

      {cumulative.length > 0 && (
        <div className="flex gap-3">
          <div className="rounded-xl border border-[#2E2C45] p-4 flex flex-col gap-3 flex-1">
            <div>
              <p className="text-base font-bold tracking-tight text-[#E8E4FF]">Play History</p>
              <p className="text-xs font-semibold tracking-tight text-[#534F6E]">Cumulative plays over time</p>
            </div>
            <ChartContainer config={chartConfig} className="h-56 w-full" style={{ fontFamily: "'Montserrat', system-ui, sans-serif" }}>
              <AreaChart data={cumulative} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="albumPlaysGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <ChartTooltip content={<ChartTooltipContent hideIndicator labelFormatter={(val) => formatDate(val as string)} />} />
                <Area type="monotone" dataKey="plays" stroke={color} strokeWidth={2.5} fill="url(#albumPlaysGrad)" dot={false} activeDot={{ r: 4, fill: color, strokeWidth: 0 }} />
              </AreaChart>
            </ChartContainer>
          </div>
          {dailyDeltas.length > 0 && (
            <div className="rounded-xl border border-[#2E2C45] p-4 flex flex-col gap-3 flex-1">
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

function TracksTab({ musicKitId, accent, playQueue }: {
  musicKitId: string
  accent: string | null
  playQueue: (options: { songs?: string[]; album?: string; playlist?: string; startPosition?: number }) => Promise<void>
}) {
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ensureMusicKit().then(music =>
      music.api.music(`/v1/me/library/albums/${musicKitId}/tracks`)
    ).then(res => {
      if (cancelled) return
      const items: Track[] = ((res.data as any)?.data ?? []).map((r: any) => ({
        id: r.id,
        trackNumber: r.attributes?.trackNumber ?? 0,
        title: r.attributes?.name ?? '',
        artistName: r.attributes?.artistName ?? '',
        durationMs: r.attributes?.durationInMillis ?? 0,
      }))
      items.sort((a, b) => a.trackNumber - b.trackNumber)
      setTracks(items)
      setLoading(false)
    }).catch(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [musicKitId])

  if (loading) return (
    <div className="flex-1 flex items-center justify-center py-8">
      <div className="w-4 h-4 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )

  if (!tracks.length) return (
    <div className="flex-1 flex items-start px-5 py-6">
      <p className="text-sm tracking-tight text-[#3E3B56]">No tracks found.</p>
    </div>
  )

  const trackIds = tracks.map(t => t.id)

  return (
    <div className="flex-1">
      <ul className="list-none p-0 m-0">
        {tracks.map((track, i) => (
          <li
            key={track.id}
            onClick={() => playQueue({ songs: trackIds, startPosition: i })}
            className="px-5 py-2.5 flex items-center gap-3 hover:bg-white/[0.018] transition-colors duration-100 border-b border-[#18172A]/50 last:border-0 cursor-pointer"
          >
            <span className="text-[12px] font-medium tracking-tight text-[#534F6E] w-5 text-right flex-shrink-0">{track.trackNumber}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-bold tracking-tight text-[#E8E4FF] truncate">{track.title}</p>
              <p className="text-[12px] font-medium tracking-tight text-[#7B7898] truncate">{track.artistName}</p>
            </div>
            {track.durationMs > 0 && (
              <span className="text-[12px] font-medium tracking-tight flex-shrink-0" style={{ color: accent ?? '#534F6E' }}>
                {formatDuration(track.durationMs)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AlbumDetailView() {
  const { id: rawId } = useParams<{ id: string }>()
  const musicKitId = rawId ? `l.${rawId}` : undefined
  const { state } = useLocation()
  const navigate = useNavigate()
  const { uid, playQueue } = useDashboard()

  const [album, setAlbum] = useState<Album | null>(state?.album ?? null)
  const [artwork, setArtwork] = useState<string | null>(state?.album?.artwork ?? null)
  const [bgColor, setBgColor] = useState<string | null>(state?.album?.bgColor ?? null)
  const [textColor1, setTextColor1] = useState<string | null>(state?.album?.textColor1 ?? null)
  const [loading, setLoading] = useState(!state?.album)

  const [albumKey, setAlbumKey] = useState<string | undefined>(state?.album?.fbKey ?? undefined)
  const [activeTab, setActiveTab] = useState<string>('stats')

  const headerRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let el: HTMLElement | null = containerRef.current?.parentElement ?? null
    return addScrollBehaviour(headerRef, el)
  }, [])

  useEffect(() => {
    if (album?.title) document.title = `${album.title} — TrackSense.fm`
  }, [album?.title])

  // Fetch higher-res artwork and colors from MusicKit
  useEffect(() => {
    if (!musicKitId) return
    let cancelled = false
    ensureMusicKit().then(music =>
      music.api.music(`/v1/me/library/albums/${musicKitId}`)
    ).then(res => {
      if (cancelled) return
      const r = (res.data as any)?.data?.[0]
      if (!r) return
      const attrs = r.attributes ?? {}
      setArtwork(artworkUrl(attrs?.artwork?.url, 400))
      setBgColor(attrs?.artwork?.bgColor ? `#${attrs.artwork.bgColor}` : null)
      setTextColor1(attrs?.artwork?.textColor1 ? `#${attrs.artwork.textColor1}` : null)
      if (!state?.album) {
        setAlbum({
          id: r.id,
          fbKey: null,
          title: attrs?.name ?? '',
          artistName: attrs?.artistName ?? '',
          totalPlays: 0,
          minutes: undefined,
          artwork: artworkUrl(attrs?.artwork?.url, 400),
          bgColor: attrs?.artwork?.bgColor ? `#${attrs.artwork.bgColor}` : null,
          textColor1: attrs?.artwork?.textColor1 ? `#${attrs.artwork.textColor1}` : null,
        })
        setLoading(false)
      }
    }).catch(() => { if (!state?.album) setLoading(false) })
    return () => { cancelled = true }
  }, [musicKitId, state?.album])

  useEffect(() => {
    if (albumKey || !album) return
    return onValue(ref(database, `users/${uid}/albums`), snap => {
      const val = snap.val()
      if (!val) return
      const match = Object.entries(val as Record<string, any>).find(
        ([, v]) => v.title === album.title && v.artistName === album.artistName
      )
      if (match) setAlbumKey(match[0])
    })
  }, [uid, album, albumKey])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
      </div>
    )
  }

  if (!album) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-[#3E3B56]">Album not found.</p>
        <button onClick={() => navigate(-1)} className="text-sm text-[#9B97B8] hover:text-[#E8E4FF] transition-colors cursor-pointer">
          Go back
        </button>
      </div>
    )
  }

  const largeArtwork = artwork?.replace(/\d+x\d+/, '400x400') ?? null
  const accent = pickAccentColor(bgColor, textColor1)

  return (
    <div ref={containerRef} className="flex-1 flex flex-col">
      <StickyHeader
        headerRef={headerRef}
        largeArtwork={largeArtwork}
        accent={accent}
        title={album.title}
        artistName={album.artistName}
        navigate={navigate}
        onPlay={musicKitId ? () => playQueue({ album: musicKitId }) : undefined}
      />
      {/* Hero — sticky */}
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
              style={{ width: 180, height: 180, transition: 'width 0.15s ease-out, height 0.15s ease-out' }}
            />
          ) : (
            <div
              className="rounded-md bg-[#16152A] flex-shrink-0"
              style={{ width: 180, height: 180, transition: 'width 0.15s ease-out, height 0.15s ease-out' }}
            />
          )}
          <div className="flex flex-col min-w-0 flex-1 self-stretch">
            <h1 className="text-2xl font-bold tracking-tight leading-snug truncate" style={{ color: accent ?? '#E8E4FF' }}>{album.title}</h1>
            <p className="text-base font-medium tracking-tight mt-1 truncate" style={{ color: accent ? `${accent}BB` : '#9B97B8' }}>{album.artistName}</p>
            <button
              onClick={musicKitId ? () => playQueue({ album: musicKitId }) : undefined}
              className="self-start flex items-center px-5 py-2.5 rounded-full mt-auto transition-opacity hover:opacity-80 active:opacity-60 cursor-pointer"
              style={{ background: accent ?? '#2E2C45' }}
            >
              <svg width="12" height="13" viewBox="0 0 10 11" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: accent ? '#151420' : '#E8E4FF' }}>
                <path d="M1 1.5L9 5.5L1 9.5V1.5Z" fill="currentColor" />
              </svg>
              <span className="text-sm font-semibold tracking-tight ml-1.5" style={{ color: accent ? '#151420' : '#E8E4FF' }}>Play</span>
            </button>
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
      <div className="min-h-[75vh]">
        {activeTab === 'stats' && albumKey && <StatsTab albumKey={albumKey} uid={uid} accent={accent} />}
        {activeTab === 'tracks' && musicKitId && <TracksTab musicKitId={musicKitId} accent={accent} playQueue={playQueue} />}
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
