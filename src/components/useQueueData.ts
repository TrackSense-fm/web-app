import { useCallback, useEffect, useRef, useState } from "react"
import { onValue, ref, set } from "firebase/database"
import { database } from "../firebase"
import { ensureMusicKit, artworkUrl } from "../lib/musickit"

const ARTWORK_API = "https://getartwork-6jveqlm3va-uc.a.run.app"

export interface CurrentSong {
  title: string
  artistName: string
  durationSeconds: number
}

export interface AudioOutput {
  name: string
  type: string
}

export interface SongMeta {
  id?: string
  title: string
  artistName: string
  albumTitle?: string
  durationSeconds?: number
  artwork?: string | null
}

export interface QueueData {
  loading: boolean
  currentSong: CurrentSong | null
  previous: SongMeta[]
  upcoming: SongMeta[]
  artwork: string | null
  artworkDataUrl: string | null
  primaryColor: string | null
  textColor: string | null
  isPaused: boolean
  playbackTime: number
  shuffleMode: "songs" | "off"
  repeatMode: "none" | "one" | "all"
  deviceID: string | null
  deviceModel: string | null
  audioOutput: AudioOutput | null
  togglePlayPause: () => Promise<void>
  skipNext: () => Promise<void>
  skipPrevious: () => Promise<void>
  toggleShuffle: () => Promise<void>
  cycleRepeat: () => Promise<void>
}

