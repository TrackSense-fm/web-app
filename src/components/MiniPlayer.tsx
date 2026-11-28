import React, { useEffect, useRef, useState } from "react";
import type { AudioOutput } from "./useQueueData";
import { AudioOutputIcon } from "./ui/AudioOutputIcon";
import { SkipBackIcon, SkipForwardIcon, PlayIcon, PauseIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon, QueueIcon } from "./ui/PlaybackIcons";

function hexToRgba(hex: string | null, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

// Background is ~#151420 at full opacity — luminance ≈ 0.005
const BG_LUMINANCE = 0.005

function contrastRatio(lum1: number, lum2: number): number {
  return (Math.max(lum1, lum2) + 0.05) / (Math.min(lum1, lum2) + 0.05)
}

// Device bar bg = primaryColor @ 0.5 alpha over the miniplayer base (#1C1A2C)
function getDeviceBarTextColor(primaryColor: string | null | undefined, textColor: string | null | undefined): string {
  const [bgR, bgG, bgB] = [28, 26, 44]
  let barR = bgR, barG = bgG, barB = bgB
  if (primaryColor?.startsWith('#') && primaryColor.length >= 7) {
    const pr = parseInt(primaryColor.slice(1, 3), 16)
    const pg = parseInt(primaryColor.slice(3, 5), 16)
    const pb = parseInt(primaryColor.slice(5, 7), 16)
    barR = Math.round(pr * 0.5 + bgR * 0.5)
    barG = Math.round(pg * 0.5 + bgG * 0.5)
    barB = Math.round(pb * 0.5 + bgB * 0.5)
  }
  const barLum = relativeLuminance(barR, barG, barB)

  if (textColor?.startsWith('#') && textColor.length >= 7) {
    const tr = parseInt(textColor.slice(1, 3), 16)
    const tg = parseInt(textColor.slice(3, 5), 16)
    const tb = parseInt(textColor.slice(5, 7), 16)
    if (contrastRatio(relativeLuminance(tr, tg, tb), barLum) >= 3.5) return textColor
  }

  return contrastRatio(1, barLum) >= contrastRatio(0.01, barLum) ? '#ffffff' : 'rgba(0,0,0,0.8)'
}

function getForeground(hex: string | null): { primary: string; secondary: string; muted: string } {
  if (!hex) return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.6)', muted: 'rgba(255,255,255,0.25)' }
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  const lum = relativeLuminance(r, g, b)
  const contrast = (lum + 0.05) / (BG_LUMINANCE + 0.05)
  if (contrast >= 4.5) {
    // Primary color itself is legible — use it for text
    return { primary: hex, secondary: hexToRgba(hex, 0.65), muted: hexToRgba(hex, 0.25) }
  }
  // Not enough contrast — fall back to white
  return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.6)', muted: 'rgba(255,255,255,0.25)' }
}

export function Marquee({ text, className, paused, style, gapPx }: { text: string; className?: string; paused?: boolean; style?: React.CSSProperties; gapPx?: number }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const [overflows, setOverflows] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    const measure = measureRef.current
    if (!container || !measure) return
    const check = () => setOverflows(measure.offsetWidth > container.offsetWidth)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(container)
    return () => ro.disconnect()
  }, [text])

  const duration = Math.max(7, text.length * 0.35 + 2)

  return (
    <div ref={containerRef} className="overflow-hidden relative" style={{ display: 'flex' }}>
      <span
        ref={measureRef}
        className={`absolute whitespace-nowrap invisible pointer-events-none ${className ?? ''}`}
        aria-hidden="true"
      >
        {text}
      </span>

      {overflows ? (
        <div
          className={`whitespace-nowrap inline-block ${className ?? ''}`}
          style={{
            animation: `marquee ${duration}s linear infinite`,
            animationPlayState: paused ? 'paused' : 'running',
            verticalAlign: 'top',
            ...style,
          }}
        >
          <span style={{ paddingRight: gapPx ?? 56 }}>{text}</span>
          <span style={{ paddingRight: gapPx ?? 56 }}>{text}</span>
        </div>
      ) : (
        <span className={`block truncate ${className ?? ''}`} style={style}>{text}</span>
      )}
    </div>
  )
}

