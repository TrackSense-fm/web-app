import { useEffect, useRef, useState } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { ensureMusicKit, artworkUrl } from '../../lib/musickit'
import { addScrollBehaviour, CustomPicker, StickyHeader } from './SongDetailView'
import { SongRow } from '@/components/musicItems/SongRow'

interface PlaylistTrack {
  id: string
  trackNumber: number
  title: string
  artistName: string
  durationMs: number
  artwork: string | null
}

interface Playlist {
  id: string
  name: string
  curatorName: string
  artwork: string | null
  bgColor: string | null
  textColor1: string | null
}

const TABS: { id: string; label: string }[] = [
  { id: 'tracks', label: 'Tracks' },
]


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

function TracksContent({ musicKitId, accent: _accent, navigate, setNavigating }: { musicKitId: string; accent: string | null, navigate: any, setNavigating: any }) {
  const [tracks, setTracks] = useState<PlaylistTrack[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ensureMusicKit().then(music =>
      music.api.music(`/v1/me/library/playlists/${musicKitId}/tracks`)
    ).then(res => {
      if (cancelled) return
      const items: PlaylistTrack[] = ((res.data as any)?.data ?? []).map((r: any) => ({
        id: r.id,
        trackNumber: r.attributes?.trackNumber ?? 0,
        title: r.attributes?.name ?? '',
        artistName: r.attributes?.artistName ?? '',
        durationMs: r.attributes?.durationInMillis ?? 0,
        artwork: artworkUrl(r.attributes?.artwork?.url, 64),
      }))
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
      <p className="text-sm tracking-tight text-[#3E3B56]">No tracks in this playlist.</p>
    </div>
  )

  return (
    <div className="flex-1">
      <ul className="list-none p-0 m-0">
        {tracks.map(track => (
          <SongRow song={track} plays={null} setNavigating={setNavigating} navigate={navigate} />
          // <li key={track.id} className="px-5 py-1.5 flex items-center gap-3 border-b border-[#18172A]/50 last:border-0">
          //   {track.artwork ? (
          //     <img src={track.artwork} alt="" className="w-8 h-8 rounded-md object-cover flex-shrink-0" />
          //   ) : (
          //     <div className="w-8 h-8 rounded-md bg-[#16152A] flex-shrink-0" />
          //   )}
          //   <div className="flex-1 min-w-0">
          //     <p className="text-[14px] font-bold tracking-tight text-[#E8E4FF] truncate">{track.title}</p>
          //     <p className="text-[12px] font-medium tracking-tight text-[#7B7898] truncate">{track.artistName}</p>
          //   </div>
          //   {track.durationMs > 0 && (
          //     <span className="text-[12px] font-bold tracking-tight flex-shrink-0" style={{ color: accent ?? '#9B97B8' }}>
          //       {formatDuration(track.durationMs)}
          //     </span>
          //   )}
          // </li>
        ))}
      </ul>
    </div>
  )
}

export function PlaylistDetailView() {
  const { id: rawId } = useParams<{ id: string }>()
  const musicKitId = rawId ? `p.${rawId}` : undefined
  const { state } = useLocation()
  const navigate = useNavigate()

  const [playlist, setPlaylist] = useState<Playlist | null>(state?.playlist ?? null)
  const [artwork, setArtwork] = useState<string | null>(state?.playlist?.artwork ?? null)
  const [bgColor, setBgColor] = useState<string | null>(state?.playlist?.bgColor ?? null)
  const [textColor1, setTextColor1] = useState<string | null>(state?.playlist?.textColor1 ?? null)
  const [loading, setLoading] = useState(!state?.playlist)
  const [, setNavigating] = useState(false)

  const headerRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  const [activeTab, setActiveTab] = useState<string>('tracks')

  useEffect(() => {
    let el: HTMLElement | null = containerRef.current?.parentElement ?? null
    return addScrollBehaviour(headerRef, el)
  }, [])

  useEffect(() => {
    if (playlist?.name) document.title = `${playlist.name} — TrackSense.fm`
  }, [playlist?.name])

  useEffect(() => {
    if (!musicKitId) return
    let cancelled = false
    ensureMusicKit().then(music =>
      music.api.music(`/v1/me/library/playlists/${musicKitId}`)
    ).then(res => {
      if (cancelled) return
      const r = (res.data as any)?.data?.[0]
      if (!r) return
      const attrs = r.attributes ?? {}
      setArtwork(artworkUrl(attrs?.artwork?.url, 400))
      setBgColor(attrs?.artwork?.bgColor ? `#${attrs.artwork.bgColor}` : null)
      setTextColor1(attrs?.artwork?.textColor1 ? `#${attrs.artwork.textColor1}` : null)
      if (!state?.playlist) {
        setPlaylist({
          id: r.id,
          name: attrs?.name ?? '',
          curatorName: attrs?.curatorName ?? '',
          artwork: artworkUrl(attrs?.artwork?.url, 400),
          bgColor: attrs?.artwork?.bgColor ? `#${attrs.artwork.bgColor}` : null,
          textColor1: attrs?.artwork?.textColor1 ? `#${attrs.artwork.textColor1}` : null,
        })
        setLoading(false)
      }
    }).catch(() => { if (!state?.playlist) setLoading(false) })
    return () => { cancelled = true }
  }, [musicKitId, state?.playlist])

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
      </div>
    )
  }

  if (!playlist) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-[#3E3B56]">Playlist not found.</p>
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
        title={playlist.name}
        artistName={playlist.curatorName}
        navigate={navigate}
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
              style={{ width: 180, height: 180, transition: 'width 0.15s ease-out, height 0.15s ease-out' }}
            />
          ) : (
            <div
              className="rounded-md bg-[#16152A] flex-shrink-0"
              style={{ width: 180, height: 180, transition: 'width 0.15s ease-out, height 0.15s ease-out' }}
            />
          )}
          <div className="flex flex-col min-w-0 flex-1 self-stretch">
            <h1 className="text-2xl font-bold tracking-tight leading-snug truncate" style={{ color: accent ?? '#E8E4FF' }}>{playlist.name}</h1>
            {playlist.curatorName && (
              <p className="text-base font-medium tracking-tight mt-1 truncate" style={{ color: accent ? `${accent}BB` : '#9B97B8' }}>{playlist.curatorName}</p>
            )}
            <div
              className="self-start flex items-center px-5 py-2.5 rounded-full opacity-40 cursor-not-allowed select-none mt-auto"
              style={{ background: accent ?? '#2E2C45' }}
            >
              <svg width="12" height="13" viewBox="0 0 10 11" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: accent ? '#151420' : '#E8E4FF' }}>
                <path d="M1 1.5L9 5.5L1 9.5V1.5Z" fill="currentColor" />
              </svg>
              <span className="text-sm font-semibold tracking-tight ml-1.5" style={{ color: accent ? '#151420' : '#E8E4FF' }}>Play</span>
            </div>
          </div>
          <button
            disabled
            className="flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-full cursor-not-allowed opacity-0"
            style={{ background: accent ?? '#2E2C45' }}
          >
            <svg width="12" height="13" viewBox="0 0 10 11" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: accent ? '#151420' : '#E8E4FF' }}>
              <path d="M1 1.5L9 5.5L1 9.5V1.5Z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>

      <CustomPicker 
        pickerRef={pickerRef} 
        tabs={TABS}
        activeTab={activeTab} 
        setActiveTab={setActiveTab}
      />

      {/* Tracks */}
      <div className="min-h-[75vh]">
        {musicKitId && <TracksContent musicKitId={musicKitId} accent={accent} navigate={navigate} setNavigating={setNavigating}/>}
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
