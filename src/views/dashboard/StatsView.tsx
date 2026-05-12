import { useDashboard } from './shared'

function StatCard({ label, value, accent = false }: { label: string; value: number | null; accent?: boolean }) {
  return (
    <div className={[
      'rounded-xl px-6 pt-6 pb-5 flex flex-col gap-2 relative overflow-hidden',
      accent
        ? 'border border-white/20'
        : 'border border-[#1E1C31]',
    ].join(' ')}>
      {accent && (
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 80% at 0% 100%, rgba(255,255,255,0.06) 0%, transparent 60%)' }} />
      )}
      <span
        className="relative leading-none text-white text-3xl font-bold tracking-tight"
      >
        {value != null ? value.toLocaleString() : '—'}
      </span>
      <span className="relative text-base font-semibold tracking-tight text-[#534F6E] lowercase">{label}</span>
    </div>
  )
}

export function StatsView() {
  const { stats } = useDashboard()
  return (
    <div className="flex-1 px-5 py-5">
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 max-w-4xl">
        <StatCard label="Hours Played" value={stats.libraryPlayedHours} accent />
        <StatCard label="Total Plays" value={stats.totalPlays} />
        <StatCard label="Songs" value={stats.songsCount} />
        <StatCard label="Albums" value={stats.albumsCount} />
        <StatCard label="Artists" value={stats.artistsCount} />
      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
