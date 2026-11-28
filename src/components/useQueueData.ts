import { useCallback, useEffect, useRef, useState } from "react"
import { onValue, ref, set, update, serverTimestamp } from "firebase/database"
import { database, ensureSignedIn } from "../firebase"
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

export interface Device {
  id: string
  type: 'ios' | 'web'
  name: string
  model: string | null
  audioOutput: AudioOutput | null
  lastSeen: number | null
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
  playbackTimestamp: number | null
  shuffleMode: "songs" | "off"
  repeatMode: "none" | "one" | "all"
  deviceID: string | null
  deviceModel: string | null
  audioOutput: AudioOutput | null
  activeDevice: string | null
  myDeviceId: string
  isActiveWebClient: boolean
  currentSongID: string | null
  queueIDs: string[]
  devices: Device[]
  claimPlayback: () => Promise<void>
  togglePlayPause: () => Promise<void>
  skipNext: () => Promise<void>
  skipPrevious: () => Promise<void>
  toggleShuffle: () => Promise<void>
  cycleRepeat: () => Promise<void>
  playQueue: (options: { songs?: string[]; playlist?: string; album?: string; startPosition?: number }) => Promise<void>
}

function getMyDeviceId(): string {
  let id = localStorage.getItem('tracksense-device-id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('tracksense-device-id', id)
  }
  return id
}

function getBrowserName(): string {
  const ua = navigator.userAgent
  if (ua.includes('Edg/')) return 'Edge'
  if (ua.includes('OPR/') || ua.includes('Opera/')) return 'Opera'
  if (ua.includes('Firefox/')) return 'Firefox'
  if (ua.includes('Chrome/')) return 'Chrome'
  if (ua.includes('Safari/')) return 'Safari'
  return 'Browser'
}

function getOSName(): string {
  const ua = navigator.userAgent
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS'
  if (ua.includes('Android')) return 'Android'
  if (ua.includes('Mac OS X')) return 'macOS'
  if (ua.includes('Windows')) return 'Windows'
  if (ua.includes('Linux')) return 'Linux'
  return 'Unknown'
}

async function getLocalIP(): Promise<string | null> {
  try {
    const pc = new RTCPeerConnection({ iceServers: [] })
    pc.createDataChannel('')
    await pc.createOffer().then(o => pc.setLocalDescription(o))
    return await new Promise<string | null>(resolve => {
      const timeout = setTimeout(() => { pc.close(); resolve(null) }, 1500)
      pc.onicecandidate = ice => {
        if (!ice.candidate) return
        const match = /(\d{1,3}\.){3}\d{1,3}/.exec(ice.candidate.candidate)
        if (match?.[0] && !match[0].startsWith('169.254')) {
          clearTimeout(timeout)
          pc.close()
          resolve(match[0])
        }
      }
    })
  } catch {
    return null
  }
}

// Normalise a MusicKit MediaItem to plain metadata — handles both MusicKit JS v2 (flat
// attributes on the item) and v3 (nested under item.attributes).
function mkItemToMeta(item: any): { title: string; artistName: string; durationSeconds: number; id: string | null } {
  const title = item?.title ?? item?.attributes?.name ?? ''
  const artistName = item?.artistName ?? item?.attributes?.artistName ?? ''
  const durRaw = item?.playbackDuration ?? item?.attributes?.durationInMillis ?? 0
  // MusicKit reports duration in milliseconds; values > 1000 are definitely ms
  const durationSeconds = durRaw > 1000 ? durRaw / 1000 : durRaw
  return { title, artistName, durationSeconds, id: item?.id ?? null }
}

