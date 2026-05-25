import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { onValue, ref } from 'firebase/database'
import { database } from '../../firebase'
import { ensureMusicKit, artworkUrl, type MKResource } from '../../lib/musickit'
import { useDashboard } from './shared'
import { SongRow } from '@/components/musicItems/SongRow'

interface Song {
  id: string
  title: string
  artistName: string
  artwork: string | null
  plays?: number
}

interface Album {
  id: string
  title: string
  artistName: string
  artwork: string | null
}

interface Playlist {
  id: string
  name: string
  trackCount?: number
  artwork: string | null
}

function SectionHeader({ title }: { title: string }) {
  return (
    <h2 className="text-xl font-bold tracking-tight text-[#E8E4FF] px-5 mb-2.5">{title}</h2>
  )
}

function SkeletonRows() {
  return (
    <div className="animate-pulse px-5 flex flex-col gap-3">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-11 rounded-lg bg-[#16152A]" style={{ opacity: 1 - i * 0.1 }} />
      ))}
    </div>
  )
}

function SkeletonCards() {
  return (
    <div className="animate-pulse px-5 flex gap-3">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex-shrink-0 w-36 h-[160px] rounded-xl bg-[#16152A]" style={{ opacity: 1 - i * 0.15 }} />
      ))}
    </div>
  )
}

function EmptySection({ message }: { message: string }) {
  return <p className="px-5 text-sm text-[#3E3B56]">{message}</p>
}

function NotConnected() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 pb-16">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(252,60,68,0.12)' }}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M14 3.5C14 3.5 16.5 4.5 16.5 7.5C16.5 10 14.5 11 14.5 11" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="6.5" cy="14.5" r="2.5" stroke="#FC3C44" strokeWidth="1.4" />
          <circle cx="13" cy="12.5" r="2.5" stroke="#FC3C44" strokeWidth="1.4" />
          <path d="M9 14.5V6L15.5 4V12" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="text-sm text-[#6B6784] tracking-tight">Connect Apple Music to view your library</p>
    </div>
  )
}

function parseSong(r: MKResource): Song {
  const a = r.attributes
  const libraryId = (r as any).relationships?.library?.data?.[0]?.id as string | undefined
  return {
    id: libraryId ?? r.id,
    title: a.name as string,
    artistName: a.artistName as string,
    artwork: artworkUrl((a.artwork as { url?: string } | undefined)?.url, 64),
  }
}

function parseAlbum(r: MKResource): Album {
  const a = r.attributes
  return {
    id: r.id,
    title: a.name as string,
    artistName: a.artistName as string,
    artwork: artworkUrl((a.artwork as { url?: string } | undefined)?.url, 144),
  }
}

function parsePlaylist(r: MKResource): Playlist {
  const a = r.attributes
  return {
    id: r.id,
    name: a.name as string,
    trackCount: a.trackCount as number | undefined,
    artwork: artworkUrl((a.artwork as { url?: string } | undefined)?.url, 144),
  }
}

export function LibraryView() {
  const { uid } = useDashboard()
  const navigate = useNavigate()
  const isLinked = localStorage.getItem('appleMusicLinked') === 'true'
  const [, setNavigating] = useState(false)
  const [songs, setSongs] = useState<Song[]>([])
  const [albums, setAlbums] = useState<Album[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [playsMap, setPlaysMap] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(isLinked)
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

    async function load() {
      try {
        const music = await ensureMusicKit()

        const [songsRes, albumsRes, playlistsRes] = await Promise.all([
          music.api.music('/v1/me/recent/played/tracks', { limit: 6, include: 'library' }),
          music.api.music('/v1/me/recent/played', { limit: 8, types: 'library-albums' }),
          music.api.music('/v1/me/recent/played', { limit: 8, types: 'library-playlists' }),
        ])

        if (cancelled) return

        setSongs((songsRes.data.data ?? []).map(parseSong))
        setAlbums((albumsRes.data.data ?? []).filter(r => r.type === 'library-albums').map(parseAlbum))
        setPlaylists((playlistsRes.data.data ?? []).filter(r => r.type === 'library-playlists').map(parsePlaylist))
      } catch (e) {
        if (!cancelled) setError('Failed to load library. Make sure Apple Music is connected.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [isLinked])

  if (!isLinked) return <NotConnected />

  if (error) return (
    <div className="flex-1 flex items-center justify-center pb-16">
      <p className="text-sm text-[#6B6784] tracking-tight">{error}</p>
    </div>
  )

  return (
    <div className="flex-1 py-5 flex flex-col gap-6">

      {/* Recently Played Songs */}
      <section>
        <SectionHeader title="Recently played" />
        {loading ? <SkeletonRows /> : songs.length === 0 ? (
          <EmptySection message="No recently played songs." />
        ) : (
          <ul className="list-none p-0 m-0">
            {songs.map(song => {
              const plays = playsMap[song.title.toLowerCase()]
              return (
                <SongRow song={song} plays={plays} setNavigating={setNavigating} navigate={navigate} />
              )
            })}
          </ul>
        )}
      </section>

      {/* Recent Albums */}
      <section>
        <SectionHeader title="Recent albums" />
        {loading ? <SkeletonCards /> : albums.length === 0 ? (
          <EmptySection message="No recent albums." />
        ) : (
          <div className="flex gap-3 overflow-x-auto px-5 pb-1" style={{ scrollbarWidth: 'none' }}>
            {albums.map(album => (
              <div key={album.id} onClick={() => navigate(`/albums/l/${album.id.slice(2)}`, { state: { album: { id: album.id, fbKey: null, title: album.title, artistName: album.artistName, artwork: album.artwork, bgColor: null, textColor1: null } } })} className="flex-shrink-0 w-36 flex flex-col gap-2 cursor-pointer group">
                {album.artwork ? (
                  <img src={album.artwork} alt="" className="w-36 h-36 rounded-xl object-cover" />
                ) : (
                  <div className="w-36 h-36 rounded-xl bg-[#16152A]" />
                )}
                <div className="min-w-0">
                  <p className="text-[13px] font-bold tracking-tight text-[#E8E4FF] truncate">{album.title}</p>
                  <p className="text-[11px] tracking-tight text-[#7B7898] truncate">{album.artistName}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Playlists */}
      <section>
        <SectionHeader title="Recent playlists" />
        {loading ? <SkeletonCards /> : playlists.length === 0 ? (
          <EmptySection message="No playlists found." />
        ) : (
          <div className="flex gap-3 overflow-x-auto px-5 pb-1" style={{ scrollbarWidth: 'none' }}>
            {playlists.map(playlist => (
              <div key={playlist.id} onClick={() => navigate(`/playlists/p/${playlist.id.slice(2)}`, { state: { playlist: { id: playlist.id, name: playlist.name, curatorName: '', artwork: playlist.artwork, bgColor: null, textColor1: null } } })} className="flex-shrink-0 w-36 flex flex-col gap-2 cursor-pointer group">
                {playlist.artwork ? (
                  <img src={playlist.artwork} alt="" className="w-36 h-36 rounded-xl object-cover" />
                ) : (
                  <div className="w-36 h-36 rounded-xl bg-[#16152A] flex items-center justify-center">
                    <svg width="28" height="28" viewBox="0 0 16 16" fill="none" stroke="#3E3B56" strokeWidth="1.5">
                      <path d="M2 4h12M4 8h8M6 12h4" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[13px] font-bold tracking-tight text-[#E8E4FF] truncate">{playlist.name}</p>
                  {playlist.trackCount != null && (
                    <p className="text-[11px] tracking-tight text-[#7B7898]">{playlist.trackCount} songs</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
