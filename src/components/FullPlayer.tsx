import { useSmoothTime } from "./useSmoothTime"
import { Marquee } from "./MiniPlayer"
import { SkipBackIcon, SkipForwardIcon, PlayIcon, PauseIcon, ShuffleIcon, RepeatIcon, RepeatOneIcon, QueueIcon, LyricsIcon } from "./ui/PlaybackIcons"
import { AudioOutputIcon } from "./ui/AudioOutputIcon"
import type { AudioOutput } from "./useQueueData"

function hexToRgba(hex: string | null, alpha: number): string {
  if (!hex) return `rgba(255,255,255,${alpha})`
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function getForeground(hex: string | null): { primary: string; secondary: string; muted: string; subtle: string; border: string } {
  if (!hex) return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.75)', muted: 'rgba(255,255,255,0.35)', subtle: 'rgba(255,255,255,0.08)', border: 'rgba(255,255,255,0.18)' }
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  // Perceived luminance (WCAG)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  if (luminance > 0.5) {
    return { primary: 'rgba(0,0,0,0.85)', secondary: 'rgba(0,0,0,0.6)', muted: 'rgba(0,0,0,0.28)', subtle: 'rgba(0,0,0,0.08)', border: 'rgba(0,0,0,0.18)' }
  }
  return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.75)', muted: 'rgba(255,255,255,0.35)', subtle: 'rgba(255,255,255,0.08)', border: 'rgba(255,255,255,0.18)' }
}

