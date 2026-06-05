import React, { useEffect, useState } from 'react'
import { ensureMusicKit } from '../../lib/musickit'
import logoImg from '../../assets/logo.png'
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { onValue, ref } from 'firebase/database'
import { ref as storageRef, getDownloadURL } from 'firebase/storage'
import { auth, database, storage } from '../../firebase'
import { QueueItem } from '../../components/QueueView'
import { MiniPlayer } from '../../components/MiniPlayer'
import { FullPlayer } from '../../components/FullPlayer'
import { useQueueData } from '../../components/useQueueData'
import { usePiP } from '../../components/usePiP'
import { PiPPlayer } from '../../components/PiPPlayer'
import { type Stats, type DashboardContext } from './shared'

function SidebarNavItem({ to, label, icon }: { to: string; label: string; icon: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm tracking-tight transition-all duration-150 select-none',
          isActive
            ? 'bg-white/[0.10] text-white font-semibold'
            : 'font-normal text-[#9B97B8] hover:text-[#E8E4FF] hover:bg-white/[0.06]',
        ].join(' ')
      }
    >
      <>
        <span className="flex-shrink-0 w-[15px] h-[15px] ml-1">{icon}</span>
        {label}
      </>

    </NavLink>
  )
}

const NAV_ITEMS = [
  {
    to: '/library',
    label: 'Library',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M2 3h12M2 6h8M2 9h10M2 12h6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    to: '/stats',
    label: 'Stats',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1" y="1" width="6" height="6" rx="1.5" />
        <rect x="9" y="1" width="6" height="6" rx="1.5" />
        <rect x="1" y="9" width="6" height="6" rx="1.5" />
        <rect x="9" y="9" width="6" height="6" rx="1.5" />
      </svg>
    ),
  },
  {
    to: '/songs',
    label: 'Songs',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="10" r="2" />
        <path d="M7 12V4l7-2v8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    to: '/albums',
    label: 'Albums',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="8" r="6.5" />
        <circle cx="8" cy="8" r="2" />
      </svg>
    ),
  },
  {
    to: '/artists',
    label: 'Artists',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="8" cy="5" r="2.5" />
        <path d="M2.5 14c0-3.038 2.462-5.5 5.5-5.5s5.5 2.462 5.5 5.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    to: '/genres',
    label: 'Genres',
    icon: (
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M2 4h12M4 8h8M6 12h4" strokeLinecap="round" />
      </svg>
    ),
  },
]

