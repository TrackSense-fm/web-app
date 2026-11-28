import { getIdToken } from '../firebase'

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

export async function ensureMusicKit(): Promise<MusicKitInstance> {
  if (!configured) {
    const res = await fetch('https://getmusictoken-6jveqlm3va-uc.a.run.app', {
      headers: { Authorization: `Bearer ${await getIdToken()}` },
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
