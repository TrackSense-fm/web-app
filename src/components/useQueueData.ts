import { useEffect, useRef, useState } from "react"
import { onValue, ref } from "firebase/database"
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

export interface QueueData {
  loading: boolean
  currentSong: CurrentSong | null
  upcoming: { title: string; artistName: string }[]
  artwork: string | null
  primaryColor: string | null
  textColor: string | null
  isPaused: boolean
  playbackTime: number
  deviceID: string | null
  deviceModel: string | null
  audioOutput: AudioOutput | null
}

export function useQueueData(ownerId: string): QueueData {
  const [queue, setQueue] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [artwork, setArtwork] = useState<string | null>(null)
  const [primaryColor, setPrimaryColor] = useState<string | null>(null)
  const [textColor, setTextColor] = useState<string | null>(null)
  const [isPaused, setIsPaused] = useState(false)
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
    if (!title) { setArtwork(null); setPrimaryColor(null); setTextColor(null); return }
    setArtwork(null)
    setPrimaryColor(null)
    setTextColor(null)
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
    }

    fetchArtwork()
    return () => controller.abort()
  }, [title, artistName, albumTitle, currentSongID])

  return {
    loading,
    currentSong: queue?.currentSongMeta
      ? { title, artistName: artistName ?? '', durationSeconds: queue.currentSongMeta.durationSeconds ?? 0 }
      : null,
    upcoming: queue?.upcomingMeta ?? [],
    artwork,
    primaryColor,
    textColor,
    isPaused,
    playbackTime: queue?.playbackTime ?? 0,
    deviceID: queue?.deviceID ?? null,
    deviceModel: queue?.deviceModel ?? null,
    audioOutput: queue?.audioOutput ?? null,
  }
}
