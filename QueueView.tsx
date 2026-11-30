import { ArrowDown, ArrowUp, ListPlus, Play, Shuffle, Trash2, X } from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface QueueViewProps {
  queue: MediaItem[];
  currentIndex: number;
  onPlayAtIndex: (index: number) => void;
  onMoveItem: (from: number, to: number) => void;
  onRemoveAtIndex: (index: number) => void;
  onShuffleQueue: () => void;
  onClearUpcoming: () => void;
  onSaveAsPlaylist: () => void;
}

export function QueueView({
  queue,
  currentIndex,
  onPlayAtIndex,
  onMoveItem,
  onRemoveAtIndex,
  onShuffleQueue,
  onClearUpcoming,
  onSaveAsPlaylist,
}: QueueViewProps) {
  const currentItem = currentIndex >= 0 ? queue[currentIndex] : null;
  const upcoming = queue.map((item, idx) => ({ item, idx })).filter(({ idx }) => idx > currentIndex);

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Play Queue</h1>
          <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">
            {queue.length} queued items
          </div>
        </div>
        {queue.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onShuffleQueue}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle Up Next
            </button>
            <button
              type="button"
              onClick={onSaveAsPlaylist}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium"
            >
              <ListPlus className="w-3.5 h-3.5" />
              Save as Playlist
            </button>
            <button
              type="button"
              onClick={onClearUpcoming}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-[#AAAAAA] hover:text-red-400 text-xs font-medium"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Upcoming
            </button>
          </div>
        )}
      </div>

      {currentItem && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wider text-[#1677FF]">Now Playing</h2>
          <div className="bg-[#191919] border border-[#1677FF]/60 rounded-xl p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ArtworkCover src={currentItem.artworkPath} alt={currentItem.title} type={currentItem.type} className="w-12 h-12" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{currentItem.title}</div>
                <div className="text-xs text-[#AAAAAA] truncate">
                  {currentItem.artist} · {currentItem.album} · {currentItem.format}
                </div>
              </div>
            </div>
            <span className="text-xs font-mono-tabular text-[#1677FF]">{formatDuration(currentItem.duration)}</span>
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-xs font-semibold tracking-wider text-[#888888]">
          Up Next ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <div className="py-12 text-center bg-[#191919] border border-[#303030] rounded-xl text-sm text-[#888888]">
            No upcoming items in queue. Add tracks or videos from your library.
          </div>
        ) : (
          <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
            {upcoming.map(({ item, idx }, pos) => (
              <div key={`${item.id}-${idx}`} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#222222]">
                <button
                  type="button"
                  onClick={() => onPlayAtIndex(idx)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                >
                  <span className="w-6 text-xs font-mono-tabular text-[#777777] group-hover:hidden">{pos + 1}</span>
                  <Play className="w-4 h-4 text-[#1677FF] hidden group-hover:block shrink-0" />
                  <ArtworkCover src={item.artworkPath} alt={item.title} type={item.type} className="w-10 h-10" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{item.title}</div>
                    <div className="text-xs text-[#AAAAAA] truncate">{item.artist} · {item.format}</div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-mono-tabular text-[#888888] mr-2">{formatDuration(item.duration)}</span>
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, idx - 1)}
                    disabled={pos === 0}
                    className="p-1 text-[#888888] hover:text-white disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveItem(idx, idx + 1)}
                    disabled={pos === upcoming.length - 1}
                    className="p-1 text-[#888888] hover:text-white disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveAtIndex(idx)}
                    className="p-1 text-[#888888] hover:text-red-400"
                    title="Remove from Queue"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
