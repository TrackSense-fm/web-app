import { useEffect, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { ref as dbRef, onValue } from 'firebase/database'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { auth, database, storage } from '../../firebase'
import { useDashboard } from './shared'

type Tab = 'account' | 'photo'

export function AccountView() {
  const { uid, avatarUrl, setAvatarUrl } = useDashboard()
  const user = auth.currentUser!
  const [username, setUsername] = useState('')
  const [appleMusicConnected, setAppleMusicConnected] = useState(() => localStorage.getItem('appleMusicLinked') === 'true')
  const [activeTab, setActiveTab] = useState<Tab>('account')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return onValue(dbRef(database, `users/${uid}/profile/username`), snap => {
      const val = snap.val()
      setUsername(typeof val === 'string' ? val : '')
    })
  }, [uid])

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadError(null)
    try {
      const ref = storageRef(storage, `users/${uid}/profile/avatar.jpg`)
      await uploadBytes(ref, file, { contentType: file.type })
      const url = await getDownloadURL(ref)
      setAvatarUrl(url)
    } catch {
      setUploadError('Upload failed. Please try again.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="flex-1 px-5">
      <div className="max-w-sm flex flex-col gap-5">

        {/* Tab picker */}
        <div className="flex gap-1 mt-4">
          {(['account', 'photo'] as Tab[]).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={[
                'px-3 py-1.5 rounded-full text-[13px] font-semibold tracking-tight transition-all duration-150 cursor-pointer capitalize',
                activeTab === tab
                  ? 'bg-white/[0.08] text-[#E8E4FF] font-bold'
                  : 'text-[#534F6E] hover:text-[#9B97B8] font-medium',
              ].join(' ')}
            >
              {tab === 'photo' ? 'Profile Photo' : 'Account'}
            </button>
          ))}
        </div>

        {activeTab === 'account' && (
          <>
            {/* Account info */}
            <div className="rounded-xl border border-[#1E1C2C] bg-[#0F0E19]/60 divide-y divide-[#1E1C2C]">
              <div className="px-5 py-4 flex flex-col gap-0.5">
                <span className="text-[10px] font-bold uppercase tracking-tight text-[#3E3B56]">Display name</span>
                <span className="text-sm tracking-tight text-[#C8C4E0]">{user.displayName || '—'}</span>
              </div>
              <div className="px-5 py-4 flex flex-col gap-0.5">
                <span className="text-[10px] font-bold uppercase tracking-tight text-[#3E3B56]">Username</span>
                <span className="text-sm tracking-tight text-[#C8C4E0]">{username ? `@${username}` : '—'}</span>
              </div>
              <div className="px-5 py-4 flex flex-col gap-0.5">
                <span className="text-[10px] font-bold uppercase tracking-tight text-[#3E3B56]">Email</span>
                <span className="text-sm tracking-tight text-[#C8C4E0]">{user.email ?? '—'}</span>
              </div>
              <div className="px-5 py-4 flex flex-col gap-0.5">
                <span className="text-[10px] font-bold uppercase tracking-tight text-[#3E3B56]">User ID</span>
                <span className="text-xs font-mono text-[#534F6E] break-all">{uid}</span>
              </div>
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-tight text-[#3E3B56]">Apple Music</span>
                  <div className="flex items-center gap-2">
                    {appleMusicConnected && (
                      <span className="relative flex-shrink-0 w-2 h-2">
                        <span className="absolute inset-0 rounded-full animate-ping" style={{ background: '#34C759', opacity: 0.4 }} />
                        <span className="relative block w-2 h-2 rounded-full" style={{ background: '#34C759' }} />
                      </span>
                    )}
                    <span className="text-sm tracking-tight text-[#C8C4E0]">
                      {appleMusicConnected ? 'Connected' : 'Not connected'}
                    </span>
                  </div>
                </div>
                {appleMusicConnected && (
                  <button
                    onClick={() => {
                      localStorage.removeItem('appleMusicLinked')
                      setAppleMusicConnected(false)
                    }}
                    className="text-[11px] font-semibold tracking-tight text-[#6B6784] hover:text-red-400 transition-colors cursor-pointer"
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </div>

            <button
              onClick={() => signOut(auth)}
              className="w-full py-3 rounded-xl border border-red-900/40 text-sm font-semibold tracking-tight text-red-400 hover:bg-red-950/30 hover:border-red-800/60 transition-all duration-150 cursor-pointer"
            >
              Sign out
            </button>

            <p className="text-[11px] tracking-tight text-[#3E3B56] text-center">TrackSense.fm v{__APP_VERSION__}</p>
          </>
        )}

        {activeTab === 'photo' && (
          <div className="flex flex-col items-center gap-6 pt-4">
            {/* Current avatar */}
            <div
              onClick={() => !uploading && fileInputRef.current?.click()}
              className="relative group cursor-pointer"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="w-28 h-28 rounded-full object-cover"
                  style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.6)' }}
                />
              ) : (
                <div className="w-28 h-28 rounded-full bg-[#1E1C31]" />
              )}
              <div className="absolute inset-0 rounded-full flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity">
                {uploading ? (
                  <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-white/80 animate-spin" />
                ) : (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 13V7M7 10l3-3 3 3" />
                    <path d="M3 17h14" />
                  </svg>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <button
                onClick={() => !uploading && fileInputRef.current?.click()}
                disabled={uploading}
                className="px-5 py-2 rounded-full text-sm font-semibold tracking-tight bg-white/[0.06] text-[#E8E4FF] hover:bg-white/[0.10] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? 'Uploading…' : 'Choose Photo'}
              </button>
              <p className="text-[11px] tracking-tight text-[#3E3B56]">JPG, PNG or WEBP</p>
            </div>

            {uploadError && (
              <p className="text-[12px] tracking-tight text-red-400">{uploadError}</p>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        )}

      </div>
      <div className="h-24 flex-shrink-0" />
    </div>
  )
}
