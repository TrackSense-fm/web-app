import { useEffect, useState } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { ensureMusicKit } from '../../lib/musickit'
import { useDashboard } from './shared'

export function CatalogSongView() {
  const { id: catalogId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { state } = useLocation()
  useDashboard()
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!catalogId) { setNotFound(true); return }
    let cancelled = false
    async function lookup() {
      try {
        const music = await ensureMusicKit()
        const storefront = (music as any).storefrontId ?? 'us'
        const res = await music.api.music(
          `/v1/catalog/${storefront}/songs/${catalogId}`,
          { include: 'library' }
        )
        if (cancelled) return
        const song = (res.data as any)?.data?.[0]
        const libraryId: string | undefined = song?.relationships?.library?.data?.[0]?.id
        if (libraryId) {
          navigate(`/songs/i/${libraryId.slice(2)}`, { replace: true, state })
        } else {
          setNotFound(true)
        }
      } catch {
        if (!cancelled) setNotFound(true)
      }
    }
    lookup()
    return () => { cancelled = true }
  }, [catalogId])

  if (notFound) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-[#6B6784] tracking-tight">Song not found in your library.</p>
        <button onClick={() => navigate(-1)} className="text-sm text-[#9B97B8] hover:text-[#E8E4FF] transition-colors cursor-pointer">
          Go back
        </button>
      </div>
    )
  }

  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )
}
