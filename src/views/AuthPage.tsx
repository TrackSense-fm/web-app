import { useState, useEffect, type KeyboardEvent, type ChangeEvent } from 'react'
import logoImg from '../assets/logo.png'
import { useNavigate } from 'react-router-dom'
import { signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase'

const CODE_LENGTH = 8
const VALIDATE_AUTH_URL = import.meta.env.VITE_VALIDATE_AUTH_URL as string

export default function AuthPage() {
  const navigate = useNavigate()

  useEffect(() => {
    return onAuthStateChanged(auth, user => {
      if (user) navigate('/', { replace: true })
    })
  }, [navigate])

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showHint, setShowHint] = useState(false)

  const isComplete = code.length === CODE_LENGTH

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)
    setCode(val)
    setError('')
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && isComplete) handleSubmit()
  }

  async function handleSubmit() {
    if (!isComplete) { setError('Please enter all 8 characters.'); return }

    setLoading(true)
    setError('')
    try {
      signOut(auth).catch(() => {})
      console.log('[auth] submitting code, url:', VALIDATE_AUTH_URL)
      const res = await fetch(`${VALIDATE_AUTH_URL}?code=${code}`)
      console.log('[auth] response status:', res.status)
      const data = await res.json() as { valid: boolean; customToken?: string; error?: string }
      console.log('[auth] response data:', data)
      if (!data.valid) {
        setError(data.error === 'Code expired'
          ? 'Code expired. Generate a new one in the app.'
          : 'Incorrect code. Please try again.')
        return
      }
      console.log('[auth] signing in with custom token')
      await signInWithCustomToken(auth, data.customToken!)
      console.log('[auth] sign in successful, navigating')
      navigate('/')
    } catch (err: any) {
      console.error('[auth] error:', err)
      console.error('[auth] code:', err?.code, 'message:', err?.message, 'stack:', err?.stack)
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const steps = [
    { n: '01', text: <span>Open <strong className="text-[#0A0914] font-semibold">TrackSense</strong> on your phone.</span> },
    { n: '02', text: <span>Tap your <strong className="text-[#0A0914] font-semibold">Profile</strong> avatar → Settings.</span> },
    { n: '03', text: <span>Copy from the <strong className="text-[#0A0914] font-semibold">Link a Device</strong> section.</span> },
  ]

  return (
    <main className="min-h-screen bg-[#151420] flex items-center justify-center px-5 py-12 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 60%, rgba(100,80,200,0.09) 0%, transparent 65%)' }}
      />
      <div
        className="absolute top-0 inset-x-0 h-64 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(10,9,20,0.5) 0%, transparent 100%)' }}
      />

      <div className="relative flex items-start justify-center gap-4 animate-fade-up w-full">

        {/* Card column */}
        <div className="w-full max-w-xs flex flex-col gap-5 flex-shrink-0">

        <div className="flex items-center gap-2.5 px-1">
          <img src={logoImg} width="28" height="28" alt="" />
          <span className="text-[15px] font-medium text-white/60 tracking-tight">TrackSense Web</span>
        </div>

        {/* Card */}
        <div
          className="w-full rounded-[22px] bg-white overflow-hidden"
          style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05)' }}
        >

          <div className="px-7 pt-7 pb-7 flex flex-col gap-6">

            {/* Heading */}
            <div>
<h1 className="text-[1.75rem] font-bold leading-[1.15] tracking-[-0.02em] text-[#0A0914]">
                Enter your<br />
                <span style={{ fontFamily: "'Montserrat', sans-serif", fontStyle: 'italic' }}>auth code.</span>
              </h1>
              <p className="text-[12px] text-[#9E9AB8] mt-2.5 leading-relaxed">
                Open TrackSense on your phone to find your 8-character code.
              </p>
            </div>

            {/* Input */}
            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                inputMode="text"
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={CODE_LENGTH}
                value={code}
                placeholder="XXXXXXXX"
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                aria-label="8-character auth code"
                className={[
                  'w-full px-4 py-3.5 rounded-xl border text-[18px] font-bold uppercase tracking-[0.22em]',
                  'outline-none transition-all duration-150 text-[#0A0914] placeholder:text-[#D4D1E4] placeholder:tracking-[0.22em]',
                  error
                    ? 'border-red-300 bg-red-50 focus:border-red-400'
                    : 'border-[#E8E6F0] bg-[#F8F7FC] focus:border-[#0A0914]/30 focus:bg-white',
                ].join(' ')}
                style={{ fontFamily: "'Montserrat', monospace" }}
              />
              {error && (
                <p className="text-[11px] text-red-500/80 animate-fade-in" role="alert">{error}</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3">
              <button
                onClick={handleSubmit}
                disabled={!isComplete || loading}
                className={[
                  'w-full py-3 rounded-xl text-[13px] font-semibold tracking-tight',
                  'transition-all duration-200',
                  isComplete && !loading
                    ? 'bg-[#0A0914] text-white hover:bg-[#1a1828] active:scale-[0.99] cursor-pointer'
                    : 'bg-[#F4F2FA] text-[#C2BDDA] cursor-not-allowed',
                ].join(' ')}
              >
                {loading ? 'Signing in…' : 'Sign in →'}
              </button>

              <button
                onClick={() => setShowHint(true)}
                className="flex items-center gap-1.5 text-[11px] text-[#B0ACC8] hover:text-[#7B7898] transition-colors cursor-pointer py-1"
              >
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-current text-[7px] font-bold leading-none flex-shrink-0">i</span>
                Where do I find this?
              </button>

              {/* <button
                onClick={() => navigate('/share')}
                className="text-[11px] text-[#C0BCDA] hover:text-[#9B97B8] transition-colors duration-200 cursor-pointer text-center py-1"
              >
                Use a share code instead
              </button> */}
            </div>
          </div>
        </div>
          <div className="flex items-center justify-center gap-4 px-1">
            <a href="https://tracksense.fm/privacy" target="_blank" rel="noopener noreferrer" className="text-[11px] text-white/30 hover:text-white/60 transition-colors">Privacy</a>
            <span className="text-white/20 text-[10px]">·</span>
            <a href="https://tracksense.fm/support" target="_blank" rel="noopener noreferrer" className="text-[11px] text-white/30 hover:text-white/60 transition-colors">Support</a>
          </div>
        </div>{/* end card column */}

        {/* Hint panel — mt aligns with the card below the logo row */}
        {showHint && (
          <div
            className="w-64 flex-shrink-0 rounded-[22px] bg-white overflow-hidden animate-fade-up mt-[50px]"
            style={{ boxShadow: '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.05)' }}
          >
            <div className="px-6 pt-6 pb-6 flex flex-col gap-6">
              <div className="flex items-start justify-between">
                <h2 className="text-[1.1rem] font-bold leading-tight tracking-[-0.02em] text-[#0A0914]">
                  How to find<br />
                  <span style={{ fontFamily: "'Montserrat', sans-serif", fontStyle: 'italic' }}>your code.</span>
                </h2>
                <button
                  onClick={() => setShowHint(false)}
                  className="text-[#9E9AB8] hover:text-[#0A0914] transition-all cursor-pointer text-[20px] leading-none"
                >
                  ✕
                </button>
              </div>
              <ol className="flex flex-col gap-5 list-none m-0 p-0">
                {steps.map(({ n, text }) => (
                  <li key={n} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-[#F4F2FA] flex items-center justify-center text-[#0A0914] font-bold text-[8px] flex-shrink-0 tabular-nums mt-px">{n}</span>
                    <span className="text-[12px] text-[#9E9AB8] leading-relaxed">{text}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

      </div>
    </main>
  )
}
