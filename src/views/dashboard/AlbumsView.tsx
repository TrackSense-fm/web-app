import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { onValue, ref } from 'firebase/database'
import { database } from '../../firebase'
import { useDashboard, TableSkeleton, EmptyState } from './shared'
import { ensureMusicKit, artworkUrl } from '../../lib/musickit'
import { getCachedAlbums, cacheAlbums } from '../../lib/albumCache'

export interface Album {
  id: string            // MusicKit library ID (l.xxxxx)
  fbKey: string | null  // Firebase key (iOS library numeric ID) — matched by title+artist
  title: string
  artistName: string
  totalPlays: number
  minutes?: number
  artwork: string | null
  bgColor: string | null
  textColor1: string | null
}

type FbAlbum = { totalPlays: number; minutes?: number; title: string; artistName: string }

function NotConnected() {
  return (
    <div className="flex-1 flex items-start px-8 py-12">
      <p className="text-sm text-[#3E3B56]">Connect Apple Music to view your albums.</p>
    </div>
  )
}

export function AlbumsView() {
  const { uid } = useDashboard()
  const navigate = useNavigate()
  const isLinked = localStorage.getItem('appleMusicLinked') === 'true'
  const [albums, setAlbums] = useState<Album[]>([])
  const [statsMap, setStatsMap] = useState<Record<string, FbAlbum>>({})
  const [loading, setLoading] = useState(isLinked)
  const [navigating, setNavigating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return onValue(ref(database, `users/${uid}/albums`), snap => {
      const val = snap.val()
      if (!val) return
      const map: Record<string, FbAlbum> = {}
      for (const [key, raw] of Object.entries(val)) {
        const a = raw as Record<string, unknown>
        map[key] = {
          totalPlays: (a.totalPlays as number) ?? 0,
          minutes: a.minutes as number | undefined,
          title: (a.title as string) ?? '',
          artistName: (a.artistName as string) ?? '',
        }
      }
      setStatsMap(map)
    })
  }, [uid])

  useEffect(() => {
    if (!isLinked) return
    let cancelled = false

    async function fetchFromMusicKit(showImmediately: boolean) {
      const music = await ensureMusicKit()
      const all: Album[] = []
      let path: string | null = '/v1/me/library/albums'
      let pageIndex = 0
      while (path) {
        if (cancelled) return
        const limit = pageIndex === 0 ? 25 : pageIndex === 1 ? 50 : 100
        const res = await music.api.music(path, { limit })
        const data = res.data as any
        const page: Album[] = (data?.data ?? []).map((r: any) => ({
          id: r.id,
          fbKey: null,
          title: r.attributes?.name ?? '',
          artistName: r.attributes?.artistName ?? '',
          totalPlays: 0,
          minutes: undefined,
          artwork: artworkUrl(r.attributes?.artwork?.url, 300),
          bgColor: r.attributes?.artwork?.bgColor ? `#${r.attributes.artwork.bgColor}` : null,
          textColor1: r.attributes?.artwork?.textColor1 ? `#${r.attributes.artwork.textColor1}` : null,
        }))
        all.push(...page)
        if (showImmediately && pageIndex === 0) { setAlbums(page); setLoading(false) }
        else if (showImmediately) setAlbums(prev => [...prev, ...page])
        path = data?.next ?? null
        pageIndex++
      }
      if (!cancelled) {
        if (!showImmediately) { setAlbums(all); setLoading(false) }
        cacheAlbums(all)
      }
    }

    async function load() {
      try {
        const cached = await getCachedAlbums<Album>()
        if (cancelled) return
        if (cached) {
          setAlbums(cached)
          setLoading(false)
          fetchFromMusicKit(false).catch(() => {})
        } else {
          await fetchFromMusicKit(true)
        }
      } catch {
        if (!cancelled) { setError('Failed to load albums.'); setLoading(false) }
      }
    }

    load()
    return () => { cancelled = true }
  }, [isLinked])

  // Match MusicKit albums to Firebase keys by title+artistName
  const titleArtistToKey: Record<string, string> = {}
  for (const [key, val] of Object.entries(statsMap)) {
    titleArtistToKey[`${val.title}::${val.artistName}`] = key
  }

  const merged = albums
    .map(a => {
      const fbKey = titleArtistToKey[`${a.title}::${a.artistName}`] ?? null
      const stats = fbKey ? statsMap[fbKey] : null
      return { ...a, fbKey, totalPlays: stats?.totalPlays ?? 0, minutes: stats?.minutes }
    })

  if (!isLinked) return <NotConnected />
  if (loading) return <TableSkeleton />
  if (error) return <EmptyState message={error} />
  if (!albums.length) return <EmptyState message="No albums in your library." />
  if (navigating) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )

  return (
    <div className="flex-1 px-5 pt-4 pb-6">
      <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))' }}>
        {merged.map(album => (
          <div
            key={album.id}
            onClick={() => {
              setNavigating(true)
              requestAnimationFrame(() => navigate(`/albums/l/${album.id.slice(2)}`, { state: { album } }))
            }}
            className="flex flex-col gap-2 cursor-pointer group"
          >
            {album.artwork ? (
              <img src={album.artwork} alt="" className="w-full aspect-square rounded-xl object-cover group-hover:opacity-90 transition-opacity" />
            ) : (
              <div className="w-full aspect-square rounded-xl bg-[#16152A]" />
            )}
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-bold tracking-tight text-[#E8E4FF] truncate">{album.title}</p>
                <p className="text-[11px] tracking-tight text-[#7B7898] truncate">{album.artistName}</p>
              </div>
              {album.totalPlays > 0 && (
                <div className="flex flex-col items-end flex-shrink-0">
                  <span className="text-[13px] font-bold tracking-tight text-[#9B97B8]">{album.totalPlays.toLocaleString()}</span>
                  <span className="text-[10px] tracking-tight text-[#534F6E]">plays</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
