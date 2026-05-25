import { useState } from "react"
import { useQueueData } from "./useQueueData"
import { MiniPlayer } from "./MiniPlayer"

export function QueueItem({
  title,
  artistName,
  index,
  artwork,
}: {
  title: string
  artistName: string
  index: number
  artwork?: string | null
}) {
  return (
    <div className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-white/[0.025] transition-colors duration-150 group border-b border-[#18172A]/60 last:border-0">
      {artwork ? (
        <img src={artwork} alt="" className="w-7 h-7 rounded-md object-cover flex-shrink-0" />
      ) : (
        <span className="w-7 flex-shrink-0 text-right text-xs font-medium tabular-nums text-[#6B6784] group-hover:text-[#9B97B8] transition-colors">
          {index + 1}
        </span>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold tracking-tight text-[#E8E4FF] truncate">{title}</p>
        <p className="text-xs tracking-tight text-[#9B97B8] mt-0.5 truncate">{artistName}</p>
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col md:flex-row gap-6 md:gap-10 animate-pulse w-full md:flex-1 md:min-h-0">
      <div className="md:flex-1 flex flex-col gap-3">
        <div className="h-2.5 w-20 rounded bg-[#2E2B46]/60" />
        <div className="rounded-2xl border border-[#2E2B46]/40 bg-[#1C1A2A]/50 h-[140px]" />
      </div>
      <div className="md:flex-1 flex flex-col gap-3 md:min-h-0">
        <div className="h-2.5 w-14 rounded bg-[#2E2B46]/60" />
        {[0, 1, 2].map(i => (
          <div key={i} className="rounded-lg bg-[#1C1A2A]/50 h-12 flex-shrink-0" />
        ))}
      </div>
    </div>
  )
}

export default function QueueView({ ownerId }: { ownerId: string }) {
  const { loading, currentSong, artwork, primaryColor, textColor, isPaused, playbackTime, deviceID, deviceModel, audioOutput, shuffleMode, repeatMode } = useQueueData(ownerId)
  const [showQueue, setShowQueue] = useState(false)

  if (loading) return <div className="animate-fade-in w-full md:flex-1 md:min-h-0"><LoadingSkeleton /></div>

  if (!currentSong) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <p className="text-[9px] font-semibold uppercase tracking-tight text-[#6B6784]">Nothing playing</p>
        <p className="text-[11px] text-[#534F6E] mt-0.5">Start playing something in TrackSense to see your queue here.</p>
      </div>
    )
  }

  return (
    <div className="w-full animate-fade-up">
      <div className="mb-6">
        <MiniPlayer
          title={currentSong.title}
          artistName={currentSong.artistName}
          playbackTime={playbackTime}
          duration={currentSong.durationSeconds}
          artwork={artwork}
          primaryColor={primaryColor}
          textColor={textColor}
          isPaused={isPaused}
          showQueue={showQueue}
          onToggleQueue={() => setShowQueue(q => !q)}
          deviceID={deviceID}
          deviceModel={deviceModel}
          audioOutput={audioOutput}
          shuffleMode={shuffleMode}
          repeatMode={repeatMode}
        />
      </div>
    </div>
  )
}
