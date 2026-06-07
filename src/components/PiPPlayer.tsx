import { useEffect, useRef } from 'react'
import logoImg from '../assets/logo.png'
import { SkipBackIcon, SkipForwardIcon, PlayIcon, PauseIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon } from './ui/PlaybackIcons'
import { AudioOutputIcon } from './ui/AudioOutputIcon'
import type { AudioOutput } from './useQueueData'
import { Marquee } from './MiniPlayer'

function hexToRgba(hex: string | null, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function fmt(s: number) {
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

function AnimatedProgress({ playbackTime, isPaused, duration, color }: {
  playbackTime: number; isPaused: boolean; duration: number; color: string
}) {
  const fillRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const elapsedRef = useRef<HTMLSpanElement>(null)
  const remainingRef = useRef<HTMLSpanElement>(null)
  const ptRef = useRef(playbackTime)
  ptRef.current = playbackTime
  const pausedRef = useRef(isPaused)
  pausedRef.current = isPaused

  useEffect(() => {
    let raf: number
    let baseTime = ptRef.current
    let baseStamp = performance.now()
    let lastPt = baseTime
    const tick = () => {
      const cur = ptRef.current
      if (cur !== lastPt) { baseTime = cur; baseStamp = performance.now(); lastPt = cur }
      const t = pausedRef.current ? baseTime : baseTime + (performance.now() - baseStamp) / 1000
      const pct = duration > 0 ? Math.min((t / duration) * 100, 100) : 0
      if (fillRef.current) fillRef.current.style.width = `${pct}%`
      if (dotRef.current) {
        dotRef.current.style.left = `calc(${pct}% - 6px)`
        dotRef.current.style.display = pct > 0 ? 'block' : 'none'
      }
      if (elapsedRef.current) elapsedRef.current.textContent = fmt(t)
      if (remainingRef.current) remainingRef.current.textContent = `-${fmt(Math.max(0, duration - t))}`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [duration])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 6px', flexShrink: 0, cursor: 'not-allowed' }}>
      <span ref={elapsedRef} style={{ fontSize: 11, fontWeight: 700, color, letterSpacing: '-0.01em', flexShrink: 0, fontFamily: "'Montserrat',system-ui,sans-serif", width: 22, lineHeight: 1 }}>0:00</span>
      <div style={{ flex: 1, height: 7, background: 'rgba(255,255,255,0.25)', borderRadius: 9999, position: 'relative' }}>
        <div ref={fillRef} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '0%', background: color, borderRadius: 9999 }} />
        <div ref={dotRef} style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 11, height: 11, borderRadius: 9999, background: color, display: 'none' }} />
      </div>
      <span ref={remainingRef} style={{ fontSize: 11, fontWeight: 700, color, letterSpacing: '-0.01em', flexShrink: 0, fontFamily: "'Montserrat',system-ui,sans-serif", width: 28, textAlign: 'right', lineHeight: 1 }}>-0:00</span>
    </div>
  )
}

