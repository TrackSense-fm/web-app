import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { database } from "../firebase";

function formatTime(seconds?: number) {
  if (seconds === undefined) return "";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function CurrentItem({
  title, 
  artistName,
  playbackTime,
  duration,
}: {
  title: string, 
  artistName: string,
  playbackTime: number,
  duration: number,
}) {
  return (
    <div className="flex flex-col border border-[0.5px] rounded-xl px-5 py-3.5 text-[#8b8fba]">
      <h3 className="text-md font-bold tracking-tight">{title}</h3>
      <p className="text-sm tracking-tight">{artistName}</p>
      <div className="flex justify-between mt-3">
        <p className="text-xs tracking-tight font-bold">{formatTime(playbackTime)}</p>
        <p className="text-xs tracking-tight font-bold">{formatTime(duration - playbackTime)}</p>
      </div>
    </div>
  )
}

function QueueItem({
  title, 
  artistName
}: {
  title: string, 
  artistName: string
}) {
  return (
    <div className="flex flex-col border border-[0.5px] rounded-xl px-5 py-3 text-[#8b8fba] gap-0.5">
      <h3 className="text-sm font-bold tracking-tight">{title}</h3>
      <p className="text-xs tracking-tight">{artistName}</p>
    </div>
  )
}

export default function QueueView({ownerId}: {ownerId: string}) {
  const [queue, setQueue] = useState<any>(null);

  useEffect(() => {
    const queueRef = ref(database, `users/${ownerId}/queue`);

    const unsubscribe = onValue(queueRef, (snapshot) => {
      const data = snapshot.val();
      setQueue(data);
    });

    return () => unsubscribe();
  }, [ownerId]);

  return (
    <div className="flex flex-col w-full">
      {!queue && <p>Loading...</p>}

      {queue?.currentSongMeta && (
        <div className="mb-6">
          <CurrentItem 
          title={queue.currentSongMeta.title} 
          artistName={queue.currentSongMeta.artistName} 
          playbackTime={queue.playbackTime}
          duration={queue.currentSongMeta.durationSeconds}
          />
        </div>
      )}

      {queue?.upcomingMeta && (
        <div>
          <h3 className="text-xs font-bold text-[#8b8fba]/60 uppercase tracking-tight">Up Next</h3>
          <ul className="mt-2 space-y-2">
            {queue.upcomingMeta.map((song: any, index: number) => (
              <li key={index}>
                <QueueItem title={song.title} artistName={song.artistName} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}