import { signInAnonymously } from 'firebase/auth'
import { auth } from '../firebase'

declare const MusicKit: {
  configure(config: { developerToken: string; app: { name: string; build: string; iconURL?: string } }): Promise<void>
  getInstance(): MusicKitInstance
}

export interface MusicKitInstance {
  isAuthorized: boolean
  authorize(): Promise<string>
  api: {
    music(path: string, params?: Record<string, unknown>): Promise<{ data: { data: MKResource[] } }>
  }
}

export interface MKResource {
  id: string
  type: string
  attributes: Record<string, unknown>
}

let configured = false

// getMusicToken requires a signed-in caller. Guests on the share page are
// anonymous, so fall back to anonymous sign-in if no one is signed in yet.
async function idToken(): Promise<string> {
  await auth.authStateReady()
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user
  return user.getIdToken()
}

export async function ensureMusicKit(): Promise<MusicKitInstance> {
  if (!configured) {
    const res = await fetch('https://getmusictoken-6jveqlm3va-uc.a.run.app', {
      headers: { Authorization: `Bearer ${await idToken()}` },
    })
    if (!res.ok) throw new Error('Failed to fetch MusicKit token')
    const { token } = await res.json()
    await MusicKit.configure({ developerToken: token, app: { name: 'TrackSense.fm', build: '1.0', iconURL: `${window.location.origin}/favicon-64.png` } })
    configured = true
  }
  return MusicKit.getInstance()
}

export function artworkUrl(url: string | undefined, size: number): string | null {
  if (!url) return null
  return url.replace('{w}', String(size)).replace('{h}', String(size))
}
