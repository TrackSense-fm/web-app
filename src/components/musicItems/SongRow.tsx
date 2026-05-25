export interface Song {
  id: string
  title: string
  artistName: string
  albumName: string
  artwork: string | null
  durationMs: number
  bgColor: string | null
  textColor1: string | null
  genreNames: string[]
}

export function SongRow({
  song, plays, setNavigating, navigate
}: {
  song: Pick<Song, 'id' | 'title' | 'artistName' | 'artwork'>
  plays: number | null | undefined
  setNavigating: (v: boolean) => void
  navigate: (path: string, opts?: { state?: unknown }) => void
}) {
  return (
    <div
      key={song.id}
      onClick={() => {
        setNavigating(true)
        requestAnimationFrame(() => song.id.startsWith('i.')
          ? navigate(`/songs/i/${song.id.slice(2)}`, { state: { song, plays } })
          : navigate(`/songs/c/${song.id}`, { state: { song, plays } })
        )
      }}
      className="px-5 py-1.5 flex items-center gap-3 hover:bg-white/[0.018] transition-colors duration-100 border-b border-[#18172A]/50 cursor-pointer"
    >
      {song.artwork ? (
        <img src={song.artwork} alt="" className="w-8 h-8 rounded-md object-cover flex-shrink-0" />
      ) : (
        <div className="w-8 h-8 rounded-md bg-[#16152A] flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold tracking-tight text-[#E8E4FF] truncate">{song.title}</p>
        <p className="text-[12px] font-medium tracking-tight text-[#7B7898] truncate">{song.artistName}</p>
      </div>
      {plays != null && (
        <div className="flex flex-col items-end flex-shrink-0">
          <span className="text-[15px] font-bold tracking-tight text-[#9B97B8]">{plays.toLocaleString()}</span>
          <span className="text-[10px] tracking-tight text-[#534F6E]">plays</span>
        </div>
      )}
    </div>
  )
}