export default function DashboardPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [showQueue, setShowQueue] = useState(false)
  const [showLyrics, setShowLyrics] = useState(false)
  const [showFullPlayer, setShowFullPlayer] = useState(false)
  const [queueSource, setQueueSource] = useState<'fullplayer' | 'miniplayer'>('miniplayer')
  const [queueScrolledPast, setQueueScrolledPast] = useState(false)
  const currentSongRowRef = React.useRef<HTMLDivElement>(null)
  const queueScrollRef = React.useRef<HTMLDivElement>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [username, setUsername] = useState<string | null>(null)
  const [libraryPlayedHours, setLibraryPlayedHours] = useState<number | null>(null)
  const [songsCount, setSongsCount] = useState<number | null>(null)
  const [albumsCount, setAlbumsCount] = useState<number | null>(null)
  const [artistsCount, setArtistsCount] = useState<number | null>(null)
  const [totalPlays, setTotalPlays] = useState<number | null>(null)
  const [appleMusicConnected, setAppleMusicConnected] = useState(() => localStorage.getItem('appleMusicLinked') === 'true')
  const [showAppleMusicModal, setShowAppleMusicModal] = useState(false)
  const [isAuthorizing, setIsAuthorizing] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [playlists, setPlaylists] = useState<{ id: string; name: string; curatorName: string; artwork: string | null; artworkLarge: string | null; bgColor: string | null; textColor1: string | null }[]>([])

  useEffect(() => {
    return onAuthStateChanged(auth, u => {
      if (u === null) navigate('/auth', { replace: true })
      else setUser(u)
    })
  }, [navigate])

  useEffect(() => {
    if (!user) return
    const uid = user.uid
    const unsubs = [
      ['libraryPlayedHours', setLibraryPlayedHours],
      ['songsCount', setSongsCount],
      ['albumsCount', setAlbumsCount],
      ['artistsCount', setArtistsCount],
      ['totalPlays', setTotalPlays],
    ].map(([key, setter]) =>
      onValue(ref(database, `users/${uid}/${key}/value`), snap => {
        const val = snap.val()
        ;(setter as React.Dispatch<React.SetStateAction<number | null>>)(typeof val === 'number' ? val : null)
      })
    )
    return () => unsubs.forEach(u => u())
  }, [user])

  useEffect(() => {
    if (!user) return
    getDownloadURL(storageRef(storage, `users/${user.uid}/profile/avatar.jpg`))
      .then(url => setAvatarUrl(url))
      .catch(() => setAvatarUrl(null))
    return onValue(ref(database, `users/${user.uid}/profile/username`), snap => {
      const val = snap.val()
      setUsername(typeof val === 'string' ? val : null)
    })
  }, [user?.uid])

  useEffect(() => {
    if (!appleMusicConnected) return
    let cancelled = false
    async function fetchAllPlaylists() {
      const music = await ensureMusicKit()
      const all: typeof playlists = []
      let path: string | null = '/v1/me/library/playlists'
      while (path) {
        if (cancelled) return
        const res = await music.api.music(path, { limit: 100 })
        const data = res.data as any
        const page = (data?.data ?? []).map((p: any) => {
          const url = p.attributes?.artwork?.url
          return {
            id: p.id,
            name: p.attributes?.name ?? 'Untitled',
            curatorName: p.attributes?.curatorName ?? '',
            artwork: url ? url.replace('{w}', '40').replace('{h}', '40') : null,
            artworkLarge: url ? url.replace('{w}', '400').replace('{h}', '400') : null,
            bgColor: p.attributes?.artwork?.bgColor ? `#${p.attributes.artwork.bgColor}` : null,
            textColor1: p.attributes?.artwork?.textColor1 ? `#${p.attributes.artwork.textColor1}` : null,
          }
        })
        all.push(...page)
        path = data?.next ?? null
      }
      if (!cancelled) setPlaylists(all)
    }
    fetchAllPlaylists().catch(() => {})
    return () => { cancelled = true }
  }, [appleMusicConnected])

  const { currentSong, upcoming, artwork, artworkDataUrl, primaryColor, textColor, isPaused, playbackTime, deviceID, deviceModel, audioOutput, shuffleMode, repeatMode, togglePlayPause, skipNext, skipPrevious, toggleShuffle, cycleRepeat } = useQueueData(user?.uid ?? '')

  const { isSupported: pipSupported, isOpen: pipOpen, open: openPiP, update: updatePiP } = usePiP()

  const pipElement = currentSong ? (
    <PiPPlayer
      title={currentSong.title}
      artistName={currentSong.artistName}
      artwork={artworkDataUrl ?? artwork}
      playbackTime={playbackTime}
      isPaused={isPaused}
      duration={currentSong.durationSeconds}
      primaryColor={primaryColor}
      textColor={textColor}
      shuffleMode={shuffleMode}
      repeatMode={repeatMode}
      onTogglePlayPause={togglePlayPause}
      onSkipNext={skipNext}
      onSkipPrevious={skipPrevious}
      onToggleShuffle={toggleShuffle}
      onCycleRepeat={cycleRepeat}
      audioOutput={audioOutput}
      deviceModel={deviceModel}
      deviceID={deviceID}
    />
  ) : null

  useEffect(() => {
    if (pipOpen && pipElement) updatePiP(pipElement)
  }, [pipOpen, currentSong?.title, currentSong?.artistName, artworkDataUrl, artwork, playbackTime, isPaused, primaryColor, currentSong?.durationSeconds, shuffleMode, repeatMode])

  const handlePiP = () => {
    if (pipElement) openPiP(pipElement)
  }

  useEffect(() => {
    if (!showQueue) { setQueueScrolledPast(false); return }
    const el = currentSongRowRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => setQueueScrolledPast(!entry.isIntersecting),
      { root: queueScrollRef.current, threshold: 0 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [showQueue, currentSong])

  if (user === undefined) return (
    <div className="h-screen bg-[#151420] flex items-center justify-center">
      <div className="w-5 h-5 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
    </div>
  )

  if (user === null) return null

  const stats: Stats = { libraryPlayedHours, songsCount, albumsCount, artistsCount, totalPlays }
  const context: DashboardContext = { uid: user.uid, stats, avatarUrl, setAvatarUrl }

  const segments = location.pathname.replace(/^\//, '').split('/')
  const segment = segments[0] || 'stats'
  const heading = segment.charAt(0).toUpperCase() + segment.slice(1)
  const isNestedRoute = segments.length > 1 && segments[1] !== ''

  return (
    <div className="h-screen bg-[#151420] flex overflow-hidden">

      {/* Left nav sidebar */}
      <div className="hidden md:flex w-[240px] flex-shrink-0 flex-col rounded-xl ml-3 my-3" style={{ background: '#1C1A2B', border: '1px solid rgba(255,255,255,0.18)' }}>

        {/* Logo */}
        <div className="flex items-center gap-1.5 px-5 pt-4 pb-3 flex-shrink-0">
          <img src={logoImg} width="28" height="28" alt="" />
          <span className="text-[14px] font-normal text-[#E8E4FF] tracking-tight">TrackSense Web</span>
        </div>

        {/* Nav items + Playlists — all scroll together */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 flex flex-col gap-0.5 pb-2">
          <div className="pb-4 flex flex-col gap-0.5">
            {NAV_ITEMS.map((item, i) => (
              <div key={item.to} className="animate-slide-left" style={{ animationDelay: `${i * 30}ms` }}>
                <SidebarNavItem to={item.to} label={item.label} icon={item.icon} />
              </div>
            ))}
          </div>

          {playlists.length > 0 && (
            <>
              <span className="sticky top-0 z-10 text-sm font-semibold tracking-tight text-[#9B97B8] px-3 pt-0 pb-1 block" style={{ background: '#1C1A2B' }}>Playlists</span>
              {playlists.map(p => (
                <button
                  key={p.id}
                  onClick={() => navigate(`/playlists/p/${p.id.slice(2)}`, { state: { playlist: { id: p.id, name: p.name, curatorName: p.curatorName, artwork: p.artworkLarge, bgColor: p.bgColor, textColor1: p.textColor1 } } })}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all duration-150 hover:bg-white/[0.06] cursor-pointer"
                >
                  {p.artwork ? (
                    <img src={p.artwork} alt="" className="w-5 h-5 rounded-sm object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-5 h-5 rounded-sm bg-[#1E1C31] flex-shrink-0" />
                  )}
                  <span className="text-[13px] tracking-tight text-[#9B97B8] truncate">{p.name}</span>
                </button>
              ))}
            </>
          )}
        </div>

        {/* User identity — links to account page */}
        <div className="px-3 pb-2 flex-shrink-0">
          {!appleMusicConnected && (
            <button
              onClick={() => setShowAppleMusicModal(true)}
              className="w-full mb-3 rounded-xl px-4 py-3 flex items-center justify-between cursor-pointer transition-all duration-150 group"
              style={{ background: 'rgba(252,60,68,0.1)', border: '1px solid rgba(252,60,68,0.22)' }}
            >
              <div className="flex flex-col items-start gap-0.5">
                <span className="text-[11px] font-bold tracking-tight" style={{ color: '#FC3C44' }}>Link Apple Music</span>
                <span className="text-[10px] font-normal" style={{ color: 'rgba(252,60,68,0.55)' }}>Unlock library features</span>
              </div>
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none" className="flex-shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
                <path d="M7 4.667 9.333 7 7 9.333" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M9.333 7H.583" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </button>
          )}
          {/* <div className="mx-2 mb-3 h-px bg-[#18172A]" /> */}
          <NavLink
            to="/account"
            className={({ isActive }) =>
              [
                'relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150',
                isActive ? 'bg-white/[0.10]' : 'hover:bg-white/[0.05]',
              ].join(' ')
            }
          >
            <>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                  style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
                />
              ) : (
                <div className="w-7 h-7 rounded-full flex-shrink-0 bg-[#1E1C31]" />
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-bold tracking-tight text-[#C8C4E0] truncate leading-snug">
                  {user.displayName ?? 'Account'}
                </span>
                {username && (
                  <span className="text-[11px] tracking-tight text-[#9B97B8] truncate leading-snug">
                    @{username}
                  </span>
                )}
              </div>
            </>
          </NavLink>
        </div>

      </div>

      {/* Center: header + content + now playing bar */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 transition-all duration-300 relative">

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {!isNestedRoute && (
            <header className="flex items-center justify-between px-5 pt-8 pb-0 border-b border-[#18172A] animate-fade-in flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl font-bold text-[#E8E4FF] tracking-tight">{heading}</span>
              </div>
            </header>
          )}
          <div className="flex-1 flex flex-col">
            <Outlet context={context} />
          </div>
        </div>

        {/* Now Playing bar — desktop */}
        {currentSong && (
          <div
            className="absolute left-2 bottom-0 right-2 flex-shrink-0 hidden md:block overflow-hidden transition-[max-height] duration-300 ease-in-out"
            style={{ maxHeight: (showFullPlayer || (showQueue && queueSource === 'fullplayer')) ? '0px' : '96px' }}
          >
            <div
              className="border-t border-[#18172A] px-1 pb-3 transition-transform duration-300 ease-in-out"
              style={{ transform: (showFullPlayer || (showQueue && queueSource === 'fullplayer')) ? 'translateY(100%)' : 'translateY(0)' }}
            >
              <MiniPlayer
                title={currentSong.title}
                artistName={currentSong.artistName}
                playbackTime={playbackTime}
                duration={currentSong.durationSeconds}
                artwork={artwork}
                primaryColor={primaryColor}
                isPaused={isPaused}
                showQueue={showQueue}
                onToggleQueue={() => { setShowQueue(q => !q); setQueueSource('miniplayer') }}
                onTogglePlayPause={togglePlayPause}
                onSkipNext={skipNext}
                onSkipPrevious={skipPrevious}
                onToggleShuffle={toggleShuffle}
                onCycleRepeat={cycleRepeat}
                onExpand={() => setShowFullPlayer(f => !f)}
                onPiP={pipSupported ? handlePiP : undefined}
                deviceID={deviceID}
                deviceModel={deviceModel}
                audioOutput={audioOutput}
                shuffleMode={shuffleMode}
                repeatMode={repeatMode}
              />
            </div>
          </div>
        )}

        {/* Mobile */}
        {currentSong && (
          <div
            className="md:hidden flex-shrink-0 overflow-hidden transition-[max-height] duration-300 ease-in-out"
            style={{ maxHeight: (showFullPlayer || (showQueue && queueSource === 'fullplayer')) ? '0px' : '100px' }}
          >
            <div
              className="pl-2 pr-6 pb-5 transition-transform duration-300 ease-in-out"
              style={{ transform: (showFullPlayer || (showQueue && queueSource === 'fullplayer')) ? 'translateY(100%)' : 'translateY(0)' }}
            >
              <MiniPlayer
                title={currentSong.title}
                artistName={currentSong.artistName}
                playbackTime={playbackTime}
                duration={currentSong.durationSeconds}
                artwork={artwork}
                primaryColor={primaryColor}
                isPaused={isPaused}
                showQueue={false}
                onToggleQueue={() => {}}
                onTogglePlayPause={togglePlayPause}
                onSkipNext={skipNext}
                onSkipPrevious={skipPrevious}
                onToggleShuffle={toggleShuffle}
                onCycleRepeat={cycleRepeat}
                onExpand={() => setShowFullPlayer(f => !f)}
                onPiP={pipSupported ? handlePiP : undefined}
                deviceID={deviceID}
                deviceModel={deviceModel}
                audioOutput={audioOutput}
                shuffleMode={shuffleMode}
                repeatMode={repeatMode}
              />
            </div>
          </div>
        )}

      </div>

      {/* Right sidebar — Full Player */}
      <div
        className="hidden md:flex flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out"
        style={{ width: showFullPlayer ? '344px' : '0px' }}
      >
        <div className="w-[320px] flex flex-col h-[calc(100%-24px)] flex-shrink-0 rounded-xl overflow-hidden m-3" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.14)' }}>
          {currentSong && (
            <FullPlayer
              title={currentSong.title}
              artistName={currentSong.artistName}
              artwork={artwork}
              primaryColor={primaryColor}
              textColor={textColor}
              playbackTime={playbackTime}
              duration={currentSong.durationSeconds}
              isPaused={isPaused}
              onTogglePlayPause={togglePlayPause}
              onSkipNext={skipNext}
              onSkipPrevious={skipPrevious}
              onToggleShuffle={toggleShuffle}
              onCycleRepeat={cycleRepeat}
              showQueue={showQueue}
              onToggleQueue={() => { setShowFullPlayer(false); setShowQueue(true); setShowLyrics(false); setQueueSource('fullplayer') }}
              showLyrics={showLyrics}
              onToggleLyrics={() => { setShowLyrics(l => !l); setShowQueue(false) }}
              onClose={() => setShowFullPlayer(false)}
              onPiP={pipSupported ? handlePiP : undefined}
              audioOutput={audioOutput}
              deviceModel={deviceModel}
              deviceID={deviceID}
              shuffleMode={shuffleMode}
              repeatMode={repeatMode}
            />
          )}
        </div>
      </div>

      {/* Right sidebar — Queue */}
      <div
        className="hidden md:flex flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out"
        style={{ width: showQueue ? '344px' : '0px' }}
      >
        <div className="w-[320px] flex flex-col h-[calc(100%-24px)] px-5 pt-5 pb-8 flex-shrink-0 rounded-xl m-3" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.14)' }}>
          {/* Fixed header */}
          <div className="flex-shrink-0 flex items-center justify-between px-2 mb-2">
            <span className="text-base font-bold tracking-tight text-[#E8E4FF] transition-all duration-200">
              {queueScrolledPast ? 'Up Next' : 'Now Playing'}
            </span>
            <button
              onClick={() => { setShowQueue(false); if (queueSource === 'fullplayer') setShowFullPlayer(true) }}
              className="p-1 rounded-md text-[#6B6784] hover:text-[#C8C4E0] transition-colors cursor-pointer"
              aria-label="Close queue"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M9 3L3 9M3 3l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {/* Scrollable content */}
          <div ref={queueScrollRef} className="flex flex-col overflow-y-auto flex-1 min-h-0">
            {currentSong && (
              <div ref={currentSongRowRef} className="flex items-center gap-3 px-2 py-3 rounded-lg border-b border-[#18172A]/60 mb-3">
                <div className="relative flex-shrink-0">
                  {artwork ? (
                    <img src={artwork} alt="" className="w-8 h-8 rounded-md object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-md bg-[#1E1C31]" />
                  )}
                  <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full bg-[#0F0E19] flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-white/70 animate-pulse" />
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold tracking-tight text-[#E8E4FF] truncate">{currentSong.title}</p>
                  <p className="text-xs tracking-tight text-[#9B97B8] mt-0.5 truncate">{currentSong.artistName}</p>
                </div>
              </div>
            )}
            {upcoming.length > 0 && (
              <span className="text-base font-bold tracking-tight text-[#E8E4FF] px-2 mb-1 block">Up Next</span>
            )}
            <ul className="flex flex-col list-none p-0 m-0">
              {upcoming.map((song, i) => (
                <li key={i} className="flex-shrink-0">
                  <QueueItem title={song.title} artistName={song.artistName} index={i} artwork={song.artwork} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Right sidebar — Lyrics */}
      <div
        className="hidden md:flex flex-shrink-0 overflow-hidden transition-all duration-300 ease-in-out"
        style={{ width: showLyrics ? '344px' : '0px' }}
      >
        <div className="w-[320px] flex flex-col h-[calc(100%-24px)] px-5 pt-5 pb-8 flex-shrink-0 rounded-xl m-3" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.14)' }}>
          <div className="flex-shrink-0 flex items-center justify-between px-2 mb-2">
            <span className="text-base font-bold tracking-tight text-[#E8E4FF]">Lyrics</span>
            <button
              onClick={() => setShowLyrics(false)}
              className="p-1 rounded-md text-[#6B6784] hover:text-[#C8C4E0] transition-colors cursor-pointer"
              aria-label="Close lyrics"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M9 3L3 9M3 3l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center">
            <p className="text-[11px] text-[#3E3B56] text-center">Lyrics coming soon</p>
          </div>
        </div>
      </div>

      {/* Apple Music link modal */}
      {showAppleMusicModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }}
          onClick={() => { setShowAppleMusicModal(false); setAuthError(null) }}
        >
          <div
            className="relative w-[340px] rounded-2xl p-6 flex flex-col gap-5"
            style={{ background: '#1A1828', border: '1px solid rgba(255,255,255,0.14)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Close */}
            <button
              onClick={() => { setShowAppleMusicModal(false); setAuthError(null) }}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#6B6784] hover:text-[#C8C4E0] transition-colors cursor-pointer"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M9 3L3 9M3 3l6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>

            {/* Icon + heading */}
            <div className="flex flex-col gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(252,60,68,0.12)' }}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M14 3.5C14 3.5 16.5 4.5 16.5 7.5C16.5 10 14.5 11 14.5 11" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="6.5" cy="14.5" r="2.5" stroke="#FC3C44" strokeWidth="1.4" />
                  <circle cx="13" cy="12.5" r="2.5" stroke="#FC3C44" strokeWidth="1.4" />
                  <path d="M9 14.5V6L15.5 4V12" stroke="#FC3C44" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <h2 className="text-[15px] font-bold tracking-tight text-[#E8E4FF]">Link Apple Music</h2>
                <p className="text-[12px] tracking-tight text-[#6B6784] mt-1 leading-relaxed">
                  Connect your Apple Music account to access your library and enable playback on this device.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2">
              {authError && (
                <p className="text-[11px] tracking-tight text-red-400 text-center -mb-1">{authError}</p>
              )}
              <button
                disabled={isAuthorizing}
                onClick={async () => {
                  setAuthError(null)
                  setIsAuthorizing(true)
                  try {
                    const music = await ensureMusicKit()
                    await music.authorize()
                    localStorage.setItem('appleMusicLinked', 'true')
                    setAppleMusicConnected(true)
                    setShowAppleMusicModal(false)
                  } catch {
                    setAuthError('Authorization failed. Please try again.')
                  } finally {
                    setIsAuthorizing(false)
                  }
                }}
                className="w-full py-2.5 rounded-xl text-[13px] font-semibold tracking-tight text-white transition-all duration-150 cursor-pointer hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: '#FC3C44' }}
              >
                {isAuthorizing ? 'Connecting…' : 'Connect'}
              </button>
              <button
                onClick={() => setShowAppleMusicModal(false)}
                className="w-full py-2.5 rounded-xl text-[13px] font-semibold tracking-tight text-[#6B6784] hover:text-[#C8C4E0] transition-colors cursor-pointer"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
