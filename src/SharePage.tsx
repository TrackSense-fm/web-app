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

  const card = 'w-full rounded-2xl border border-[#31326F] bg-[#161837] px-7 py-10 flex flex-col items-center gap-5'

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-10 bg-[#10112A]">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">

        <div className="flex items-center gap-2">
          <img src={logoImg} width="48" height="48" alt="" />
          <span className="text-xl font-semibold text-white">TrackSense Web</span>
        </div>

        {status === 'loading' && (
          <div className={card}>
            <div className="w-14 h-14 rounded-full border-2 border-[#31326F] border-t-white animate-spin" />
            <p className="text-sm text-[#8b8fba]">Verifying code…</p>
          </div>
        )}

        {status === 'valid' && data && (
          <div className={card}>
            <div className='flex w-full'>
              <div className="flex flex-col gap-1 w-full">
                <span className="text-xs text-[#8b8fba]/60 uppercase font-bold tracking-tight">Share code</span>
                <p className="text-sm text-[#8b8fba]">
                  <strong className="font-mono font-bold text-white">{code}</strong>
                </p>
              </div>

              <div className="w-full flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-[#8b8fba]/60 uppercase font-bold tracking-tight">Permissions</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.permissions.map(p => (
                      <span key={p} className="px-2 py-0.5 rounded-md bg-[#31326F]/40 border border-[#31326F] text-xs font-mono text-white">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            { data.permissions.includes("queue") ? <QueueView ownerId={data.ownerUID} /> : null }

            <button
              onClick={() => navigate('/')}
              className="mt-1 px-5 py-2 rounded-lg border border-[#31326F] text-sm text-[#8b8fba] hover:text-white hover:border-[#4a4b9a] transition-colors cursor-pointer"
            >
              Use a different code
            </button>
          </div>
        )}

        {(status === 'invalid' || status === 'error') && (
          <div className={card}>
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
        )}

      </div>
    </main>
  )
}
