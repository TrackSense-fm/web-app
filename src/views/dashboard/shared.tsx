import { useOutletContext } from 'react-router-dom'

export interface Stats {
  libraryPlayedHours: number | null
  songsCount: number | null
  albumsCount: number | null
  artistsCount: number | null
  totalPlays: number | null
}

export interface DashboardContext {
  uid: string
  stats: Stats
  avatarUrl: string | null
  setAvatarUrl: (url: string | null) => void
  playQueue: (options: { songs?: string[]; playlist?: string; album?: string; startPosition?: number }) => Promise<void>
}

export function useDashboard() {
  return useOutletContext<DashboardContext>()
}

export function ColHeader({ text, right }: { text: string; right?: boolean }) {
  return (
    <span className={['text-[11px] font-semibold uppercase tracking-tight text-[#3E3B56]', right ? 'text-right' : ''].join(' ')}>
      {text}
    </span>
  )
}

export function TableSkeleton() {
  return (
    <div className="flex-1 px-8 py-8 flex flex-col gap-2.5 animate-pulse">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-11 rounded-lg bg-[#16152A]" style={{ opacity: 1 - i * 0.08 }} />
      ))}
    </div>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex-1 flex items-start px-8 py-12">
      <p className="text-sm text-[#3E3B56]">{message}</p>
    </div>
  )
}
