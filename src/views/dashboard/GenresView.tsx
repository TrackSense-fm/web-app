import { useEffect, useState } from 'react'
import { onValue, ref } from 'firebase/database'
import { database } from '../../firebase'
import { useDashboard, ColHeader, TableSkeleton, EmptyState } from './shared'

interface Genre {
  id: string
  name: string
  totalPlays: number
  minutes?: number
}

export function GenresView() {
  const { uid } = useDashboard()
  const [genres, setGenres] = useState<Genre[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const r = ref(database, `users/${uid}/genres`)
    return onValue(r, snap => {
      const val = snap.val()
      if (!val) { setGenres([]); setLoading(false); return }
      const list: Genre[] = Object.entries(val).map(([id, raw]) => {
        const g = raw as Record<string, unknown>
        return {
          id,
          name: g.name as string,
          totalPlays: (g.totalPlays as number) ?? 0,
          minutes: g.minutes as number | undefined,
        }
      })
      list.sort((a, b) => b.totalPlays - a.totalPlays)
      setGenres(list)
      setLoading(false)
    })
  }, [uid])

  if (loading) return <TableSkeleton />
  if (!genres.length) return <EmptyState message="No genres yet." />

  return (
    <div className="flex-1">
      <div className="sticky top-0 bg-[#151420]/95 backdrop-blur-sm border-b border-[#1A1829] px-5 py-3 grid grid-cols-[2rem_1fr_5.5rem_5.5rem] gap-4 items-center">
        <ColHeader text="#" right />
        <ColHeader text="Genre" />
        <ColHeader text="Plays" right />
        <ColHeader text="Minutes" right />
      </div>
      <ul className="list-none p-0 m-0">
        {genres.map((genre, i) => (
          <li
            key={genre.id}
            className="px-5 py-3.5 grid grid-cols-[2rem_1fr_5.5rem_5.5rem] gap-4 items-center hover:bg-white/[0.018] transition-colors duration-100 border-b border-[#18172A]/70 last:border-0"
          >
            <span className="text-[13px] font-medium tabular-nums text-[#3E3B56] text-right">{i + 1}</span>
            <p className="text-[15px] font-semibold text-[#E8E4FF] truncate">{genre.name}</p>
            <p className="text-[14px] font-semibold tabular-nums text-[#9B97B8] text-right">{genre.totalPlays.toLocaleString()}</p>
            <p className="text-[14px] tabular-nums text-[#534F6E] text-right">{genre.minutes != null ? genre.minutes.toLocaleString() : '—'}</p>
          </li>
        ))}
      </ul>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
