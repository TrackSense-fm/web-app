import { useEffect, useState } from 'react'
import { onValue, ref } from 'firebase/database'
import { database } from '../../firebase'
import { useDashboard, ColHeader, TableSkeleton, EmptyState } from './shared'

interface Artist {
  id: string
  name: string
  totalPlays: number
  minutes?: number
}

export function ArtistsView() {
  const { uid } = useDashboard()
  const [artists, setArtists] = useState<Artist[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const r = ref(database, `users/${uid}/artists`)
    return onValue(r, snap => {
      const val = snap.val()
      if (!val) { setArtists([]); setLoading(false); return }
      const list: Artist[] = Object.entries(val).map(([id, raw]) => {
        const a = raw as Record<string, unknown>
        return {
          id,
          name: a.name as string,
          totalPlays: (a.totalPlays as number) ?? 0,
          minutes: a.minutes as number | undefined,
        }
      })
      list.sort((a, b) => b.totalPlays - a.totalPlays)
      setArtists(list)
      setLoading(false)
    })
  }, [uid])

  if (loading) return <TableSkeleton />
  if (!artists.length) return <EmptyState message="No artists yet." />

  return (
    <div className="flex-1">
      <div className="sticky top-0 bg-[#151420]/95 backdrop-blur-sm border-b border-[#1A1829] px-5 py-3 grid grid-cols-[2rem_1fr_5.5rem_5.5rem] gap-4 items-center">
        <ColHeader text="#" right />
        <ColHeader text="Artist" />
        <ColHeader text="Plays" right />
        <ColHeader text="Minutes" right />
      </div>
      <ul className="list-none p-0 m-0">
        {artists.map((artist, i) => (
          <li
            key={artist.id}
            className="px-5 py-3.5 grid grid-cols-[2rem_1fr_5.5rem_5.5rem] gap-4 items-center hover:bg-white/[0.018] transition-colors duration-100 border-b border-[#18172A]/70 last:border-0"
          >
            <span className="text-[13px] font-medium tabular-nums text-[#3E3B56] text-right">{i + 1}</span>
            <p className="text-[15px] font-semibold text-[#E8E4FF] truncate">{artist.name}</p>
            <p className="text-[14px] font-semibold tabular-nums text-[#9B97B8] text-right">{artist.totalPlays.toLocaleString()}</p>
            <p className="text-[14px] tabular-nums text-[#534F6E] text-right">{artist.minutes != null ? artist.minutes.toLocaleString() : '—'}</p>
          </li>
        ))}
      </ul>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
