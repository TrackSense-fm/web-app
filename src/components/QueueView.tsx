import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { database } from "../firebase";

const ITUNES_SEARCH = "https://itunes.apple.com/search";

function formatTime(seconds?: number) {
  if (seconds === undefined) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function ProgressBar({ playbackTime, duration }: { playbackTime: number; duration: number }) {
  const pct = duration > 0 ? Math.min((playbackTime / duration) * 100, 100) : 0;
  return (
    <div className="flex flex-col gap-1.5 mt-3">
      <div className="relative h-1 w-full rounded-full bg-[#31326F]/40 overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[#8b8fba] transition-all duration-1000"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex justify-between">
        <span className="text-[10px] font-semibold tabular-nums text-[#8b8fba]/70">{formatTime(playbackTime)}</span>
        <span className="text-[10px] font-semibold tabular-nums text-[#8b8fba]/70">-{formatTime(duration - playbackTime)}</span>
      </div>
    </div>
  );
}


function CurrentItem({
  title,
  artistName,
  playbackTime,
  duration,
  artwork,
}: {
  title: string;
  artistName: string;
  playbackTime: number;
  duration: number;
  artwork: string | null;
}) {
  return (
    <div className="rounded-xl border border-[#31326F] bg-[#1c1e42] p-4">
      <div className="flex items-center gap-4">
        {/* Artwork */}
        {artwork && (
          <img
            src={artwork}
            alt=""
            className="w-20 h-20 rounded-xl object-cover flex-shrink-0"
          />
        )}

        {/* Track info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="flex h-2 w-2 flex-shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-[#8b8fba] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#8b8fba]" />
            </span>
            <p className="text-sm font-bold text-white leading-snug truncate">{title}</p>
          </div>
          <p className="text-xs text-[#8b8fba] truncate pl-4">{artistName}</p>
          <ProgressBar playbackTime={playbackTime} duration={duration} />
        </div>
      </div>
    </div>
  );
}

function QueueItem({
  title,
  artistName,
  index,
}: {
  title: string;
  artistName: string;
  index: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[#31326F]/60 bg-[#161837] px-4 py-3 hover:border-[#31326F] hover:bg-[#1c1e42] transition-colors">
      <span className="w-5 flex-shrink-0 text-center text-xs font-semibold tabular-nums text-[#8b8fba]/40">
        {index + 1}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[#c8caef] truncate">{title}</p>
        <p className="text-xs text-[#8b8fba]/70 mt-0.5 truncate">{artistName}</p>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col md:flex-row gap-6 md:gap-10 animate-pulse w-full md:flex-1 md:min-h-0">
      <div className="md:flex-1 flex flex-col gap-3">
        <div className="h-3 w-24 rounded bg-[#31326F]/40" />
        <div className="rounded-xl border border-[#31326F]/40 bg-[#1c1e42]/50 h-[108px]" />
      </div>
      <div className="md:flex-1 flex flex-col gap-3 md:min-h-0">
        <div className="h-3 w-16 rounded bg-[#31326F]/40" />
        {[0, 1, 2].map(i => (
          <div key={i} className="rounded-xl border border-[#31326F]/30 bg-[#161837]/50 h-14 flex-shrink-0" />
        ))}
      </div>
    </div>
  );
}

export default function QueueView({ ownerId }: { ownerId: string }) {
  const [queue, setQueue] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [artwork, setArtwork] = useState<string | null>(null);

  useEffect(() => {
    const queueRef = ref(database, `users/${ownerId}/queue`);
    const unsubscribe = onValue(queueRef, (snapshot) => {
      setQueue(snapshot.val());
      setLoading(false);
    });
    return () => unsubscribe();
  }, [ownerId]);

  const title = queue?.currentSongMeta?.title;
  const artistName = queue?.currentSongMeta?.artistName;

  useEffect(() => {
    if (!title) { setArtwork(null); return; }

    setArtwork(null);
    const controller = new AbortController();
    const params = new URLSearchParams({ term: `${title} ${artistName}`, media: "music", entity: "song", limit: "1" });
    fetch(`${ITUNES_SEARCH}?${params}`, { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        const url: string | undefined = data.results?.[0]?.artworkUrl100;
        setArtwork(url ? url.replace("100x100bb", "600x600bb") : null);
      })
      .catch(() => {});

    return () => controller.abort();
  }, [title, artistName]);

  if (loading) return <LoadingSkeleton />;

  if (!queue?.currentSongMeta) {
    return (
      <div className="flex flex-col items-center gap-2 py-8 text-center">
        <p className="text-sm font-semibold text-[#8b8fba]">Nothing playing right now</p>
        <p className="text-xs text-[#8b8fba]/50">Start playing something in TrackSense to see your queue here.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row w-full gap-6 md:gap-10 md:flex-1 md:min-h-0">
      {/* Left — Now Playing */}
      <div className="md:flex-1 flex flex-col gap-1.5">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50">Now Playing</span>
        <CurrentItem
          title={title}
          artistName={artistName}
          playbackTime={queue.playbackTime ?? 0}
          duration={queue.currentSongMeta.durationSeconds ?? 0}
          artwork={artwork}
        />
      </div>

      {/* Right — Up Next (scrollable) */}
      {queue?.upcomingMeta && queue.upcomingMeta.length > 0 ? (
        <div className="md:flex-1 flex flex-col gap-2 md:min-h-0 md:overflow-hidden">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#8b8fba]/50 flex-shrink-0">Up Next</span>
          <ul className="flex flex-col gap-1.5 md:overflow-y-auto">
            {queue.upcomingMeta.map((song: any, index: number) => (
              <li key={index} className="flex-shrink-0">
                <QueueItem title={song.title} artistName={song.artistName} index={index} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="hidden md:block md:flex-1" />
      )}
    </div>
  );
}
