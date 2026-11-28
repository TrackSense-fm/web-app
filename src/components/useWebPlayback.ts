import { useEffect, useRef } from 'react'
import { ref as dbRef, update, set, onValue, serverTimestamp } from 'firebase/database'
import { database } from '../firebase'
import { ensureMusicKit } from '../lib/musickit'

export interface WebPlaybackProps {
  ownerId: string
  isActive: boolean
  currentSongID: string | null
  playbackTime: number
  playbackTimestamp: number | null
  isPlaying: boolean
  queueIDs: string[]
  myDeviceId: string
}

// Drives MusicKit JS playback when this web client is the active device.
// Syncs queue position on activation and writes playback state back to Firebase every 500ms.
export function useWebPlayback({
  ownerId,
  isActive,
  currentSongID,
  playbackTime,
  playbackTimestamp,
  isPlaying,
  queueIDs,
  myDeviceId: _myDeviceId,
}: WebPlaybackProps) {
  const activeSongRef = useRef<string | null>(null)
  // true initially and whenever isActive goes false — marks the next activation as "fresh"
  // so we force-play regardless of the stale isPlaying:false iOS wrote when it paused.
  // Committed inside sync() AFTER the cancelled-check so React StrictMode's discarded
  // first run doesn't consume the flag before the real run gets to use it.
  const freshActivationRef = useRef(true)

  useEffect(() => {
    if (!isActive) {
      ensureMusicKit().then(music => music.pause()).catch(() => {})
      activeSongRef.current = null
      freshActivationRef.current = true  // reset so next activation force-plays
      return
    }

    if (!currentSongID) return

    let cancelled = false
    let intervalId: ReturnType<typeof setInterval> | null = null

    async function sync() {
      // Declare outside try so values are accessible for the deferred seek below.
      let shouldPlay = false
      let seekTo = 0

      try {
        const music = await ensureMusicKit()
        if (cancelled) return

        // Read and commit the fresh-activation flag here — after the cancelled check
        // so StrictMode's discarded first run never clears it.
        const isFreshActivation = freshActivationRef.current
        if (isFreshActivation) freshActivationRef.current = false

        if (activeSongRef.current !== currentSongID) {
          const ids = queueIDs.length ? queueIDs : [currentSongID!]
          const startPosition = Math.max(0, ids.indexOf(currentSongID!))
          await music.setQueue({ songs: ids, startPosition })
          activeSongRef.current = currentSongID
        }

        // On fresh activation always play — iOS wrote isPlaying:false when it paused
        // so we can't trust that flag at the moment of handoff.
        shouldPlay = isFreshActivation || isPlaying
        seekTo = shouldPlay && playbackTimestamp
          ? playbackTime + (Date.now() - playbackTimestamp) / 1000
          : playbackTime

        if (shouldPlay) {
          await music.play()
        } else {
          music.pause()
        }
      } catch (e) {
        console.warn('[TrackSense] useWebPlayback error:', e)
        return
      }

      if (cancelled) return

      // Start heartbeat AFTER play() succeeds but BEFORE the seek.
      // seekToTime can throw before the audio engine is ready — keeping it out of
      // the critical path ensures the interval always starts when music is active.
      const playbackPath = dbRef(database, `users/${ownerId}/playback`)
      intervalId = setInterval(async () => {
        try {
          const m = await ensureMusicKit()
          await update(playbackPath, {
            playbackTime: m.player.currentPlaybackTime,
            playbackTimestamp: serverTimestamp(),
            isPlaying: m.player.playbackState === 2,
          })
        } catch {}
      }, 500)

      // Seek to the correct in-song position. MusicKit JS needs ~300ms after play()
      // before seekToTime is reliable — doing it immediately silently starts from 0.
      if (shouldPlay && seekTo > 1) {
        await new Promise<void>(resolve => setTimeout(resolve, 300))
        if (!cancelled) {
          try {
            const m = await ensureMusicKit()
            await m.player.seekToTime(seekTo)
          } catch {}
        }
      }
    }

    sync()

    return () => {
      cancelled = true
      if (intervalId !== null) clearInterval(intervalId)
    }
  }, [isActive, currentSongID, isPlaying])

  // When this browser is the active device, handle transport commands from any controller
  // (including iOS when it's acting as a controller sending to the web active player).
  useEffect(() => {
    if (!isActive || !ownerId) return
    const cmdRef = dbRef(database, `users/${ownerId}/command`)
    return onValue(cmdRef, async snapshot => {
      const val = snapshot.val() as { action: string; issuedAt?: number; issuerID?: string } | null
      if (!val?.action) return
      if (val.issuedAt && Date.now() - val.issuedAt > 10_000) return
      // Clear immediately so it doesn't re-fire on reconnect
      await set(cmdRef, null)
      try {
        const music = await ensureMusicKit()
        const action = val.action
        if (action === 'play') {
          await music.play()
        } else if (action === 'pause') {
          music.pause()
        } else if (action === 'skipNext') {
          await (music as any).skipToNextItem()
        } else if (action === 'skipPrevious') {
          await (music as any).skipToPreviousItem()
        } else if (action === 'toggleShuffle') {
          const p = music.player as any
          p.shuffleMode = p.shuffleMode === 1 ? 0 : 1
        } else if (action === 'cycleRepeat') {
          const p = music.player as any
          p.repeatMode = p.repeatMode === 0 ? 2 : p.repeatMode === 2 ? 1 : 0
        }
      } catch (e) {
        console.warn('[TrackSense] command error:', e)
      }
    })
  }, [isActive, ownerId])
}
