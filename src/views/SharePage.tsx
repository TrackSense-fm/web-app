import { useEffect, useState } from 'react'
import logoImg from '../assets/logo.png'
import { useParams, useNavigate } from 'react-router-dom'
import { ref as storageRef, getDownloadURL } from 'firebase/storage'
import { storage, getIdToken } from '../firebase'
import { QueueItem } from '../components/QueueView'
import { MiniPlayer } from '../components/MiniPlayer'
import { FullPlayer } from '../components/FullPlayer'
import { useQueueData } from '../components/useQueueData'
import { useWebPlayback } from '../components/useWebPlayback'
import { usePiP } from '../components/usePiP'
import { PiPPlayer } from '../components/PiPPlayer'
import { DevicesSheet } from '../components/DevicesSheet'

const VALIDATE_URL = import.meta.env.VITE_VALIDATE_CODE_URL as string

type Status = 'loading' | 'valid' | 'invalid' | 'error'

type ValidData = {
  ownerUID: string
  permissions: string[]
}

export default function SharePage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<ValidData | null>(null)
  const [showQueue, setShowQueue] = useState(false)
  const [showFullPlayer, setShowFullPlayer] = useState(false)
  const [showDevices, setShowDevices] = useState(false)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const { loading: queueLoading, currentSong, upcoming, artwork, artworkDataUrl, primaryColor, textColor, isPaused, playbackTime, playbackTimestamp, audioOutput, deviceModel, deviceID, shuffleMode, repeatMode, togglePlayPause, skipNext, skipPrevious, toggleShuffle, cycleRepeat, devices, activeDevice, myDeviceId, isActiveWebClient, currentSongID, queueIDs } = useQueueData(data?.ownerUID ?? '')

  useWebPlayback({
    ownerId: data?.ownerUID ?? '',
    isActive: isActiveWebClient,
    currentSongID,
    playbackTime,
    playbackTimestamp,
    isPlaying: !isPaused,
    queueIDs,
    myDeviceId,
  })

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
      audioOutput={audioOutput}
      deviceModel={deviceModel}
      deviceID={deviceID}
    />
  ) : null

  useEffect(() => {
    if (pipOpen && pipElement) updatePiP(pipElement)
  }, [pipOpen, currentSong?.title, currentSong?.artistName, artworkDataUrl, artwork, playbackTime, isPaused, primaryColor, currentSong?.durationSeconds, shuffleMode, repeatMode])

  const handlePiP = () => { if (pipElement) openPiP(pipElement) }

  useEffect(() => {
    if (!data?.ownerUID) return
    getDownloadURL(storageRef(storage, `users/${data.ownerUID}/profile/avatar.jpg`))
      .then(url => setAvatarUrl(url))
      .catch(() => setAvatarUrl(null))
  }, [data?.ownerUID])

  useEffect(() => {
    if (!code) { setStatus('invalid'); return }

    const controller = new AbortController()

    // Validating also grants this (possibly anonymous) user access to the
    // owner's queue, so it has to carry the user's ID token.
    getIdToken()
      .then(token => fetch(`${VALIDATE_URL}/${code}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${token}` },
      }))
      .then(res => res.json())
      .then((res: { valid: boolean } & Partial<ValidData>) => {
        if (res.valid) {
          setData({ ownerUID: res.ownerUID!, permissions: res.permissions! })
          setStatus('valid')
        } else {
          setStatus('invalid')
        }
      })
      .catch(err => {
        if (err.name !== 'AbortError') setStatus('error')
      })

    return () => controller.abort()
  }, [code])

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-[#151420] flex flex-col">

      {/* Header */}
      <header className="flex items-center justify-between px-6 md:px-10 py-4 md:py-5 border-b border-[#1E1C2C] animate-fade-in">
        <button
          onClick={() => navigate('/share')}
          className="flex items-center gap-2.5 group transition-opacity duration-200 hover:opacity-75"
          aria-label="Go home"
        >
          <img src={logoImg} width="36" height="36" alt="" />
          <span className="text-[14px] font-normal text-white group-hover:text-[#F0EEFF] transition-colors">TrackSense.fm</span>
        </button>

        {status === 'valid' && data && (
          <div className="hidden md:flex items-center gap-6">
            {avatarUrl && (
              <img
                src={avatarUrl}
                alt=""
                className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
              />
            )}

            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-tight text-[#6B6784]">Code</p>
              <p className="font-bold text-white text-sm tracking-tight">{code}</p>
            </div>

            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-tight text-[#6B6784] mb-1">Access</p>
              <div className="flex gap-1.5 justify-end">
                {data.permissions.map(p => (
                  <span key={p} className="px-2 py-0.5 rounded bg-white/10 border border-white/30 text-[11px] font-bold text-white uppercase tracking-tight">
                    {p}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => navigate('/share')}
              className="px-3 py-1.5 rounded-lg border border-[#2E2B46] text-xs font-semibold text-[#9B97B8] hover:text-white hover:border-white transition-all cursor-pointer"
            >
              Change
            </button>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="flex-1 flex md:min-h-0">

        {/* Loading */}
        {status === 'loading' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 animate-fade-in">
            <div className="w-8 h-8 rounded-full border-2 border-[#2E2B46] border-t-white animate-spin" />
            <p className="text-xs font-semibold uppercase tracking-tight text-[#6B6784]">Verifying…</p>
          </div>
        )}

        {/* Valid */}
        {status === 'valid' && data && (
          <>
            {/* Mobile */}
            <div className="md:hidden flex-1 flex items-start justify-center px-5 py-6 animate-fade-up">
              <div className="w-full max-w-sm flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {avatarUrl && (
                      <img
                        src={avatarUrl}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                        style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}
                      />
                    )}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-tight text-[#6B6784]">Code</p>
                      <p className="font-bold text-white text-sm tracking-tight mt-0.5">{code}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {data.permissions.map(p => (
                      <span key={p} className="px-2 py-0.5 rounded bg-white/10 border border-white/30 text-[11px] font-bold text-white uppercase tracking-tight">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>

                {data.permissions.includes('queue') && (
                  queueLoading ? (
                    <div className="h-20 rounded-full bg-[#16152A] animate-pulse" />
                  ) : currentSong ? (
                    <div
                      className="overflow-hidden transition-[max-height] duration-300 ease-in-out"
                      style={{ maxHeight: showFullPlayer ? '0px' : '100px' }}
                    >
                      <div
                        className="transition-transform duration-300 ease-in-out"
                        style={{ transform: showFullPlayer ? 'translateY(100%)' : 'translateY(0)' }}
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
                          onDevices={() => { setShowDevices(d => !d); setShowFullPlayer(false) }}
                          audioOutput={audioOutput}
                          deviceModel={deviceModel}
                          shuffleMode={shuffleMode}
                          repeatMode={repeatMode}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-center text-[#6B6784] py-4">Nothing playing</p>
                  )
                )}

                <button
                  onClick={() => navigate('/share')}
                  className="w-full py-3 rounded-xl border border-[#2E2B46] text-sm font-semibold text-[#9B97B8] hover:text-white hover:border-white transition-all cursor-pointer"
                >
                  Use a different code
                </button>
              </div>
            </div>

            {/* Desktop */}
            <div className="hidden md:flex flex-1 min-h-0 animate-fade-up relative">
              <div className="flex-1 flex justify-center px-10 py-10 min-w-0">
                <div className="w-full max-w-3xl flex flex-col min-h-0">
                  {data.permissions.includes('queue') ? (
                    queueLoading ? (
                      <div className="h-20 rounded-full bg-[#16152A] animate-pulse" />
                    ) : currentSong ? (
                      <div
                        className="overflow-hidden transition-[max-height] duration-300 ease-in-out"
                        style={{ maxHeight: showFullPlayer ? '0px' : '100px' }}
                      >
                        <div
                          className="transition-transform duration-300 ease-in-out"
                          style={{ transform: showFullPlayer ? 'translateY(100%)' : 'translateY(0)' }}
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
                            onToggleQueue={() => { setShowQueue(q => !q); setShowFullPlayer(false) }}
                            onTogglePlayPause={togglePlayPause}
                            onSkipNext={skipNext}
                            onSkipPrevious={skipPrevious}
                            onToggleShuffle={toggleShuffle}
                            onCycleRepeat={cycleRepeat}
                            onExpand={() => { setShowFullPlayer(f => !f); setShowQueue(false) }}
                            onPiP={pipSupported ? handlePiP : undefined}
                            onDevices={() => { setShowDevices(d => !d); setShowFullPlayer(false) }}
                            audioOutput={audioOutput}
                            deviceModel={deviceModel}
                            shuffleMode={shuffleMode}
                            repeatMode={repeatMode}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2 py-20 text-center">
                        <p className="text-[9px] font-semibold uppercase tracking-tight text-[#6B6784]">Nothing playing</p>
                        <p className="text-[11px] text-[#534F6E] mt-0.5">Start playing something in TrackSense.fm to see your queue here.</p>
                      </div>
                    )
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-20 text-center">
                      <p className="text-sm font-bold uppercase tracking-tight text-[#6B6784]">No queue access</p>
                      <p className="text-xs text-[#6B6784] mt-1">This share code doesn't include queue permissions.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Floating sidebar */}
              <div
                className={[
                  'fixed top-[77px] right-0 bottom-0 z-40 w-80 flex flex-col',
                  'bg-[#0E0D1B]/90 backdrop-blur-xl border-l border-[#1E1C2C]',
                  'transition-transform duration-300 ease-in-out',
                  showQueue ? 'translate-x-0' : 'translate-x-full',
                ].join(' ')}
              >
                {/* Song details */}
                {currentSong && (
                  <div className="flex-shrink-0 p-5 border-b border-[#1E1C2C]">
                    {artwork && (
                      <img
                        src={artwork}
                        alt=""
                        className="w-full aspect-square object-cover rounded-xl mb-4"
                        style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.6)' }}
                      />
                    )}
                    <p className="text-sm font-bold text-white leading-snug truncate">{currentSong.title}</p>
                    <p className="text-xs font-light text-[#9B97B8] mt-0.5 truncate">{currentSong.artistName}</p>
                  </div>
                )}

                {/* Queue list */}
                <div className="flex flex-col min-h-0 flex-1 px-4 py-4 gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-tight text-[#6B6784] flex-shrink-0">Up Next</span>
                  <ul className="flex flex-col overflow-y-auto list-none p-0 m-0">
                    {upcoming.map((song, i) => (
                      <li key={i} className="flex-shrink-0">
                        <QueueItem title={song.title} artistName={song.artistName} index={i} artwork={song.artwork} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Error / Invalid */}
        {(status === 'invalid' || status === 'error') && (
          <div className="flex-1 flex items-center justify-center px-6 py-10 animate-fade-up">
            <div className="w-full max-w-xs flex flex-col items-center gap-6 text-center">
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-red-950/50 text-red-400 border border-red-900/40 text-lg font-bold">
                ✕
              </div>
              <div>
                <h1 className="text-2xl font-black text-white">
                  {status === 'error' ? 'Something went wrong' : 'Invalid code'}
                </h1>
                <p className="text-sm text-[#6B6784] mt-2 leading-relaxed">
                  {status === 'error'
                    ? 'Could not reach the server. Check your connection and try again.'
                    : `The code "${code}" wasn't found. It may have expired or been regenerated.`}
                </p>
              </div>
              <button
                onClick={() => navigate('/share')}
                className="w-full py-4 rounded-xl text-sm font-bold bg-white text-[#151420] hover:bg-[#F0EEFF] transition-colors duration-200 cursor-pointer"
              >
                Try a different code →
              </button>
            </div>
          </div>
        )}

      </main>

      {/* Devices — fixed right sidebar on SharePage */}
      <div
        className="fixed top-[73px] right-0 bottom-0 z-40 flex flex-col w-80 transition-transform duration-300 ease-in-out overflow-hidden"
        style={{
          background: '#0E0D1B',
          borderLeft: '1px solid #1E1C2C',
          transform: showDevices ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        <div className="px-5 pt-5 pb-8">
          <DevicesSheet
            devices={devices}
            activeDevice={activeDevice}
            onClose={() => setShowDevices(false)}
            primaryColor={primaryColor}
          />
        </div>
      </div>

      {/* Full player — fixed right sidebar on SharePage */}
      <div
        className="fixed top-[73px] right-0 bottom-0 z-40 flex flex-col w-80 transition-transform duration-300 ease-in-out overflow-hidden"
        style={{
          background: '#0E0D1B',
          borderLeft: '1px solid #1E1C2C',
          transform: showFullPlayer ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        {currentSong && (
          <FullPlayer
            title={currentSong.title}
            artistName={currentSong.artistName}
            artwork={artwork}
            primaryColor={primaryColor}
            playbackTime={playbackTime}
            duration={currentSong.durationSeconds}
            isPaused={isPaused}
            onTogglePlayPause={togglePlayPause}
            onSkipNext={skipNext}
            onSkipPrevious={skipPrevious}
            onToggleShuffle={toggleShuffle}
            onCycleRepeat={cycleRepeat}
            showQueue={showQueue}
            onToggleQueue={() => { setShowQueue(q => !q); setShowFullPlayer(false) }}
            onClose={() => setShowFullPlayer(false)}
            onPiP={pipSupported ? handlePiP : undefined}
            onDevices={() => { setShowDevices(d => !d); setShowFullPlayer(false) }}
            audioOutput={audioOutput}
            deviceModel={deviceModel}
            shuffleMode={shuffleMode}
            repeatMode={repeatMode}
          />
        )}
      </div>
    </div>
  )
}
