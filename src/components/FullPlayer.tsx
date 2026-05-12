import { useSmoothTime } from "./useSmoothTime"
import { Marquee } from "./MiniPlayer"
import { SkipBackIcon, SkipForwardIcon, PlayIcon, PauseIcon, ShuffleIcon, RepeatIcon, QueueIcon, LyricsIcon } from "./ui/PlaybackIcons"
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
  if (!hex) return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.6)', muted: 'rgba(255,255,255,0.25)', subtle: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.12)' }
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  // Perceived luminance (WCAG)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  if (luminance > 0.5) {
    return { primary: 'rgba(0,0,0,0.85)', secondary: 'rgba(0,0,0,0.5)', muted: 'rgba(0,0,0,0.2)', subtle: 'rgba(0,0,0,0.06)', border: 'rgba(0,0,0,0.12)' }
  }
  return { primary: '#ffffff', secondary: 'rgba(255,255,255,0.6)', muted: 'rgba(255,255,255,0.25)', subtle: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.12)' }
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
  showLyrics: _showLyrics,
  onToggleLyrics,
  onClose,
  audioOutput,
  deviceModel,
  deviceID,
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
  showLyrics?: boolean
  onToggleLyrics?: () => void
  onClose?: () => void
  audioOutput?: AudioOutput | null
  deviceModel?: string | null
  deviceID?: string | null
}) {
  const smoothTime = useSmoothTime(playbackTime, isPaused)
  const pct = duration > 0 ? Math.min((smoothTime / duration) * 100, 100) : 0
  const appleMusicConnected = localStorage.getItem('appleMusicLinked') === 'true'
  const fg = appleMusicConnected && textColor
    ? { primary: textColor, secondary: `${textColor}99`, muted: `${textColor}40`, subtle: `${textColor}0F`, border: `${textColor}1F` }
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

        {/* Controls (decorative) */}
        <div className="flex items-center justify-center gap-8 cursor-not-allowed mt-4 mb-6 px-5" style={{ color: fg.primary, opacity: 0.4 }}>
          <ShuffleIcon size={20} />
          <SkipBackIcon size={25} />
          {isPaused ? <PlayIcon size={30} /> : <PauseIcon size={30} />}
          <SkipForwardIcon size={25} />
          <RepeatIcon size={20} />
        </div>

        {/* Bottom bar */}
        <div className="flex items-center gap-3 mt-2 px-5">
          {onClose && (
            <button
              onClick={onClose}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full cursor-pointer transition-opacity duration-200 hover:opacity-100 opacity-70 flex-shrink-0"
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

          <button disabled className="inline-flex items-center justify-center p-2 rounded-lg cursor-not-allowed">
            <AudioOutputIcon audioOutput={audioOutput} size={26} style={{ color: fg.muted }} />
          </button>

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
