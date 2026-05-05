import { useRef, useState, type KeyboardEvent, type ClipboardEvent, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import logoImg from './assets/logo.png'

const CODE_LENGTH = 6

function App() {
  const navigate = useNavigate()
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [flipped, setFlipped] = useState(false)
  const [error, setError] = useState('')
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  const isComplete = digits.every(d => d !== '')

  function handleChange(index: number, e: ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!val) return
    const char = val[val.length - 1]
    const next = [...digits]
    next[index] = char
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
    const next = [...digits]
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i]
    setDigits(next)
    setError('')
    inputRefs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus()
  }

  function handleSubmit() {
    if (!isComplete) { setError('Please enter all 6 characters.'); return }
    navigate(`/share/${digits.join('')}`)
  }

  const cardBase = 'w-full rounded-2xl border border-[#31326F] bg-[#161837] px-7 py-10 flex flex-col items-center gap-5 [backface-visibility:hidden]'

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-10 bg-[#10112A]">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">

        {/* Logo */}
        <div className="flex items-center gap-2">
          <img src={logoImg} width="48" height="48" alt="" />
          <span className="text-xl font-semibold text-white">TrackSense Web</span>
        </div>

        {(
          /* Flip card */
          <div className="w-full [perspective:1200px]">
            <div
              className={[
                'relative w-full [transform-style:preserve-3d] transition-[transform] duration-700',
                flipped ? '[transform:rotateY(180deg)]' : '',
              ].join(' ')}
            >
              {/* ── Front ── */}
              <div className={cardBase}>
                <div className="flex flex-col items-center gap-2 text-center">
                  <h1 className="text-2xl font-semibold text-white">Guest mode</h1>
                  <p className="text-sm text-[#8b8fba]">
                    Enter the share code from the TrackSense mobile app.
                  </p>
                  <button
                    onClick={() => setFlipped(true)}
                    className="inline-flex items-center gap-1 text-xs text-[#8b8fba]/70 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-current text-[9px] font-bold leading-none">i</span>
                    How do I find this?
                  </button>
                </div>

                <div className="flex gap-2 w-full justify-center" role="group" aria-label="6-character code">
                  {digits.map((digit, i) => (
                    <input
                      key={i}
                      ref={el => { inputRefs.current[i] = el }}
                      type="text"
                      inputMode="text"
                      maxLength={2}
                      value={digit}
                      autoFocus={i === 0}
                      autoComplete="off"
                      aria-label={`Character ${i + 1}`}
                      onChange={e => handleChange(i, e)}
                      onKeyDown={e => handleKeyDown(i, e)}
                      onPaste={handlePaste}
                      onFocus={e => e.target.select()}
                      className={[
                        'w-full max-w-[56px] h-14 rounded-xl border-2 text-center font-mono text-xl font-bold uppercase',
                        'text-white outline-none transition-all duration-150 caret-white',
                        digit ? 'border-[#31326F] bg-[#31326F]/40' : 'border-[#31326F]/40 bg-[#10112A]',
                        'focus:border-[#4a4b9a] focus:ring-3 focus:ring-[#31326F]/30',
                      ].join(' ')}
                    />
                  ))}
                </div>

                {error && <p className="text-xs text-red-400" role="alert">{error}</p>}

                <button
                  onClick={handleSubmit}
                  disabled={!isComplete}
                  className={[
                    'w-full py-3 rounded-xl text-sm font-medium text-white transition-all duration-150 cursor-pointer',
                    isComplete
                      ? 'bg-[#31326F] hover:bg-[#3d3e8a] shadow-sm hover:shadow-lg hover:shadow-[#31326F]/30'
                      : 'bg-[#31326F]/40 cursor-not-allowed',
                  ].join(' ')}
                >
                  Continue
                </button>

                <p className="text-xs text-[#8b8fba]/60">Letters and numbers only · Case insensitive</p>
              </div>

              {/* ── Back ── */}
              <div className={[cardBase, 'absolute inset-0 [transform:rotateY(180deg)]'].join(' ')}>
                <div className="flex items-center justify-between w-full">
                  <h2 className="text-base font-semibold text-white">Where's my share code?</h2>
                  <button
                    onClick={() => setFlipped(false)}
                    className="text-[#8b8fba] hover:text-white transition-colors cursor-pointer text-lg leading-none"
                    aria-label="Go back"
                  >
                    ✕
                  </button>
                </div>

                <ol className="flex flex-col gap-4 w-full list-none p-0 m-0">
                  {[
                    { n: 1, text: <span>Open the <strong className="text-white">TrackSense</strong> mobile app.</span> },
                    { n: 2, text: <span>Tap the <strong className="text-white">Profile</strong> avatar on the top left to open Settings.</span> },
                    { n: 3, text: <span>Your 6-character share code will be in the Share section. You can generate a code if you don't have one already.</span> },
                  ].map(({ n, text }) => (
                    <li key={n} className="flex gap-3 text-sm text-[#8b8fba]">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[#31326F]/50 border border-[#31326F] flex items-center justify-center text-xs font-semibold text-white">
                        {n}
                      </span>
                      {text}
                    </li>
                  ))}
                </ol>

                <button
                  onClick={() => setFlipped(false)}
                  className="w-full py-3 rounded-xl text-sm font-medium text-white bg-[#31326F] hover:bg-[#3d3e8a] transition-colors cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )

}

export default App