export function FullPlayer({
  title,
  artistName,
  artwork,
  primaryColor,
  textColor,
  playbackTime,
  duration,
  isPaused,
  showQueue,
  onToggleQueue,
  onTogglePlayPause,
  onSkipNext,
  onSkipPrevious,
  onToggleShuffle,
  onCycleRepeat,
  showLyrics: _showLyrics,
  onToggleLyrics,
  onClose,
  onPiP,
  onDevices,
  audioOutput,
  deviceModel,
  deviceID,
  shuffleMode = "off",
  repeatMode = "none",
}: {
  title: string
  artistName: string
  artwork: string | null
  primaryColor: string | null
  textColor?: string | null
  playbackTime: number
  duration: number
  isPaused: boolean
  showQueue?: boolean
  onToggleQueue?: () => void
  onTogglePlayPause?: () => void
  onSkipNext?: () => void
  onSkipPrevious?: () => void
  onToggleShuffle?: () => void
  onCycleRepeat?: () => void
  showLyrics?: boolean
  onToggleLyrics?: () => void
  onClose?: () => void
  onPiP?: () => void
  onDevices?: () => void
  audioOutput?: AudioOutput | null
  deviceModel?: string | null
  deviceID?: string | null
  shuffleMode?: "songs" | "off"
  repeatMode?: "none" | "one" | "all"
}) {
  const smoothTime = useSmoothTime(playbackTime, isPaused)
  const pct = duration > 0 ? Math.min((smoothTime / duration) * 100, 100) : 0
  const appleMusicConnected = localStorage.getItem('appleMusicLinked') === 'true'
  const fg = appleMusicConnected && textColor
    ? { primary: textColor, secondary: `${textColor}BF`, muted: `${textColor}59`, subtle: `${textColor}14`, border: `${textColor}30` }
    : getForeground(primaryColor)

  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 transition-colors duration-700"
        style={{ background: appleMusicConnected ? (primaryColor ?? '#0F0E19') : (primaryColor ?? '#0F0E19') }}
      />

      {/* Artwork — edge to edge, shrinks when height is constrained */}
      <div className="relative w-full flex-1 min-h-0">
        {artwork ? (
          <img src={artwork} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[#1E1C31]" />
        )}
        <div
          className="absolute inset-x-0 bottom-0 h-24"
          style={{ background: `linear-gradient(to bottom, transparent, ${primaryColor ?? '#0F0E19'})` }}
        />
      </div>

      <div className="relative flex flex-col flex-shrink-0 pb-8 gap-4">

        {/* Device bar + title */}
        <div className="flex flex-col gap-0.5">
          <div className="px-5 py-1" style={{ background: hexToRgba(primaryColor, 0.5) }}>
            <p className="text-xs flex items-center gap-1.5" style={{ color: textColor ?? fg.secondary }}>
              <AudioOutputIcon audioOutput={audioOutput} size={14} style={{ color: textColor ?? fg.secondary, flexShrink: 0 }} />
              <span className="font-bold">{audioOutput?.name ?? deviceModel ?? deviceID ?? 'Unknown Device'}</span>
              {deviceModel && deviceModel !== audioOutput?.name ? <span className="font-light opacity-80"> · {deviceModel}</span> : null}
            </p>
          </div>

          <div className="flex flex-col gap-0.5 min-w-0 px-5">
            <Marquee text={title} className="text-lg font-bold leading-snug tracking-tight" paused={isPaused} style={{ color: fg.primary }} />
            <Marquee text={artistName} className="text-sm font-medium tracking-tight" paused={isPaused} style={{ color: fg.secondary }} />
          </div>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-3 mt-4 px-5 cursor-not-allowed">
          <span className="w-7 flex-shrink-0 px-1 text-[12px] font-bold tracking-tight" style={{ color: fg.primary }}>{formatTime(smoothTime)}</span>
          <div className="relative flex-1 h-[7px] rounded-full" style={{ background: fg.muted }}>
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${pct}%`, background: fg.primary }}
            />
            {pct > 0 && (
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                style={{ left: `calc(${pct}% - 6px)`, background: fg.primary }}
              />
            )}
          </div>
          <span className="w-7 flex-shrink-0 text-[12px] font-bold tracking-tight" style={{ color: fg.primary }}>-{formatTime(Math.max(0, duration - smoothTime))}</span>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-8 mt-4 mb-6 px-5" style={{ color: fg.primary }}>
          {onToggleShuffle ? (
            <button onClick={onToggleShuffle} className="inline-flex items-center justify-center rounded-full px-2.5 py-1.5 -mr-2 cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" style={shuffleMode === "songs" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}} aria-label="Toggle shuffle">
              <ShuffleIcon size={20} style={{ opacity: shuffleMode === "songs" ? 1 : 0.4 }} />
            </button>
          ) : (
            <span className="inline-flex items-center justify-center rounded-full px-2.5 py-1.5 -mr-2" style={shuffleMode === "songs" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}}>
              <ShuffleIcon size={20} style={{ opacity: shuffleMode === "songs" ? 1 : 0.4 }} />
            </span>
          )}
          {onSkipPrevious ? (
            <button onClick={onSkipPrevious} className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" aria-label="Skip back">
              <SkipBackIcon size={25} />
            </button>
          ) : (
            <SkipBackIcon size={25} style={{ opacity: 0.4 }} />
          )}
          {onTogglePlayPause ? (
            <button
              onClick={onTogglePlayPause}
              className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60"
              aria-label={isPaused ? "Play" : "Pause"}
            >
              {isPaused ? <PlayIcon size={30} /> : <PauseIcon size={30} />}
            </button>
          ) : (
            isPaused ? <PlayIcon size={30} style={{ opacity: 0.4 }} /> : <PauseIcon size={30} style={{ opacity: 0.4 }} />
          )}
          {onSkipNext ? (
            <button onClick={onSkipNext} className="inline-flex cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" aria-label="Skip forward">
              <SkipForwardIcon size={25} />
            </button>
          ) : (
            <SkipForwardIcon size={25} style={{ opacity: 0.4 }} />
          )}
          {onCycleRepeat ? (
            <button onClick={onCycleRepeat} className="inline-flex items-center justify-center rounded-full px-2.5 py-1.5 -ml-2 cursor-pointer transition-opacity duration-150 hover:opacity-80 active:opacity-60" style={repeatMode !== "none" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}} aria-label="Cycle repeat">
              {repeatMode === "one" ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} style={{ opacity: repeatMode === "all" ? 1 : 0.4 }} />}
            </button>
          ) : (
            <span className="inline-flex items-center justify-center rounded-full px-2.5 py-1.5 -ml-2" style={repeatMode !== "none" ? { background: hexToRgba(fg.primary, 0.15), boxShadow: `0 0 0 1px ${hexToRgba(fg.primary, 0.35)}` } : {}}>
              {repeatMode === "one" ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} style={{ opacity: repeatMode === "all" ? 1 : 0.4 }} />}
            </span>
          )}
        </div>

        {/* Bottom bar */}
        <div className="flex items-center gap-3 mt-2 px-5">
          {onClose && (
            <button
              onClick={onClose}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-opacity duration-200 hover:opacity-100 opacity-85 flex-shrink-0"
              style={{ background: fg.subtle, border: `1px solid ${fg.border}`, color: fg.primary }}
              aria-label="Close player"
            >
              <svg width="18" height="18" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M9 3L3 9M3 3l6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
            </button>
          )}
        <div className="flex-1 flex items-center justify-between px-3 py-1 rounded-full" style={{ background: fg.subtle, border: `1px solid ${fg.border}` }}>
          {onToggleLyrics && (
            <button
              disabled
              className="inline-flex items-center justify-center p-2 rounded-lg cursor-not-allowed"
              style={{ color: fg.muted }}
              aria-label="Lyrics unavailable"
            >
              <LyricsIcon size={18} />
            </button>
          )}

          <button
            onClick={onDevices}
            disabled={!onDevices}
            className={`inline-flex items-center justify-center p-2 rounded-lg transition-opacity duration-150 ${onDevices ? 'cursor-pointer hover:opacity-100 opacity-80' : 'cursor-not-allowed opacity-40'}`}
          >
            <AudioOutputIcon audioOutput={audioOutput} size={26} style={{ color: onDevices ? fg.primary : fg.muted }} />
          </button>

          {onPiP && (
            <button
              onClick={onPiP}
              className="inline-flex items-center justify-center p-2 rounded-lg cursor-pointer transition-opacity duration-200 hover:opacity-100 opacity-70"
              style={{ color: fg.primary }}
              aria-label="Open mini player"
            >
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                <rect x="1" y="3" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                <rect x="8.5" y="7.5" width="6" height="4.5" rx="1" fill="currentColor" />
              </svg>
            </button>
          )}

{onToggleQueue && (
            <button
              onClick={onToggleQueue}
              className="inline-flex items-center justify-center p-2 rounded-lg transition-all duration-200 cursor-pointer"
              style={{
                color: showQueue ? fg.primary : fg.primary,
                background: showQueue ? 'rgba(255,255,255,0.1)' : 'transparent',
              }}
              aria-label={showQueue ? 'Hide queue' : 'Show queue'}
            >
              <QueueIcon size={18} />
            </button>
          )}
        </div>
        </div>

      </div>
    </div>
  )
}
