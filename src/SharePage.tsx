import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import logoImg from './assets/logo.png'
import QueueView from './components/QueueView'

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

  useEffect(() => {
    if (!code) { setStatus('invalid'); return }

    const controller = new AbortController()

    fetch(`${VALIDATE_URL}/${code}`, { signal: controller.signal })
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

  const centeredCard = 'w-full rounded-2xl border border-[#31326F] bg-[#161837] px-7 py-10 flex flex-col items-center gap-5'

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-[#10112A] flex flex-col">

      {/* ── Header ── */}
      <header className="flex items-center justify-between px-6 md:px-10 py-4 md:py-5 border-b border-[#31326F]/30">
        {/* Logo — always top-left */}
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
          aria-label="Go home"
        >
          <img src={logoImg} width="36" height="36" alt="" />
          <span className="text-base font-semibold text-white">TrackSense Web</span>
        </button>

        {/* Code + permissions — desktop only, top-right when valid */}
        {status === 'valid' && data && (
          <div className="hidden md:flex items-center gap-6">
            <div className="flex flex-col gap-0.5 text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50">Share code</span>
              <span className="font-mono font-bold text-white text-sm">{code}</span>
            </div>

            <div className="flex flex-col gap-1 text-right">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50">Permissions</span>
              <div className="flex gap-1.5 justify-end">
                {data.permissions.map(p => (
                  <span key={p} className="px-2 py-0.5 rounded-md bg-[#31326F]/40 border border-[#31326F] text-xs font-mono text-white">
                    {p}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-lg border border-[#31326F] text-xs text-[#8b8fba] hover:text-white hover:border-[#4a4b9a] transition-colors cursor-pointer"
            >
              Change code
            </button>
          </div>
        )}
      </header>

      {/* ── Main content ── */}
      <main className="flex-1 flex md:min-h-0">

        {/* Loading */}
        {status === 'loading' && (
          <div className="flex-1 flex items-center justify-center px-6 py-10">
            <div className={centeredCard + ' max-w-sm'}>
              <div className="w-14 h-14 rounded-full border-2 border-[#31326F] border-t-white animate-spin" />
              <p className="text-sm text-[#8b8fba]">Verifying code…</p>
            </div>
          </div>
        )}

        {/* Valid — mobile: card layout; desktop: full-area layout */}
        {status === 'valid' && data && (
          <>
            {/* Mobile card */}
            <div className="md:hidden flex-1 flex items-start justify-center px-6 py-8">
              <div className="w-full max-w-sm flex flex-col gap-5">
                <div className="rounded-2xl border border-[#31326F] bg-[#161837] px-5 py-5 flex flex-col gap-3">
                  <div className="flex justify-between">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50">Share code</span>
                      <span className="font-mono font-bold text-white text-sm">{code}</span>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50">Permissions</span>
                      <div className="flex flex-wrap gap-1.5 justify-end">
                        {data.permissions.map(p => (
                          <span key={p} className="px-2 py-0.5 rounded-md bg-[#31326F]/40 border border-[#31326F] text-xs font-mono text-white">
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {data.permissions.includes('queue') && <QueueView ownerId={data.ownerUID} />}

                <button
                  onClick={() => navigate('/')}
                  className="w-full py-2.5 rounded-lg border border-[#31326F] text-sm text-[#8b8fba] hover:text-white hover:border-[#4a4b9a] transition-colors cursor-pointer"
                >
                  Use a different code
                </button>
              </div>
            </div>

            {/* Desktop full area */}
            <div className="hidden md:flex flex-1 min-h-0 justify-center px-10 py-10">
              <div className="w-full max-w-3xl flex flex-col min-h-0">
                {data.permissions.includes('queue') ? (
                  <QueueView ownerId={data.ownerUID} />
                ) : (
                  <div className="flex flex-col items-center gap-2 py-16 text-center">
                    <p className="text-sm font-semibold text-[#8b8fba]">No queue access</p>
                    <p className="text-xs text-[#8b8fba]/50">This share code doesn't include queue permissions.</p>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Invalid / Error */}
        {(status === 'invalid' || status === 'error') && (
          <div className="flex-1 flex items-center justify-center px-6 py-10">
            <div className={centeredCard + ' max-w-sm'}>
              <div className="w-14 h-14 rounded-full flex items-center justify-center text-2xl bg-red-900/20 text-red-400 border border-red-900/50">
                ✕
              </div>
              <div className="flex flex-col items-center gap-1 text-center">
                <h1 className="text-2xl font-semibold text-white">
                  {status === 'error' ? 'Something went wrong' : 'Invalid code'}
                </h1>
                <p className="text-sm text-[#8b8fba]">
                  {status === 'error'
                    ? 'Could not reach the server. Check your connection and try again.'
                    : `The code ${code} wasn't found. It may have expired or been regenerated.`}
                </p>
              </div>
              <button
                onClick={() => navigate('/')}
                className="w-full py-3 rounded-xl text-sm font-medium text-white bg-[#31326F] hover:bg-[#3d3e8a] transition-colors cursor-pointer"
              >
                Try a different code
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  )
}