export function useQueueData(ownerId: string): QueueData {
  // ── Firebase state — queue shape + transport written by the iOS app ──
  const [session, setSession] = useState<any>(null)
  const [playback, setPlayback] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [artwork, setArtwork] = useState<string | null>(null)
  const [artworkDataUrl, setArtworkDataUrl] = useState<string | null>(null)
  const [primaryColor, setPrimaryColor] = useState<string | null>(null)
  const [textColor, setTextColor] = useState<string | null>(null)
  const [isPaused, setIsPaused] = useState(false)
  const [artworkSettled, setArtworkSettled] = useState(false)
  const [upcomingArtworkMap, setUpcomingArtworkMap] = useState<Record<string, string>>({})
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const myDeviceId = useRef(getMyDeviceId()).current
  const [devices, setDevices] = useState<Device[]>([])

  // Refs for cloud ↔ local sync coordination
  const sessionDataRef = useRef<any>(null)
  const playbackDataRef = useRef<any>(null)
  const wasActiveRef = useRef(false)
  const freshActivationRef = useRef(true)
  const isActiveSyncDoneRef = useRef(false)
  const playQueueActiveRef = useRef(false)

  // ── MusicKit local player state — kept in sync by event listeners below ──
  const [mkItem, setMkItem] = useState<any>(null)
  const [mkQueueItems, setMkQueueItems] = useState<any[]>([])
  const [mkQueuePos, setMkQueuePos] = useState(0)
  const [mkIsPlaying, setMkIsPlaying] = useState(false)
  const [mkTime, setMkTime] = useState(0)
  const [mkShuffleMode, setMkShuffleMode] = useState<'songs' | 'off'>('off')
  const [mkRepeatMode, setMkRepeatMode] = useState<'none' | 'one' | 'all'>('none')
  const [mkArtwork, setMkArtwork] = useState<string | null>(null)
  const [mkPrimaryColor, setMkPrimaryColor] = useState<string | null>(null)
  const [mkTextColor, setMkTextColor] = useState<string | null>(null)

  // Ensure the guest has a Firebase identity before accessing the database.
  // ensureSignedIn waits for a persisted session to rehydrate (so it never
  // stomps a real dashboard sign-in) and shares one anonymous sign-in with
  // the share-code check, which grants access to that same uid.
  useEffect(() => {
    ensureSignedIn().catch(() => {})
  }, [])

  // Observe session/ — queue shape (IDs, metadata, shuffle/repeat mode)
  useEffect(() => {
    if (!ownerId) return
    const sessionRef = ref(database, `users/${ownerId}/session`)
    return onValue(sessionRef, snapshot => {
      setSession(snapshot.val())
      setLoading(false)
    })
  }, [ownerId])

  // Observe playback/ — transport state (isPlaying, time, activeDevice, audioOutput)
  useEffect(() => {
    if (!ownerId) return
    const playbackRef = ref(database, `users/${ownerId}/playback`)
    return onValue(playbackRef, snapshot => {
      setPlayback(snapshot.val())
    })
  }, [ownerId])

  // Register this browser as a device and listen to the devices list
  useEffect(() => {
    if (!ownerId) return
    const deviceName = `${getBrowserName()} on ${getOSName()}`
    const deviceRef = ref(database, `users/${ownerId}/devices/${myDeviceId}`)
    update(deviceRef, { type: 'web', name: deviceName, lastSeen: serverTimestamp() })
    getLocalIP().then(ip => {
      if (ip) update(deviceRef, { model: ip })
    })
    return onValue(ref(database, `users/${ownerId}/devices`), snapshot => {
      const val = snapshot.val() as Record<string, any> | null
      if (!val) { setDevices([]); return }
      const list: Device[] = Object.entries(val).map(([id, d]) => ({
        id,
        type: d.type ?? 'ios',
        name: d.name ?? (d.type === 'web' ? 'Browser' : 'iPhone'),
        model: d.model ?? null,
        audioOutput: d.audioOutputName ? { name: d.audioOutputName, type: d.audioOutputType ?? '' } : null,
        lastSeen: d.lastSeen ?? null,
      }))
      list.sort((a, b) => {
        if (a.type !== b.type) return a.type === 'ios' ? -1 : 1
        return (b.lastSeen ?? 0) - (a.lastSeen ?? 0)
      })
      setDevices(list)
    })
  }, [ownerId])

  // Use isPlaying from playback/ directly when available; otherwise fall back to
  // timer-based detection (pause = no playbackTime update for 3s)
  useEffect(() => {
    if (playback?.isPlaying !== undefined && playback?.isPlaying !== null) {
      setIsPaused(!playback.isPlaying)
      if (pauseTimer.current) clearTimeout(pauseTimer.current)
      return
    }
    const playbackTime = playback?.playbackTime
    if (playbackTime === undefined || playbackTime === null) return
    setIsPaused(false)
    if (pauseTimer.current) clearTimeout(pauseTimer.current)
    pauseTimer.current = setTimeout(() => setIsPaused(true), 3000)
    return () => { if (pauseTimer.current) clearTimeout(pauseTimer.current) }
  }, [playback?.isPlaying, playback?.playbackTime])

  // Keep latest Firebase snapshots in refs so effects with stable dep arrays can read fresh values.
  useEffect(() => { sessionDataRef.current = session }, [session])
  useEffect(() => { playbackDataRef.current = playback }, [playback])

  // Subscribe to MusicKit player events so we have live state whenever the web player
  // is active — regardless of whether Firebase has been synced.
  useEffect(() => {
    if (localStorage.getItem('appleMusicLinked') !== 'true') return
    let active = true
    let removeListeners = () => {}

    ensureMusicKit().then(music => {
      if (!active) return
      const m = music as any

      // MusicKit v3 exposes these directly on the instance; v2 put them under .player.
      // Try .player.X first for backward compat, fall back to top-level X for v3.
      const nowPlayingItem = () => m.player?.nowPlayingItem ?? m.nowPlayingItem ?? null
      const queue = () => m.player?.queue ?? m.queue ?? null
      const shuffleMode = () => m.player?.shuffleMode ?? m.shuffleMode ?? 0
      const repeatMode = () => m.player?.repeatMode ?? m.repeatMode ?? 0
      const playbackState = () => m.player?.playbackState ?? m.playbackState ?? 0
      const currentPlaybackTime = () => m.player?.currentPlaybackTime ?? m.currentPlaybackTime ?? 0

      // v3 passes the item in the event object; reading from the instance property
      // can race against the internal state update, so prefer the event arg.
      const refreshAll = (event?: any) => {
        if (!active) return
        const item = event?.item ?? event?.nowPlayingItem ?? nowPlayingItem()
        setMkItem(item)
        const q = queue()
        if (q) {
          setMkQueueItems(q.items ? [...q.items] : [])
          setMkQueuePos(typeof q.position === 'number' ? q.position : 0)
        }
        setMkShuffleMode(shuffleMode() === 1 ? 'songs' : 'off')
        setMkRepeatMode(repeatMode() === 1 ? 'one' : repeatMode() === 2 ? 'all' : 'none')
        setMkIsPlaying(playbackState() === 2)
        setMkTime(currentPlaybackTime())
      }

      const onStateChange = () => {
        if (!active) return
        setMkIsPlaying(playbackState() === 2)
        setMkTime(currentPlaybackTime())
      }

      // Poll every second: keeps time accurate and recovers mkItem if an event was missed.
      const ticker = setInterval(() => {
        if (!active) return
        setMkItem(nowPlayingItem())
        setMkTime(currentPlaybackTime())
        setMkIsPlaying(playbackState() === 2)
      }, 1000)

      m.addEventListener('nowPlayingItemDidChange', refreshAll)
      m.addEventListener('queueItemsDidChange', refreshAll)
      m.addEventListener('queuePositionDidChange', refreshAll)
      m.addEventListener('shuffleModeDidChange', refreshAll)
      m.addEventListener('repeatModeDidChange', refreshAll)
      m.addEventListener('playbackStateDidChange', onStateChange)

      refreshAll()

      removeListeners = () => {
        clearInterval(ticker)
        m.removeEventListener('nowPlayingItemDidChange', refreshAll)
        m.removeEventListener('queueItemsDidChange', refreshAll)
        m.removeEventListener('queuePositionDidChange', refreshAll)
        m.removeEventListener('shuffleModeDidChange', refreshAll)
        m.removeEventListener('repeatModeDidChange', refreshAll)
        m.removeEventListener('playbackStateDidChange', onStateChange)
      }
    }).catch(() => {})

    return () => { active = false; removeListeners() }
  }, [])

  // Extract artwork + accent colors from MusicKit's nowPlayingItem.
  // Tries direct item properties first (fast), then falls back to a catalog API
  // lookup because library-song nowPlayingItems often omit bgColor/textColor.
  useEffect(() => {
    if (!mkItem) { setMkArtwork(null); setMkPrimaryColor(null); setMkTextColor(null); return }
    const item = mkItem as any

    // Synchronous pass — may be incomplete for library items
    const rawUrl = item.artwork?.url ?? item.attributes?.artwork?.url
    if (rawUrl) setMkArtwork(artworkUrl(rawUrl, 600))
    const bg = item.artwork?.bgColor ?? item.attributes?.artwork?.bgColor
    if (bg) setMkPrimaryColor(`#${bg.replace(/^#/, '')}`)
    const tc = item.artwork?.textColor1 ?? item.attributes?.artwork?.textColor1
    if (tc) setMkTextColor(`#${tc.replace(/^#/, '')}`)

    // Async catalog lookup for reliable colors
    const itemId = item?.id as string | null
    if (!itemId) return
    let cancelled = false

    async function fetchCatalogColors() {
      try {
        const music = await ensureMusicKit()
        const storefront = (music as any).storefrontId ?? 'us'

        // Library IDs (i.XXXXXX) need to be resolved to their catalog counterpart
        let catalogId: string | null = itemId
        if (itemId!.startsWith('i.')) {
          const libRes = await music.api.music(
            `/v1/me/library/songs/${itemId}`,
            { include: 'catalog' } as any,
          )
          catalogId =
            (libRes.data as any)?.data?.[0]?.relationships?.catalog?.data?.[0]?.id ?? null
          if (!catalogId || cancelled) return
        }

        const res = await music.api.music(`/v1/catalog/${storefront}/songs/${catalogId}`)
        if (cancelled) return
        const a = (res.data as any)?.data?.[0]?.attributes?.artwork
        if (!a) return
        const url = artworkUrl(a.url, 600)
        if (url && !cancelled) setMkArtwork(url)
        if (a.bgColor && !cancelled) setMkPrimaryColor(`#${a.bgColor}`)
        if (a.textColor1 && !cancelled) setMkTextColor(`#${a.textColor1}`)
      } catch {}
    }

    fetchCatalogColors()
    return () => { cancelled = true }
  }, [mkItem])

  // Derive current song metadata from session/queueMeta (map keyed by song ID)
  const currentSongID: string | null = session?.currentSongID ?? null
  const queueMetaMap: Record<string, SongMeta> = session?.queueMeta ?? {}
  const currentMeta: SongMeta | undefined = currentSongID ? queueMetaMap[currentSongID] : undefined
  const title = currentMeta?.title
  const artistName = currentMeta?.artistName
  const albumTitle = currentMeta?.albumTitle

  useEffect(() => {
    if (!title) { setArtwork(null); setPrimaryColor(null); setTextColor(null); setArtworkSettled(false); return }
    setArtwork(null)
    setPrimaryColor(null)
    setTextColor(null)
    setArtworkSettled(false)
    const controller = new AbortController()

    async function fetchArtwork() {
      if (!title) return  // guard for TS: can't narrow through async closure boundary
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

  // Derive previous/upcoming from session/ (queueMeta is a map keyed by song ID)
  const queueIDs: string[] = session?.queueIDs ?? []
  const currentIndex = currentSongID ? queueIDs.indexOf(currentSongID) : -1
  const previousMeta: SongMeta[] = currentIndex > 0
    ? queueIDs.slice(0, currentIndex).map(id => ({ ...(queueMetaMap[id] ?? { title: '', artistName: '' }), id }))
    : []
  const upcomingMeta: SongMeta[] = currentIndex >= 0
    ? queueIDs.slice(currentIndex + 1).map(id => ({ ...(queueMetaMap[id] ?? { title: '', artistName: '' }), id }))
    : []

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

  // activeDevice lives in playback/ in the new schema
  const activeDevice: string | null = playback?.activeDevice ?? null
  // Browser playback is disabled for now — this tab never behaves as the active
  // playback client, even if Firebase still shows it as `activeDevice` from a
  // stale claim. This kills syncFromCloud/heartbeat/command-listener audio playback.
  const isActiveWebClient = false

  // Derive deviceID/deviceModel from the devices list using activeDevice
  const activeDeviceEntry = activeDevice ? devices.find(d => d.id === activeDevice) ?? null : null
  const deviceID = activeDevice
  const deviceModel: string | null = activeDeviceEntry?.model ?? null

  // Pause MusicKit when another device claims the active-player slot.
  useEffect(() => {
    if (wasActiveRef.current && !isActiveWebClient) {
      ensureMusicKit().then(m => m.pause()).catch(() => {})
    }
    wasActiveRef.current = isActiveWebClient
  }, [isActiveWebClient])

  // When this browser becomes the active player, load the cloud queue and seek to the
  // current position — unless playQueue() already set up local playback (playQueueActiveRef).
  // Depends on `session` so it retries automatically once Firebase data arrives if the
  // first run fired before any session data was available.
  useEffect(() => {
    if (!isActiveWebClient) {
      isActiveSyncDoneRef.current = false
      freshActivationRef.current = true
      return
    }
    if (!ownerId || localStorage.getItem('appleMusicLinked') !== 'true') return
    if (isActiveSyncDoneRef.current) return

    if (playQueueActiveRef.current) {
      playQueueActiveRef.current = false
      isActiveSyncDoneRef.current = true
      return
    }

    // Ensure session data has arrived before locking the sync — if not, the effect
    // will re-run on the next `session` update and try again.
    const sess = session  // use React state (in deps) so we see the freshest snapshot
    const pb = playbackDataRef.current  // playback not in deps; ref gives a fresh read
    const songIdOrNull: string | null = sess?.currentSongID ?? null
    const rawIds = sess?.queueIDs
    const ids: string[] = Array.isArray(rawIds)
      ? rawIds
      : (rawIds && typeof rawIds === 'object' ? Object.values(rawIds) as string[] : (songIdOrNull ? [songIdOrNull] : []))
    if (!songIdOrNull || !ids.length) return
    const songId: string = songIdOrNull

    // Lock: we have enough data, commit to this sync cycle.
    isActiveSyncDoneRef.current = true

    const isFreshActivation = freshActivationRef.current
    if (isFreshActivation) freshActivationRef.current = false

    let cancelled = false
    async function syncFromCloud() {
      const syncStart = Date.now()
      try {
        const music = await ensureMusicKit() as any
        if (cancelled) return

        const pos = Math.max(0, ids.indexOf(songId))
        await music.setQueue({ songs: ids })
        if (pos > 0) await music.changeToMediaAtIndex(pos)

        const shouldPlay: boolean = isFreshActivation || (pb?.isPlaying ?? true)
        const cloudTime: number = pb?.playbackTime ?? 0
        const cloudTimestamp: number | null = pb?.playbackTimestamp ?? null
        const seekTo = shouldPlay && cloudTimestamp
          ? cloudTime + (Date.now() - cloudTimestamp) / 1000
          : cloudTime

        // Wait at least 200 ms from when sync started so the previous device has
        // had time to process the pause command and fully yield before we play.
        const elapsed = Date.now() - syncStart
        if (elapsed < 200) await new Promise<void>(r => setTimeout(r, 200 - elapsed))
        if (cancelled) return

        if (shouldPlay) await music.play()
        else music.pause()

        if (shouldPlay && seekTo > 1) {
          await new Promise<void>(r => setTimeout(r, 300))
          if (!cancelled) {
            try {
              const m = await ensureMusicKit() as any
              await (m.player ?? m).seekToTime(seekTo)
            } catch {}
          }
        }
      } catch (e) {
        console.warn('[TrackSense] syncFromCloud error:', e)
      }
    }
    syncFromCloud()
    return () => { cancelled = true }
  // `session` in deps: re-runs if the first fire had no session data yet
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActiveWebClient, ownerId, session])

  // Heartbeat: while active, write local playback state to Firebase every 500 ms.
  useEffect(() => {
    if (!isActiveWebClient || !ownerId) return
    const pbRef = ref(database, `users/${ownerId}/playback`)
    const id = setInterval(async () => {
      try {
        const m = await ensureMusicKit() as any
        const time: number = m.player?.currentPlaybackTime ?? m.currentPlaybackTime ?? 0
        const playing: boolean = (m.player?.playbackState ?? m.playbackState ?? 0) === 2
        await update(pbRef, { playbackTime: time, playbackTimestamp: serverTimestamp(), isPlaying: playing })
      } catch {}
    }, 500)
    return () => clearInterval(id)
  }, [isActiveWebClient, ownerId])

  // Command listener: while active, execute transport commands from any controller device.
  useEffect(() => {
    if (!isActiveWebClient || !ownerId) return
    const cmdRef = ref(database, `users/${ownerId}/command`)
    return onValue(cmdRef, async snapshot => {
      const val = snapshot.val() as { action: string; issuedAt?: number; issuerID?: string } | null
      if (!val?.action) return
      if (val.issuedAt && Date.now() - val.issuedAt > 10_000) return
      if (val.issuerID === myDeviceId) return
      await set(cmdRef, null)
      try {
        const music = await ensureMusicKit() as any
        if (val.action === 'play') await music.play()
        else if (val.action === 'pause') music.pause()
        else if (val.action === 'skipNext') await music.skipToNextItem()
        else if (val.action === 'skipPrevious') await music.skipToPreviousItem()
        else if (val.action === 'toggleShuffle') {
          const t = music.player ?? music
          t.shuffleMode = t.shuffleMode === 1 ? 0 : 1
        } else if (val.action === 'cycleRepeat') {
          const t = music.player ?? music
          t.repeatMode = t.repeatMode === 0 ? 2 : t.repeatMode === 2 ? 1 : 0
        }
      } catch (e) {
        console.warn('[TrackSense] remote command error:', e)
      }
    })
  }, [isActiveWebClient, ownerId, myDeviceId])

  // Session writers: while active, push MusicKit queue state back to Firebase so other
  // devices know what's playing (iOS uses this while yielded to prepare for reclaim).
  useEffect(() => {
    if (!isActiveWebClient || !ownerId || !mkItem) return
    const { id } = mkItemToMeta(mkItem as any)
    if (!id) return
    set(ref(database, `users/${ownerId}/session/currentSongID`), id).catch(() => {})
  }, [isActiveWebClient, ownerId, mkItem])

  useEffect(() => {
    if (!isActiveWebClient || !ownerId || !mkQueueItems.length) return
    const ids = (mkQueueItems as any[]).map(qi => qi.id ?? '')
    const queueMeta: Record<string, object> = {}
    for (const qi of mkQueueItems as any[]) {
      const { id, title, artistName, durationSeconds } = mkItemToMeta(qi)
      if (id) queueMeta[id] = { title, artistName, durationSeconds }
    }
    update(ref(database, `users/${ownerId}/session`), { queueIDs: ids, queueMeta }).catch(() => {})
  }, [isActiveWebClient, ownerId, mkQueueItems])

  useEffect(() => {
    if (!isActiveWebClient || !ownerId) return
    update(ref(database, `users/${ownerId}/session`), {
      shuffleMode: mkShuffleMode,
      repeatMode: mkRepeatMode,
    }).catch(() => {})
  }, [isActiveWebClient, ownerId, mkShuffleMode, mkRepeatMode])

  // Web is the active MusicKit player only when Apple Music is linked AND this browser
  // claimed active. isActiveWebClient is hardcoded false above, so this is always false too.
  const isMusicKitActive = localStorage.getItem('appleMusicLinked') === 'true' && isActiveWebClient

  const playQueue = useCallback(async (_options: { songs?: string[]; playlist?: string; album?: string; startPosition?: number }) => {
    // Browser playback is disabled for now.
  }, [])

  const claimPlayback = useCallback(async () => {
    // Browser playback is disabled for now — never claim the active device.
  }, [])

  const togglePlayPause = useCallback(async () => {
    if (isMusicKitActive) {
      try {
        const m = await ensureMusicKit()
        if (mkIsPlaying) { m.pause() } else { await m.play() }
      } catch {}
      return
    }
    if (!ownerId || !session) return
    await set(ref(database, `users/${ownerId}/command`), {
      action: isPaused ? 'play' : 'pause',
      issuedAt: Date.now(),
      issuerID: myDeviceId,
    })
  }, [isMusicKitActive, mkIsPlaying, ownerId, session, isPaused, myDeviceId])

  const skipNext = useCallback(async () => {
    if (isMusicKitActive) {
      try { await (await ensureMusicKit() as any).skipToNextItem() } catch {}
      return
    }
    if (!ownerId || !session) return
    await set(ref(database, `users/${ownerId}/command`), {
      action: 'skipNext',
      issuedAt: Date.now(),
      issuerID: myDeviceId,
    })
  }, [isMusicKitActive, ownerId, session, myDeviceId])

  const skipPrevious = useCallback(async () => {
    if (isMusicKitActive) {
      try { await (await ensureMusicKit() as any).skipToPreviousItem() } catch {}
      return
    }
    if (!ownerId || !session) return
    await set(ref(database, `users/${ownerId}/command`), {
      action: 'skipPrevious',
      issuedAt: Date.now(),
      issuerID: myDeviceId,
    })
  }, [isMusicKitActive, ownerId, session, myDeviceId])

  const toggleShuffle = useCallback(async () => {
    if (isMusicKitActive) {
      try {
        const m = await ensureMusicKit() as any
        // v3: on instance directly; v2: on .player
        const target = m.player ?? m
        target.shuffleMode = target.shuffleMode === 1 ? 0 : 1
      } catch {}
      return
    }
    if (!ownerId || !session) return
    await set(ref(database, `users/${ownerId}/command`), {
      action: 'toggleShuffle',
      issuedAt: Date.now(),
      issuerID: myDeviceId,
    })
  }, [isMusicKitActive, ownerId, session, myDeviceId])

  const cycleRepeat = useCallback(async () => {
    if (isMusicKitActive) {
      try {
        const m = await ensureMusicKit() as any
        const target = m.player ?? m
        target.repeatMode = target.repeatMode === 0 ? 2 : target.repeatMode === 2 ? 1 : 0
      } catch {}
      return
    }
    if (!ownerId || !session) return
    await set(ref(database, `users/${ownerId}/command`), {
      action: 'cycleRepeat',
      issuedAt: Date.now(),
      issuerID: myDeviceId,
    })
  }, [isMusicKitActive, ownerId, session, myDeviceId])

  // Web is the active player — always use MusicKit (local) state.
  // Do not fall back to Firebase/iOS state even while mkItem is still loading.
  if (isMusicKitActive) {
    const { title: mkTitle, artistName: mkArtist, durationSeconds: mkDur, id: mkId } = mkItem
      ? mkItemToMeta(mkItem)
      : { title: '', artistName: '', durationSeconds: 0, id: null as string | null }
    const mkPrev: SongMeta[] = mkQueueItems.slice(0, mkQueuePos).map((qi: any) => {
      const m = mkItemToMeta(qi); return { id: m.id ?? undefined, title: m.title, artistName: m.artistName }
    })
    const mkNext: SongMeta[] = mkQueueItems.slice(mkQueuePos + 1).map((qi: any) => {
      const m = mkItemToMeta(qi); return { id: m.id ?? undefined, title: m.title, artistName: m.artistName, artwork: null }
    })
    return {
      loading: false,
      currentSong: mkTitle ? { title: mkTitle, artistName: mkArtist, durationSeconds: mkDur } : null,
      previous: mkPrev,
      upcoming: mkNext,
      artwork: mkArtwork,
      artworkDataUrl: null,
      primaryColor: mkPrimaryColor,
      textColor: mkTextColor,
      isPaused: !mkIsPlaying,
      playbackTime: mkTime,
      playbackTimestamp: null,
      shuffleMode: mkShuffleMode,
      repeatMode: mkRepeatMode,
      deviceID: myDeviceId,
      deviceModel: null,
      audioOutput: playback?.audioOutput ?? null,
      activeDevice,
      myDeviceId,
      isActiveWebClient,
      currentSongID: mkId,
      queueIDs: mkQueueItems.map((qi: any) => qi.id ?? ''),
      devices,
      claimPlayback,
      togglePlayPause,
      skipNext,
      skipPrevious,
      toggleShuffle,
      cycleRepeat,
      playQueue,
    }
  }

  // Firebase state: iOS is playing, web is not active, or web is active but still syncing.
  return {
    loading,
    currentSong: currentMeta
      ? { title: title ?? '', artistName: artistName ?? '', durationSeconds: currentMeta.durationSeconds ?? 0 }
      : null,
    previous: previousMeta,
    upcoming: upcomingWithArtwork,
    artwork,
    artworkDataUrl,
    primaryColor,
    textColor,
    isPaused,
    playbackTime: playback?.playbackTime ?? 0,
    playbackTimestamp: playback?.playbackTimestamp ?? null,
    shuffleMode: session?.shuffleMode ?? "off",
    repeatMode: session?.repeatMode ?? "none",
    deviceID,
    deviceModel,
    audioOutput: playback?.audioOutput ?? null,
    activeDevice,
    myDeviceId,
    isActiveWebClient,
    currentSongID: currentSongID ?? null,
    queueIDs,
    devices,
    claimPlayback,
    togglePlayPause,
    skipNext,
    skipPrevious,
    toggleShuffle,
    cycleRepeat,
    playQueue,
  }
}
