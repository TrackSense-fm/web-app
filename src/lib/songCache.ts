const DB_NAME = 'tracksense'
const DB_VERSION = 1
const STORE = 'songs'
const CACHE_KEY = 'library'
const TTL_MS = 24 * 60 * 60 * 1000

interface CacheEntry<T> {
  key: string
  data: T
  timestamp: number
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'key' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function getCachedSongs<T>(): Promise<T[] | null> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).get(CACHE_KEY)
    req.onsuccess = () => {
      const entry = req.result as CacheEntry<T[]> | undefined
      if (!entry || Date.now() - entry.timestamp > TTL_MS) resolve(null)
      else resolve(entry.data)
    }
    req.onerror = () => reject(req.error)
  })
}

export async function cacheSongs<T>(data: T[]): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ key: CACHE_KEY, data, timestamp: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function invalidateSongCache(): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(CACHE_KEY)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