export function useQueueData(ownerId: string): QueueData {
  const [queue, setQueue] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [artwork, setArtwork] = useState<string | null>(null)
  const [artworkDataUrl, setArtworkDataUrl] = useState<string | null>(null)
  const [primaryColor, setPrimaryColor] = useState<string | null>(null)
  const [textColor, setTextColor] = useState<string | null>(null)
  const [isPaused, setIsPaused] = useState(false)
  const [artworkSettled, setArtworkSettled] = useState(false)
  const [upcomingArtworkMap, setUpcomingArtworkMap] = useState<Record<string, string>>({})
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!ownerId) return
    const queueRef = ref(database, `users/${ownerId}/queue`)
    return onValue(queueRef, snapshot => {
      const val = snapshot.val()
      console.log('[TrackSense] queue snapshot:', JSON.stringify(val, null, 2))
      setQueue(val)
      setLoading(false)
    })
  }, [ownerId])

  // If queue provides isPlaying, use it directly; otherwise fall back to timer-based detection
  useEffect(() => {
    if (queue?.isPlaying !== undefined && queue?.isPlaying !== null) {
      setIsPaused(!queue.isPlaying)
      if (pauseTimer.current) clearTimeout(pauseTimer.current)
      return
    }
    const playbackTime = queue?.playbackTime
    if (playbackTime === undefined || playbackTime === null) return
    setIsPaused(false)
    if (pauseTimer.current) clearTimeout(pauseTimer.current)
    pauseTimer.current = setTimeout(() => setIsPaused(true), 3000)
    return () => { if (pauseTimer.current) clearTimeout(pauseTimer.current) }
  }, [queue?.isPlaying, queue?.playbackTime])

  const title = queue?.currentSongMeta?.title
  const artistName = queue?.currentSongMeta?.artistName
  const albumTitle = queue?.currentSongMeta?.albumTitle
  const currentSongID = queue?.currentSongID

  useEffect(() => {
    if (!title) { setArtwork(null); setPrimaryColor(null); setTextColor(null); setArtworkSettled(false); return }
    setArtwork(null)
    setPrimaryColor(null)
    setTextColor(null)
    setArtworkSettled(false)
    const controller = new AbortController()

    async function fetchArtwork() {
      // Try MusicKit catalog search first if Apple Music is connected
      if (localStorage.getItem('appleMusicLinked') === 'true' && currentSongID) {
        try {
          const music = await ensureMusicKit()
          const storefront = (music as any).storefrontId ?? 'us'
          const res = await music.api.music(`/v1/catalog/${storefront}/songs/${currentSongID}`)
          const song = (res.data as any)?.data?.[0]
          if (song) {
            const artwork = song.attributes?.artwork
            const url = artworkUrl(artwork?.url, 600)
            if (url) {
              console.log('[TrackSense] artwork via MusicKit:', url)
              setArtwork(url)
              if (artwork?.bgColor) setPrimaryColor(`#${artwork.bgColor}`)
              if (artwork?.textColor1) setTextColor(`#${artwork.textColor1}`)
              setArtworkSettled(true)
              return
            }
          }
          console.warn('[TrackSense] MusicKit returned no artwork for ID:', currentSongID)
        } catch (e) {
          console.warn('[TrackSense] MusicKit artwork fetch failed, falling back:', e)
        }
      }

      // Fall back to cloud function
      const params = new URLSearchParams({ title })
      if (artistName) params.set("artist", artistName)
      if (albumTitle) params.set("album", albumTitle)
      fetch(`${ARTWORK_API}?${params}`, { signal: controller.signal })
        .then(res => res.json())
        .then(data => {
          setArtwork(data.artworkUrl600 ?? data.artworkUrl100 ?? null)
          setPrimaryColor(data.primaryColor ?? null)
        })
        .catch(() => {})
        .finally(() => setArtworkSettled(true))
    }

    fetchArtwork()
    return () => controller.abort()
  }, [title, artistName, albumTitle, currentSongID])

  useEffect(() => {
    if (!artwork) { setArtworkDataUrl(null); return }
    let cancelled = false
    fetch(artwork)
      .then(r => r.blob())
      .then(blob => new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = reject
        reader.readAsDataURL(blob)
      }))
      .then(dataUrl => { if (!cancelled) setArtworkDataUrl(dataUrl) })
      .catch(() => { if (!cancelled) setArtworkDataUrl(artwork) })
    return () => { cancelled = true }
  }, [artwork])

  // Derive previous/upcoming from the flat queueMeta array using currentSongID as pointer.
  // Fall back to old upcomingMeta schema if queueMeta is absent.
  const queueMeta: SongMeta[] = queue?.queueMeta ?? []
  const queueIDs: string[] = queue?.queueIDs ?? []
  const currentIndex = currentSongID ? queueIDs.indexOf(currentSongID) : -1
  const previousMeta: SongMeta[] = currentIndex > 0 ? queueMeta.slice(0, currentIndex) : []
  const upcomingMeta: SongMeta[] = currentIndex >= 0
    ? queueMeta.slice(currentIndex + 1)
    : (queue?.upcomingMeta ?? [])

  const upcomingIDs = currentIndex >= 0 ? queueIDs.slice(currentIndex + 1) : []
  const upcomingIDsKey = upcomingIDs.join(',')

  useEffect(() => {
    if (!artworkSettled) return
    if (localStorage.getItem('appleMusicLinked') !== 'true') return
    if (!upcomingIDs.length) { setUpcomingArtworkMap({}); return }
    let cancelled = false
    async function fetchBatch() {
      try {
        const music = await ensureMusicKit()
        const storefront = (music as any).storefrontId ?? 'us'
        const map: Record<string, string> = {}
        const CHUNK = 100
        for (let i = 0; i < upcomingIDs.length; i += CHUNK) {
          if (cancelled) return
          const ids = upcomingIDs.slice(i, i + CHUNK).join(',')
          const res = await music.api.music(`/v1/catalog/${storefront}/songs?ids=${ids}`)
          for (const song of (res.data as any)?.data ?? []) {
            const url = artworkUrl(song.attributes?.artwork?.url, 64)
            if (url) map[song.id] = url
          }
        }
        if (!cancelled) setUpcomingArtworkMap(map)
      } catch {}
    }
    fetchBatch()
    return () => { cancelled = true }
  }, [upcomingIDsKey, artworkSettled])

  const upcomingWithArtwork: SongMeta[] = upcomingMeta.map((song, i) => {
    const id = upcomingIDs[i]
    return { ...song, id, artwork: id ? (upcomingArtworkMap[id] ?? null) : null }
  })

  const togglePlayPause = useCallback(async () => {
    if (!ownerId || !queue) return
    await set(ref(database, `users/${ownerId}/queue/remoteCommand`), {
      action: isPaused ? 'play' : 'pause',
      issuedAt: Date.now(),
    })
  }, [ownerId, queue, isPaused])

  const skipNext = useCallback(async () => {
    if (!ownerId || !queue) return
    await set(ref(database, `users/${ownerId}/queue/remoteCommand`), {
      action: 'skipNext',
      issuedAt: Date.now(),
    })
  }, [ownerId, queue])

  const skipPrevious = useCallback(async () => {
    if (!ownerId || !queue) return
    await set(ref(database, `users/${ownerId}/queue/remoteCommand`), {
      action: 'skipPrevious',
      issuedAt: Date.now(),
    })
  }, [ownerId, queue])

  const toggleShuffle = useCallback(async () => {
    if (!ownerId || !queue) return
    await set(ref(database, `users/${ownerId}/queue/remoteCommand`), {
      action: 'toggleShuffle',
      issuedAt: Date.now(),
    })
  }, [ownerId, queue])

  const cycleRepeat = useCallback(async () => {
    if (!ownerId || !queue) return
    await set(ref(database, `users/${ownerId}/queue/remoteCommand`), {
      action: 'cycleRepeat',
      issuedAt: Date.now(),
    })
  }, [ownerId, queue])

  return {
    loading,
    currentSong: queue?.currentSongMeta
      ? { title, artistName: artistName ?? '', durationSeconds: queue.currentSongMeta.durationSeconds ?? 0 }
      : null,
    previous: previousMeta,
    upcoming: upcomingWithArtwork,
    artwork,
    artworkDataUrl,
    primaryColor,
    textColor,
    isPaused,
    playbackTime: queue?.playbackTime ?? 0,
    shuffleMode: queue?.shuffleMode ?? "off",
    repeatMode: queue?.repeatMode ?? "none",
    deviceID: queue?.deviceID ?? null,
    deviceModel: queue?.deviceModel ?? null,
    audioOutput: queue?.audioOutput ?? null,
    togglePlayPause,
    skipNext,
    skipPrevious,
    toggleShuffle,
    cycleRepeat,
  }
}
