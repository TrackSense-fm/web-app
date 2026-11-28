# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server (localhost:5173)
npm run build     # Type-check + production build (output: dist/)
npm run lint      # ESLint check
npm run preview   # Preview production build locally
npm run deploy    # Build + deploy to Firebase Hosting (site: tracksense)
```

No test suite is configured yet.

## Architecture

**TrackSense Web** is an authenticated web companion for the TrackSense iOS app. Users sign in with an 8-character device-link code (generated in the iOS app) to access a full dashboard mirroring their listening data.

> The guest-facing share-code flow (`src/views/App.tsx`, `src/views/SharePage.tsx`) exists but its routes are currently commented out in `main.tsx`. Guests get access only after `validateShareCode` (called with their Firebase ID token) writes a 24-hour grant to `users/{owner}/guests/{guestUID}`; see `../firebase/database.rules.json`.

### Auth Flow

1. User visits `/auth`, enters 8-char code → `VITE_VALIDATE_AUTH_URL` Cloud Function returns a Firebase custom token
2. `signInWithCustomToken` signs them into Firebase Auth
3. Redirect to `/` → `DashboardPage` (requires auth; unauthenticated users are redirected back to `/auth`)

### Routes

All authenticated routes are nested under `DashboardPage`:

| Path | View |
|---|---|
| `/stats` | StatsView |
| `/songs` | SongsView |
| `/songs/i/:id` | SongDetailView (library song) |
| `/songs/c/:id` | CatalogSongView (catalog song) |
| `/albums` | AlbumsView |
| `/albums/l/:id` | AlbumDetailView |
| `/playlists/p/:id` | PlaylistDetailView |
| `/artists` | ArtistsView |
| `/genres` | GenresView |
| `/library` | LibraryView |
| `/account` | AccountView |

### DashboardPage Layout

- **Left sidebar** (240px): logo, nav links, MusicKit playlist list, user avatar + username, "Link Apple Music" prompt
- **Center**: scrollable content area with page header and `<Outlet />`
- **Bottom bar**: `MiniPlayer` — persistent now-playing bar with playback controls, queue/PiP toggles
- **Right sidebars** (slide in/out, 344px each): Full Player, Queue, Lyrics (placeholder), Devices sheet

### Live Data

All real-time data comes from Firebase RTDB at `users/{uid}/`. (The legacy `queue` path is still written by iOS but no longer read here.)

| Path | Data |
|---|---|
| `session` | `queueIDs`, `queueMeta` (keyed by song ID), `currentSongID`, `shuffleMode`, `repeatMode` |
| `playback` | `isPlaying`, `playbackTime`, `playbackTimestamp`, `activeDevice`, `audioOutput` |
| `command` | Transport commands (`{ action, issuedAt, issuerID }`) for the active device |
| `devices` | Registered iOS and web devices (`type`, `name`, `model`, `lastSeen`) |
| `libraryPlayedHours/value` | Total hours listened |
| `songsCount/value` | Library song count |
| `albumsCount/value` | Library album count |
| `artistsCount/value` | Library artist count |
| `totalPlays/value` | Total play count |
| `profile/username` | Username string |

User avatar is fetched from Firebase Storage at `users/{uid}/profile/avatar.jpg`.

### Key Files

| File | Role |
|---|---|
| `src/main.tsx` | Router entry; all routes |
| `src/views/AuthPage.tsx` | 8-char code sign-in screen |
| `src/views/dashboard/DashboardPage.tsx` | Shell: sidebars, MiniPlayer, auth guard, data wiring |
| `src/views/dashboard/shared.tsx` | Shared `Stats` + `DashboardContext` types |
| `src/components/useQueueData.ts` | RTDB queue listener; playback control dispatchers |
| `src/components/useWebPlayback.ts` | Web playback / device claim logic |
| `src/components/usePiP.ts` | Picture-in-Picture API wrapper |
| `src/components/MiniPlayer.tsx` | Bottom now-playing bar |
| `src/components/FullPlayer.tsx` | Right-sidebar full player |
| `src/components/DevicesSheet.tsx` | Device switcher sidebar |
| `src/lib/musickit.ts` | MusicKit JS initialisation |
| `src/firebase.ts` | Firebase SDK init; `ensureSignedIn()` / `getIdToken()` for calls to authenticated Cloud Functions |

### Firebase

- **Hosting**: rewrites all routes to `/index.html` (SPA, configured in `firebase.json`)
- **Project**: `resonate-ra` (`.firebaserc`)

Cloud Functions live in `../firebase/functions/` — not in this directory.

### Environment Variables

`.env.local` (gitignored):
```
VITE_VALIDATE_AUTH_URL=<validateAuthCode Cloud Function URL>
VITE_VALIDATE_CODE_URL=<validateShareCode Cloud Function URL>
```

### Stack

- React 19, React Router 7, TypeScript (strict), Vite
- Tailwind CSS v4 (utility classes only, no separate CSS files; dark purple theme)
- Firebase SDK v12 (Auth, Realtime Database, Storage, Functions, Analytics)
- `getMusicToken`, `getCredits` and `validateShareCode` reject calls without a Firebase ID token in `Authorization: Bearer`
- Font: Montserrat via Google Fonts
