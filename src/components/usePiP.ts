import { useCallback, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { ReactElement } from 'react'

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow(opts?: { width?: number; height?: number }): Promise<Window & typeof globalThis>
    }
  }
}

export function usePiP() {
  const pipWin = useRef<(Window & typeof globalThis) | null>(null)
  const pipRoot = useRef<Root | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  const isSupported = typeof window !== 'undefined' && 'documentPictureInPicture' in window

  const open = useCallback(async (initial: ReactElement): Promise<boolean> => {
    if (!window.documentPictureInPicture) return false

    if (pipWin.current && !pipWin.current.closed) {
      pipRoot.current?.render(initial)
      return true
    }

    try {
      const win = await window.documentPictureInPicture.requestWindow({ width: 360, height: 200 })
      pipWin.current = win

      // Copy all stylesheets (Tailwind, keyframes, fonts) from the main document
      ;[...document.styleSheets].forEach(sheet => {
        try {
          if (sheet.href) {
            const link = win.document.createElement('link')
            link.rel = 'stylesheet'
            link.href = sheet.href
            win.document.head.appendChild(link)
          } else {
            const style = win.document.createElement('style')
            style.textContent = [...sheet.cssRules].map(r => r.cssText).join('\n')
            win.document.head.appendChild(style)
          }
        } catch {}
      })

      const style = win.document.createElement('style')
      style.textContent = `*{box-sizing:border-box;margin:0;padding:0}html,body{width:100%;height:100%;overflow:hidden;background:#151420;font-family:'Montserrat',system-ui,sans-serif}@keyframes pip-bar{0%{height:4px}100%{height:14px}}`
      win.document.head.appendChild(style)

      const container = win.document.createElement('div')
      container.style.cssText = 'width:100%;height:100%'
      win.document.body.appendChild(container)

      const root = createRoot(container)
      pipRoot.current = root
      root.render(initial)

      win.addEventListener('resize', () => win.resizeTo(360, 136))

      win.addEventListener('pagehide', () => {
        pipWin.current = null
        pipRoot.current = null
        setIsOpen(false)
      })

      setIsOpen(true)
      return true
    } catch {
      return false
    }
  }, [])

  const update = useCallback((element: ReactElement) => {
    if (pipRoot.current && pipWin.current && !pipWin.current.closed) {
      pipRoot.current.render(element)
    }
  }, [])

  const close = useCallback(() => {
    pipWin.current?.close()
    pipWin.current = null
    pipRoot.current = null
    setIsOpen(false)
  }, [])

  return { isSupported, isOpen, open, update, close }
}
