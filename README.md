# TrackSense Web

Guest-facing React app for TrackSense — lets anyone view a real-time music queue using a 6-character share code.

## What it does

A user shares their 6-character code. Anyone with the code visits the app, enters it, and sees the owner's currently playing track, upcoming queue, and live playback progress — all updating in real time via Firebase Realtime Database.

Authenticated users also get a full dashboard with library stats, album/artist/genre breakdowns, playlists, and listening history.

## Stack

- **React 19**, React Router 7, TypeScript (strict)
- **Vite** with HMR
- **Tailwind CSS v4** — dark purple theme, utility classes only
- **Firebase SDK v12** — Realtime Database + Analytics
- **Firebase Hosting** — SPA with catch-all rewrite

## Getting started

```bash
npm install
```

Create `.env.local`:

```
VITE_VALIDATE_CODE_URL=<validateShareCode Cloud Function URL>
```

```bash
npm run dev       # localhost:5173
```

## Commands

```bash
npm run dev       # Start dev server
npm run build     # Type-check + production build → dist/
npm run lint      # ESLint
npm run preview   # Preview production build locally
npm run deploy    # Build + deploy to Firebase Hosting (site: tracksense)
```

## Project structure

```
src/
  main.tsx              # Router entry — routes / and /share/:code
  firebase.ts           # Firebase SDK init
  views/
    App.tsx             # Landing page — code entry with flip-card help UI
    AuthPage.tsx        # Authentication
    SharePage.tsx       # Code validation + QueueView rendering
    QueueView.tsx       # Real-time queue display + artwork fetch
    FullPlayer.tsx      # Full playback view
    MiniPlayer.tsx      # Compact playback bar
    dashboard/          # Authenticated dashboard views
      DashboardPage.tsx
      LibraryView.tsx
      AlbumsView.tsx / AlbumDetailView.tsx
      ArtistsView.tsx
      SongsView.tsx / SongDetailView.tsx
      GenresView.tsx
      PlaylistDetailView.tsx
      StatsView.tsx
      AccountView.tsx
```

## Data flow

1. User enters code on `/` → navigates to `/share/:code`
2. `SharePage` calls the `validateShareCode` Cloud Function (`VITE_VALIDATE_CODE_URL`) → receives `ownerUID` + permissions
3. If "queue" permission granted, `QueueView` opens a Realtime Database listener on `users/{ownerUID}/queue`
4. Queue renders live: `currentSongMeta`, `upcomingMeta`, `playbackTime`
5. Album artwork is fetched from the `getArtwork` Cloud Function (hardcoded as `ARTWORK_API` in `QueueView.tsx`)

### Realtime Database schema

```
users/{ownerUID}/queue
  currentSongMeta:  { title, artistName, durationSeconds }
  upcomingMeta:     [{ title, artistName }, ...]
  playbackTime:     number  // seconds elapsed
```

## Firebase

- **Project**: `resonate-ra`
- **Hosting site**: `tracksense`
- Cloud Functions live in a separate repo (`../firebase/functions/`) — not part of this directory

## Environment variables

| Variable | Description |
|---|---|
| `VITE_VALIDATE_CODE_URL` | URL for the `validateShareCode` Cloud Function |

## License

See [LICENSE](LICENSE).