export function PiPPlayer({
  title, artistName, artwork, playbackTime, isPaused, duration, primaryColor, textColor, shuffleMode = 'off', repeatMode = 'none', onTogglePlayPause, onSkipNext, onSkipPrevious, onToggleShuffle, onCycleRepeat, audioOutput, deviceModel, deviceID,
}: {
  title: string; artistName: string; artwork: string | null
  playbackTime: number; isPaused: boolean; duration: number
  primaryColor: string | null; textColor: string | null
  shuffleMode?: 'songs' | 'off'; repeatMode?: 'none' | 'one' | 'all'
  onTogglePlayPause?: () => void
  onSkipNext?: () => void
  onSkipPrevious?: () => void
  onToggleShuffle?: () => void
  onCycleRepeat?: () => void
  audioOutput?: AudioOutput | null
  deviceModel?: string | null
  deviceID?: string | null
}) {
  const accent = textColor ?? '#E8E4FF'
  const bg = primaryColor ?? '#151420'

  const artworkSize = 52

  return (
    <div style={{
      position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      padding: '12px 20px 14px', height: '100%', overflow: 'hidden',
      background: bg,
    }}>

      {/* Top row: artwork + song info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0}}>
        {artwork
          ? <img src={artwork} alt="" style={{ width: artworkSize, height: artworkSize, borderRadius: 6, objectFit: 'cover', flexShrink: 0, boxShadow: '0 0 0 1px rgba(255,255,255,0.25)' }} />
          : <div style={{ width: artworkSize, height: artworkSize, borderRadius: 6, background: '#211F35', flexShrink: 0 }} />
        }
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
            <AudioOutputIcon audioOutput={audioOutput} size={11} style={{ color: hexToRgba(accent, 0.6), flexShrink: 0 }} />
            <span style={{ fontSize: 10, fontWeight: 700, color: hexToRgba(accent, 0.6), letterSpacing: '-0.01em', fontFamily: "'Montserrat',system-ui,sans-serif", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {audioOutput?.name ?? deviceModel ?? deviceID ?? 'Unknown Device'}
            </span>
            {deviceModel && deviceModel !== audioOutput?.name && (
              <span style={{ fontSize: 10, fontWeight: 300, color: hexToRgba(accent, 0.4), letterSpacing: '-0.01em', fontFamily: "'Montserrat',system-ui,sans-serif", flexShrink: 0 }}>· {deviceModel}</span>
            )}
          </div>
          <Marquee text={title} className="text-sm font-bold leading-snug tracking-tight" paused={isPaused} style={{ color: accent }} gapPx={48} />
          <Marquee text={artistName} className="text-xs font-medium tracking-tight" paused={isPaused} style={{ color: hexToRgba(accent, 0.6) }} gapPx={48} />
        </div>
      </div>

      <AnimatedProgress playbackTime={playbackTime} isPaused={isPaused} duration={duration} color={accent} />

      <img src={logoImg} alt="TrackSense.fm" style={{ position: 'absolute', top: 12, right: 16, width: 20, height: 20, opacity: 1, objectFit: 'contain' }} />

      {/* Controls row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: accent, marginTop: 5, marginBottom: 4, paddingLeft: 8, paddingRight: 8 }}>
        {/* Shuffle */}
        {onToggleShuffle ? (
          <button onClick={onToggleShuffle} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 9999, padding: '3px 6px', cursor: 'pointer', color: accent, ...(shuffleMode === 'songs' ? { background: hexToRgba(accent, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(accent, 0.35)}` } : {}) }} aria-label="Toggle shuffle">
            <ShuffleIcon size={20} style={{ opacity: shuffleMode === 'songs' ? 1 : 0.4 }} />
          </button>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 9999, padding: '3px 6px', ...(shuffleMode === 'songs' ? { background: hexToRgba(accent, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(accent, 0.35)}` } : {}) }}>
            <ShuffleIcon size={20} style={{ opacity: shuffleMode === 'songs' ? 1 : 0.4 }} />
          </span>
        )}

        {/* Central playback controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          {onSkipPrevious ? (
            <button onClick={onSkipPrevious} style={{ display: 'inline-flex', cursor: 'pointer', color: accent }} aria-label="Skip back">
              <SkipBackIcon size={22} />
            </button>
          ) : (
            <SkipBackIcon size={22} style={{ opacity: 0.4 }} />
          )}
          {onTogglePlayPause ? (
            <button
              onClick={onTogglePlayPause}
              style={{ display: 'inline-flex', cursor: 'pointer', color: accent }}
              aria-label={isPaused ? 'Play' : 'Pause'}
            >
              {isPaused ? <PlayIcon size={28} /> : <PauseIcon size={28} />}
            </button>
          ) : (
            isPaused ? <PlayIcon size={28} style={{ opacity: 0.4 }} /> : <PauseIcon size={28} style={{ opacity: 0.4 }} />
          )}
          {onSkipNext ? (
            <button onClick={onSkipNext} style={{ display: 'inline-flex', cursor: 'pointer', color: accent }} aria-label="Skip forward">
              <SkipForwardIcon size={22} />
            </button>
          ) : (
            <SkipForwardIcon size={22} style={{ opacity: 0.4 }} />
          )}
        </div>

        {/* Repeat */}
        {onCycleRepeat ? (
          <button onClick={onCycleRepeat} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 9999, padding: '3px 6px', cursor: 'pointer', color: accent, ...(repeatMode !== 'none' ? { background: hexToRgba(accent, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(accent, 0.35)}` } : {}) }} aria-label="Cycle repeat">
            {repeatMode === 'one' ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} style={{ opacity: repeatMode === 'all' ? 1 : 0.4 }} />}
          </button>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 9999, padding: '3px 6px', ...(repeatMode !== 'none' ? { background: hexToRgba(accent, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(accent, 0.35)}` } : {}) }}>
            {repeatMode === 'one' ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} style={{ opacity: repeatMode === 'all' ? 1 : 0.4 }} />}
          </span>
        )}
      </div>
    </div>
  )
}
