import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { onValue, ref } from 'firebase/database'
import { database } from '../../firebase'
import { useDashboard, TableSkeleton, EmptyState } from './shared'
import { ensureMusicKit, artworkUrl } from '../../lib/musickit'
import { getCachedSongs, cacheSongs } from '../../lib/songCache'
import { SongRow, type Song } from '@/components/musicItems/SongRow'

function NotConnected() {
  return (
    <div className="flex-1 flex items-start px-8 py-12">
      <p className="text-sm text-[#3E3B56]">Connect Apple Music to view your songs.</p>
    </div>
  )
}

export function SongsView() {
  const { uid } = useDashboard()
  const navigate = useNavigate()
  const isLinked = localStorage.getItem('appleMusicLinked') === 'true'
  const [songs, setSongs] = useState<Song[]>([])
  const [playsMap, setPlaysMap] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(isLinked)
  const [navigating, setNavigating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return onValue(ref(database, `users/${uid}/songs`), snap => {
      const val = snap.val()
      if (!val) return
      const map: Record<string, number> = {}
      for (const s of Object.values(val) as Record<string, unknown>[]) {
        if (typeof s.title === 'string' && typeof s.plays === 'number') {
          map[s.title.toLowerCase()] = s.plays
        }
      }
      setPlaysMap(map)
    })
  }, [uid])

  useEffect(() => {
    if (!isLinked) return
    let cancelled = false

    async function fetchFromMusicKit(showImmediately: boolean) {
      const music = await ensureMusicKit()
      const all: Song[] = []
      let path: string | null = '/v1/me/library/songs'
      let pageIndex = 0
      while (path) {
        if (cancelled) return
        const limit = pageIndex === 0 ? 25 : pageIndex === 1 ? 50 : 100
        const res = await music.api.music(path, { limit })
        const data = res.data as any
        const page: Song[] = (data?.data ?? []).map((r: any) => ({
          id: r.id,
          title: r.attributes?.name ?? '',
          artistName: r.attributes?.artistName ?? '',
          albumName: r.attributes?.albumName ?? '',
          artwork: artworkUrl(r.attributes?.artwork?.url, 64),
          durationMs: r.attributes?.durationInMillis ?? 0,
          bgColor: r.attributes?.artwork?.bgColor ? `#${r.attributes.artwork.bgColor}` : null,
          textColor1: r.attributes?.artwork?.textColor1 ? `#${r.attributes.artwork.textColor1}` : null,
          genreNames: r.attributes?.genreNames ?? [],
        }))
        all.push(...page)
        if (showImmediately && pageIndex === 0) { setSongs(page); setLoading(false) }
        else if (showImmediately) setSongs(prev => [...prev, ...page])
        path = data?.next ?? null
        pageIndex++
      }
      if (!cancelled) {
        if (!showImmediately) { setSongs(all); setLoading(false) }
        cacheSongs(all)
      }
    }

    async function load() {
      try {
        const cached = await getCachedSongs<Song>()
        if (cancelled) return
        if (cached) {
          setSongs(cached)
          setLoading(false)
          // Refresh in background without showing skeleton
          fetchFromMusicKit(false).catch(() => {})
        } else {
          await fetchFromMusicKit(true)
        }
      } catch {
        if (!cancelled) { setError('Failed to load songs.'); setLoading(false) }
      }
    }

    load()
    return () => { cancelled = true }
  }, [isLinked])

  if (!isLinked) return <NotConnected />
  if (loading) return <TableSkeleton />
  if (error) return <EmptyState message={error} />
  if (!songs.length) return <EmptyState message="No songs in your library." />
  if (navigating) return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )

  return (
    <div className="flex-1">
      <div className="p-0 m-0">
        {songs.map(song => {
          const plays = playsMap[song.title.toLowerCase()]
          return (
            <SongRow song={song} plays={plays} setNavigating={setNavigating} navigate={navigate} />
          )
        })}
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
