import { useEffect, useState } from "react";
import { onValue, ref } from "firebase/database";
import { database } from "../firebase";

function QueueItem({title, artistName}: {title: string, artistName: string}) {
  return (
    <div className="flex flex-col border border-[0.5px] rounded-xl px-5 py-3 text-[#8b8fba]">
      <h3 className="text-md font-bold tracking-tight">{title}</h3>
      <p className="text-sm tracking-tight">{artistName}</p>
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
      <h2 className="text-xl font-semibold mb-4">Queue</h2>

      {!queue && <p>Loading...</p>}

      {queue?.currentSongMeta && (
        <div className="mb-4">
          <QueueItem title={queue.currentSongMeta.title} artistName={queue.currentSongMeta.artistName} />
        </div>
      )}

      {queue?.upcomingMeta && (
        <div>
          <h3 className="font-medium">Up Next</h3>
          <ul className="mt-2 space-y-1">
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