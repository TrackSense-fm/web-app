import { useRef, useState, type KeyboardEvent, type ClipboardEvent, type ChangeEvent } from 'react'
import logoImg from '../assets/logo.png'
import { useNavigate } from 'react-router-dom'

const CODE_LENGTH = 6

function App() {
  const navigate = useNavigate()

  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [showHint, setShowHint] = useState(false)
  const [error, setError] = useState('')
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  const isComplete = digits.every(d => d !== '')

  function handleChange(index: number, e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!val) return
    const next = [...digits]
    next[index] = val[val.length - 1]
    setDigits(next)
    setError('')
    if (index < CODE_LENGTH - 1) inputRefs.current[index + 1]?.focus()
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits]
        next[index] = ''
        setDigits(next)
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus()
        const next = [...digits]
        next[index - 1] = ''
        setDigits(next)
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus()
    } else if (e.key === 'Enter' && isComplete) {
      handleSubmit()
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const pasted = e.clipboardData
      .getData('text')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, CODE_LENGTH)
    if (!pasted) return
    const next = Array(CODE_LENGTH).fill('')
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i]
    setDigits(next)
    setError('')
    inputRefs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus()
  }

  function handleSubmit() {
    if (!isComplete) { setError('Please enter all 6 characters.'); return }
    navigate(`/share/${digits.join('')}`)
  }

  function renderBox(i: number) {
    const filled = !!digits[i]
    return (
      <input
        key={i}
        ref={el => { inputRefs.current[i] = el }}
        type="text"
        inputMode="text"
        maxLength={2}
        value={digits[i]}
        autoFocus={i === 0}
        autoComplete="off"
        aria-label={`Character ${i + 1}`}
        onChange={e => handleChange(i, e)}
        onKeyDown={e => handleKeyDown(i, e)}
        onPaste={handlePaste}
        onFocus={e => e.target.select()}
        className={[
          'w-12 h-14 rounded-xl border text-center text-lg font-bold uppercase',
          'outline-none caret-transparent select-none tracking-tight',
          'transition-all duration-200 ease-out',
          filled
            ? 'border-white/60 bg-white/[0.08] text-white'
            : 'border-[#1E1C31] bg-[#16152A] text-white',
          'focus:border-white/50 focus:bg-white/[0.06]',
        ].join(' ')}
        style={filled ? { boxShadow: '0 0 20px rgba(255,255,255,0.12)' } : undefined}
      />
    )
  }

  return (
    <main className="min-h-screen bg-[#151420] flex items-center justify-center px-6 py-16 relative overflow-hidden">
      {/* Background radial glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 60%, rgba(100,80,200,0.09) 0%, transparent 65%)' }}
      />
      {/* Subtle top vignette */}
      <div
        className="absolute top-0 inset-x-0 h-64 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, rgba(10,9,20,0.5) 0%, transparent 100%)' }}
      />

      <div className="relative w-full max-w-sm flex flex-col gap-12 animate-fade-up">

        <div className="flex items-center gap-2.5">
          <img src={logoImg} width="32" height="32" alt="" />
          <span className="text-[14px] font-normal text-[#E8E4FF] tracking-tight">TrackSense Web</span>
        </div>

        <div className="flex flex-col gap-10">
          <div>
            <h1 className="text-[2.75rem] font-bold leading-tight tracking-tight text-white">
              Enter a<br />
              <span style={{ fontFamily: "'Montserrat', sans-serif", fontStyle: 'italic', color: 'white' }}>
                share code.
              </span>
            </h1>
            <p className="text-[13px] text-[#534F6E] mt-3 leading-relaxed">
              Enter the 6-character code that was shared with you.
            </p>
          </div>

          <div className="flex items-center gap-3" role="group" aria-label="6-character share code">
            <div className="flex gap-2">
              {Array.from({ length: 3 }, (_, i) => renderBox(i))}
            </div>
            <div className="w-px h-6 bg-[#1E1C31] flex-shrink-0" aria-hidden="true" />
            <div className="flex gap-2">
              {Array.from({ length: 3 }, (_, i) => renderBox(i + 3))}
            </div>
          </div>

          {error && (
            <p className="text-[11px] text-red-400/80 -mt-6 animate-fade-in" role="alert">{error}</p>
          )}

          <div className="flex flex-col gap-4">
            <button
              onClick={handleSubmit}
              disabled={!isComplete}
              className={[
                'w-full py-3.5 rounded-xl text-[13px] font-semibold cursor-pointer tracking-tight',
                'transition-all duration-300 ease-out',
                isComplete
                  ? 'bg-white text-[#0F0E19] hover:bg-[#F0EEFF] active:scale-[0.98]'
                  : 'bg-[#16152A] border border-[#1E1C31] text-[#3E3B56] cursor-not-allowed',
              ].join(' ')}
              style={isComplete ? { boxShadow: '0 0 32px rgba(255,255,255,0.06)' } : undefined}
            >
              Continue →
            </button>

            <div className="flex flex-col items-center gap-3 pt-1">
              <button
                onClick={() => navigate('/auth')}
                className="text-[11px] text-[#3E3B56] hover:text-[#7B7898] transition-colors duration-200 cursor-pointer text-center py-1"
              >
                I want to sign in
              </button>
              <button
                onClick={() => setShowHint(h => !h)}
                className="text-[11px] text-[#3E3B56] hover:text-[#7B7898] transition-colors duration-200 cursor-pointer inline-flex items-center gap-1.5"
              >
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-current text-[8px] font-bold leading-none shrink-0">i</span>
                Where do I find this?
              </button>

              {showHint && (
                <div className="w-full bg-[#16152A] border border-[#1E1C31] rounded-xl px-4 py-4 animate-fade-up">
                  <ol className="space-y-3 list-none">
                    {[
                      { n: '01', text: <span>Open <strong className="text-white font-medium">TrackSense</strong> on your phone.</span> },
                      { n: '02', text: <span>Tap your <strong className="text-white font-medium">Profile</strong> avatar → Settings.</span> },
                      { n: '03', text: <span>Copy from the <strong className="text-white font-medium">Share</strong> section.</span> },
                    ].map(({ n, text }) => (
                      <li key={n} className="flex gap-3 text-[12px] text-[#534F6E]">
                        <span className="text-white font-semibold text-[10px] pt-0.5 flex-shrink-0 tabular-nums">{n}</span>
                        {text}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

export default App