function ProgressBar({ playbackTimeRef, isPausedRef, duration, className, color, muted }: {
  playbackTimeRef: React.RefObject<number>;
  isPausedRef: React.RefObject<boolean>;
  duration: number;
  className?: string;
  color?: string;
  muted?: string;
}) {
  const fillRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const fill = color ?? 'white'
  const track = muted ?? 'rgba(255,255,255,0.07)'

  useEffect(() => {
    let raf: number
    let baseTime = playbackTimeRef.current ?? 0
    let baseStamp = performance.now()
    let lastPlaybackTime = baseTime

    const tick = () => {
      const currentPlaybackTime = playbackTimeRef.current ?? 0
      if (currentPlaybackTime !== lastPlaybackTime) {
        baseTime = currentPlaybackTime
        baseStamp = performance.now()
        lastPlaybackTime = currentPlaybackTime
      }

      const t = isPausedRef.current
        ? baseTime
        : baseTime + (performance.now() - baseStamp) / 1000

      const pct = duration > 0 ? Math.min((t / duration) * 100, 100) : 0
      if (fillRef.current) fillRef.current.style.width = `${pct}%`
      if (dotRef.current) {
        dotRef.current.style.left = `calc(${pct}% - 4px)`
        dotRef.current.style.display = pct > 1 ? 'block' : 'none'
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [duration])

  return (
    <div className={className}>
      <div className="relative h-[2px] w-full rounded-full" style={{ background: track }}>
        <div ref={fillRef} className="absolute inset-y-0 left-0 rounded-full" style={{ width: '0%', background: fill }} />
        <div ref={dotRef} className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full" style={{ display: 'none', background: fill }} />
      </div>
    </div>
  )
}

export type MiniPlayerProps = {
  title: string;
  artistName: string;
  playbackTime: number;
  duration: number;
  artwork: string | null;
  primaryColor?: string | null;
  textColor?: string | null;
  isPaused: boolean;
  showQueue: boolean;
  onToggleQueue: () => void;
  onTogglePlayPause?: () => void;
  onSkipNext?: () => void;
  onSkipPrevious?: () => void;
  onToggleShuffle?: () => void;
  onCycleRepeat?: () => void;
  onExpand?: () => void;
  onPiP?: () => void;
  onDevices?: () => void;
  deviceID?: string | null;
  deviceModel?: string | null;
  audioOutput?: AudioOutput | null;
  shuffleMode?: "songs" | "off";
  repeatMode?: "none" | "one" | "all";
}

export const MiniPlayer = React.memo(function MiniPlayer({
  title,
  artistName,
  playbackTime,
  duration,
  artwork,
  primaryColor,
  textColor,
  isPaused,
  showQueue,
  onToggleQueue,
  onTogglePlayPause,
  onSkipNext,
  onSkipPrevious,
  onToggleShuffle,
  onCycleRepeat,
  onExpand,
  onPiP,
  onDevices,
  deviceID,
  deviceModel,
  audioOutput,
  shuffleMode = "off",
  repeatMode = "none",
}: MiniPlayerProps) {
  const fg = getForeground(primaryColor ?? null)
  const deviceBarTextColor = getDeviceBarTextColor(primaryColor, textColor)

  const playbackTimeRef = useRef(playbackTime)
  playbackTimeRef.current = playbackTime
  const isPausedRef = useRef(isPaused)
  isPausedRef.current = isPaused

  return (
    <div
      className="relative rounded-2xl overflow-hidden w-full"
      style={{ border: `1px solid ${primaryColor ? hexToRgba(primaryColor, 0.65) : '#2E2B46'}`, cursor: onExpand ? 'pointer' : 'default', background: 'rgba(28,26,44,0.97)', boxShadow: '0 8px 32px rgba(0,0,0,0.6), 0 2px 8px rgba(0,0,0,0.4)' }}
      onClick={onExpand}
    >
      <div className="absolute inset-0 transition-colors duration-700" style={{ background: hexToRgba(primaryColor ?? null, 0.13) }} />

      <div className="relative px-0 pt-0 pb-0 flex flex-col gap-2">
        {/* Device name */}
        <div className="px-4 py-1"
          style={{ background: `${hexToRgba(primaryColor ?? null, 0.5)}`}} >
          <p className="text-xs flex items-center gap-1.5" style={{ color: deviceBarTextColor }}>
            <span>Playing on <span className="font-bold">{audioOutput?.name ?? deviceModel ?? deviceID ?? 'Unknown Device'}</span></span>
            {deviceModel && deviceModel !== audioOutput?.name ? <span className="font-light opacity-80"> · {deviceModel}</span> : null}
          </p>
        </div>
        {/* Top row: artwork + title/artist + queue toggle */}
        <div className="flex items-center gap-3.5 px-4">
          {artwork ? (
            <img
              src={artwork}
              alt=""
              className="w-8 h-8 rounded-full object-cover flex-shrink-0"
              style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.7)' }}
            />
          ) : (
            <div className="w-8 h-8 rounded-full flex-shrink-0" style={{ background: '#1E1C31' }} />
          )}

          <div className="flex-1 min-w-0">
            <Marquee text={title} className="text-sm font-bold leading-snug tracking-tight" paused={isPaused} style={{ color: fg.primary }} />
            <Marquee text={artistName} className="text-xs font-light tracking-tight" paused={isPaused} style={{ color: fg.secondary }} />
          </div>

          {/* Player controls */}
          <div className="flex-shrink-0 flex items-center gap-5 cursor-not-allowed" style={{ color: fg.primary }}>
            {onToggleShuffle ? (
              <button onClick={e => { e.stopPropagation(); onToggleShuffle() }} className="inline-flex items-center justify-center rounded-full px-2 py-1 -mr-1 cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" style={shuffleMode === "songs" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}} aria-label="Toggle shuffle">
                <ShuffleIcon size={14} style={{ opacity: shuffleMode === "songs" ? 1 : 0.3 }} />
              </button>
            ) : (
              <span className="inline-flex items-center justify-center rounded-full px-2 py-1 -mr-1" style={shuffleMode === "songs" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}}>
                <ShuffleIcon size={14} style={{ opacity: shuffleMode === "songs" ? 1 : 0.3 }} />
              </span>
            )}
            {onSkipPrevious ? (
              <button onClick={e => { e.stopPropagation(); onSkipPrevious() }} className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" aria-label="Skip back">
                <SkipBackIcon size={16} />
              </button>
            ) : (
              <SkipBackIcon size={16} style={{ opacity: 0.3 }} />
            )}
            {onTogglePlayPause ? (
              <button
                onClick={e => { e.stopPropagation(); onTogglePlayPause() }}
                className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60"
                aria-label={isPaused ? "Play" : "Pause"}
              >
                {isPaused ? <PlayIcon size={18} /> : <PauseIcon size={18} />}
              </button>
            ) : (
              isPaused ? <PlayIcon size={18} style={{ opacity: 0.3 }} /> : <PauseIcon size={18} style={{ opacity: 0.3 }} />
            )}
            {onSkipNext ? (
              <button onClick={e => { e.stopPropagation(); onSkipNext() }} className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" aria-label="Skip forward">
                <SkipForwardIcon size={16} />
              </button>
            ) : (
              <SkipForwardIcon size={16} style={{ opacity: 0.3 }} />
            )}
            {onCycleRepeat ? (
              <button onClick={e => { e.stopPropagation(); onCycleRepeat() }} className="inline-flex items-center justify-center rounded-full px-2 py-1 -ml-1 cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" style={repeatMode !== "none" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}} aria-label="Cycle repeat">
                {repeatMode === "one" ? <RepeatOneIcon size={14} /> : <RepeatIcon size={14} style={{ opacity: repeatMode === "all" ? 1 : 0.3 }} />}
              </button>
            ) : (
              <span className="inline-flex items-center justify-center rounded-full px-2 py-1 -ml-1" style={repeatMode !== "none" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}}>
                {repeatMode === "one" ? <RepeatOneIcon size={14} /> : <RepeatIcon size={14} style={{ opacity: repeatMode === "all" ? 1 : 0.3 }} />}
              </span>
            )}
          </div>

          <button
            onClick={onDevices ? e => { e.stopPropagation(); onDevices() } : undefined}
            disabled={!onDevices}
            className={`ml-2 flex-shrink-0 inline-flex items-center justify-center transition-opacity duration-150 ${onDevices ? 'cursor-pointer hover:opacity-80 active:opacity-60' : 'cursor-not-allowed opacity-40'}`}
          >
            <AudioOutputIcon audioOutput={audioOutput} size={26} style={{ color: fg.primary }} />
          </button>

          <button
            onClick={e => { e.stopPropagation(); onToggleQueue() }}
            className="flex-shrink-0 inline-flex items-center justify-center p-1.5 rounded-lg transition-all duration-200 cursor-pointer ml-0.5"
            style={{
              color: showQueue ? fg.primary : fg.primary,
              background: showQueue ? 'rgba(255,255,255,0.08)' : 'transparent',
            }}
            aria-label={showQueue ? 'Hide queue' : 'Show queue'}
          >
            <QueueIcon size={18} />
          </button>

          {onPiP && (
            <button
              onClick={e => { e.stopPropagation(); onPiP() }}
              className="flex-shrink-0 inline-flex items-center justify-center p-1.5 rounded-lg transition-all duration-200 cursor-pointer"
              style={{ color: fg.primary, opacity: 0.7 }}
              aria-label="Open mini player"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="1" y="3" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                <rect x="8.5" y="7.5" width="6" height="4.5" rx="1" fill="currentColor" />
              </svg>
            </button>
          )}
        </div>

        {/* Progress bar — full width at bottom */}
        <ProgressBar playbackTimeRef={playbackTimeRef} isPausedRef={isPausedRef} duration={duration} className="-mx-4 cursor-not-allowed" color={fg.primary} muted={fg.muted} />

      </div>
    </div>
  );
}, (prev, next) =>
  prev.title === next.title &&
  prev.artistName === next.artistName &&
  prev.artwork === next.artwork &&
  prev.primaryColor === next.primaryColor &&
  prev.textColor === next.textColor &&
  prev.isPaused === next.isPaused &&
  prev.showQueue === next.showQueue &&
  prev.duration === next.duration &&
  prev.deviceID === next.deviceID &&
  prev.deviceModel === next.deviceModel &&
  prev.audioOutput === next.audioOutput &&
  prev.shuffleMode === next.shuffleMode &&
  prev.repeatMode === next.repeatMode &&
  prev.onPiP === next.onPiP &&
  prev.onDevices === next.onDevices &&
  prev.onTogglePlayPause === next.onTogglePlayPause &&
  prev.onSkipNext === next.onSkipNext &&
  prev.onSkipPrevious === next.onSkipPrevious &&
  prev.onToggleShuffle === next.onToggleShuffle &&
  prev.onCycleRepeat === next.onCycleRepeat
)
