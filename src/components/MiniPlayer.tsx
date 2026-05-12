import React, { useEffect, useRef, useState } from "react";
import type { AudioOutput } from "./useQueueData";
import { AudioOutputIcon } from "./ui/AudioOutputIcon";
import { SkipBackIcon, SkipForwardIcon, PlayIcon, PauseIcon, ShuffleIcon, RepeatIcon, QueueIcon } from "./ui/PlaybackIcons";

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

export function Marquee({ text, className, paused, style }: { text: string; className?: string; paused?: boolean; style?: React.CSSProperties }) {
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
    <div ref={containerRef} className="overflow-hidden relative">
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
            ...style,
          }}
        >
          <span className="pr-14">{text}</span>
          <span className="pr-14">{text}</span>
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
  onExpand?: () => void;
  deviceID?: string | null;
  deviceModel?: string | null;
  audioOutput?: AudioOutput | null;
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
  onExpand,
  deviceID,
  deviceModel,
  audioOutput,
}: MiniPlayerProps) {
  const fg = getForeground(primaryColor ?? null)

  const playbackTimeRef = useRef(playbackTime)
  playbackTimeRef.current = playbackTime
  const isPausedRef = useRef(isPaused)
  isPausedRef.current = isPaused

  return (
    <div
      className="relative rounded-2xl overflow-hidden w-full"
      style={{ border: `1px solid ${hexToRgba(primaryColor ?? null, 0.5)}`, cursor: onExpand ? 'pointer' : 'default', background: 'rgba(21,20,32,0.92)', boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)' }}
      onClick={onExpand}
    >
      <div className="absolute inset-0 transition-colors duration-700" style={{ background: hexToRgba(primaryColor ?? null, 0.08) }} />

      <div className="relative px-0 pt-0 pb-0 flex flex-col gap-2">
        {/* Device name */}
        <div className="px-4 py-1"
          style={{ background: `${hexToRgba(primaryColor ?? null, 0.5)}`}} >
          <p className="text-xs flex items-center gap-1.5" style={{ color: textColor ?? undefined }}>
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
          <div className="flex-shrink-0 flex items-center gap-5 opacity-30 cursor-not-allowed" style={{ color: fg.primary }}>
            <ShuffleIcon size={14} />
            <SkipBackIcon size={16} />
            {isPaused ? <PlayIcon size={18} /> : <PauseIcon size={18} />}
            <SkipForwardIcon size={16} />
            <RepeatIcon size={14} />
          </div>

          <button disabled className="ml-2 flex-shrink-0 inline-flex items-center justify-center cursor-not-allowed opacity-40">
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
        </div>

        {/* Progress bar — full width at bottom */}
        <ProgressBar playbackTimeRef={playbackTimeRef} isPausedRef={isPausedRef} duration={duration} className="-mx-4" color={fg.primary} muted={fg.muted} />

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
  prev.audioOutput === next.audioOutput
)
