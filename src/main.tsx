import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

function DefaultRedirect() {
  const appleMusicLinked = localStorage.getItem('appleMusicLinked') === 'true'
  return <Navigate to={appleMusicLinked ? 'library' : 'stats'} replace />
}
import './index.css'
// import App from './views/App.tsx'
import AuthPage from './views/AuthPage.tsx'
// import SharePage from './views/SharePage.tsx'
import DashboardPage from './views/dashboard/DashboardPage.tsx'
import { StatsView } from './views/dashboard/StatsView.tsx'
import { SongsView } from './views/dashboard/SongsView.tsx'
import { AlbumsView } from './views/dashboard/AlbumsView.tsx'
import { ArtistsView } from './views/dashboard/ArtistsView.tsx'
import { GenresView } from './views/dashboard/GenresView.tsx'
import { AccountView } from './views/dashboard/AccountView.tsx'
import { LibraryView } from './views/dashboard/LibraryView.tsx'
import { SongDetailView } from './views/dashboard/SongDetailView.tsx'
import { CatalogSongView } from './views/dashboard/CatalogSongView.tsx'
import { AlbumDetailView } from './views/dashboard/AlbumDetailView.tsx'
import { PlaylistDetailView } from './views/dashboard/PlaylistDetailView.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />}>
          <Route index element={<DefaultRedirect />} />
          <Route path="stats" element={<StatsView />} />
          <Route path="songs" element={<SongsView />} />
          <Route path="songs/i/:id" element={<SongDetailView />} />
          <Route path="songs/c/:id" element={<CatalogSongView />} />
          <Route path="albums" element={<AlbumsView />} />
          <Route path="albums/l/:id" element={<AlbumDetailView />} />
          <Route path="playlists/p/:id" element={<PlaylistDetailView />} />
          <Route path="artists" element={<ArtistsView />} />
          <Route path="genres" element={<GenresView />} />
          <Route path="library" element={<LibraryView />} />
          <Route path="account" element={<AccountView />} />
        </Route>
        <Route path="/auth" element={<AuthPage />} />
        {/* <Route path="/share" element={<App />} /> */}
        {/* <Route path="/share/:code" element={<SharePage />} /> */}
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
