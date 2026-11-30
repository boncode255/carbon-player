import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Edit3,
  Heart,
  Info,
  LayoutGrid,
  List,
  ListPlus,
  Play,
  Plus,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface MusicLibraryViewProps {
  tracks: MediaItem[];
  currentMediaId: number | null;
  isPlaying: boolean;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onShufflePlay: (queue: MediaItem[]) => void;
  onAddToQueue: (item: MediaItem) => void;
  onToggleFavorite: (id: number) => void;
  onOpenAddToPlaylist: (item: MediaItem) => void;
  onOpenEditMetadata: (item: MediaItem) => void;
  onOpenFileInfo: (item: MediaItem) => void;
  onDeleteMedia: (id: number) => void;
  onOpenAddFolder: () => void;
  title?: string;
}

type SortKey = 'title' | 'artist' | 'album' | 'duration' | 'addedAt' | 'playCount';

export function MusicLibraryView({
  tracks,
  currentMediaId,
  isPlaying,
  onPlayMedia,
  onShufflePlay,
  onAddToQueue,
  onToggleFavorite,
  onOpenAddToPlaylist,
  onOpenEditMetadata,
  onOpenFileInfo,
  onDeleteMedia,
  onOpenAddFolder,
  title = 'Music Library',
}: MusicLibraryViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [genreFilter, setGenreFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('title');
  const [sortAsc, setSortAsc] = useState(true);

  const formats = useMemo(() => {
    const s = new Set(tracks.map((t) => t.format).filter(Boolean));
    return ['ALL', ...Array.from(s).sort()];
  }, [tracks]);

  const genres = useMemo(() => {
    const s = new Set(tracks.map((t) => t.genre).filter(Boolean));
    return ['ALL', ...Array.from(s).sort()];
  }, [tracks]);

  const filtered = useMemo(() => {
    return tracks
      .filter((t) => (formatFilter === 'ALL' ? true : t.format === formatFilter))
      .filter((t) => (genreFilter === 'ALL' ? true : t.genre === genreFilter))
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'duration') cmp = a.duration - b.duration;
        else if (sortBy === 'playCount') cmp = a.playCount - b.playCount;
        else cmp = String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''));
        return sortAsc ? cmp : -cmp;
      });
  }, [tracks, formatFilter, genreFilter, sortBy, sortAsc]);

  const totalDuration = useMemo(() => filtered.reduce((acc, t) => acc + t.duration, 0), [filtered]);

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">
            {filtered.length} tracks · {formatDuration(totalDuration)} total
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => onPlayMedia(filtered[0], filtered)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play All
              </button>
              <button
                type="button"
                onClick={() => onShufflePlay(filtered)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onOpenAddFolder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Import Audio
          </button>
        </div>
      </div>

      {/* Filters & View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#262626]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#191919] border border-[#303030] rounded-lg">
            {formats.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  formatFilter === fmt
                    ? 'bg-[#242424] text-[#1677FF]'
                    : 'text-[#AAAAAA] hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            aria-label="Filter by genre"
            className="bg-[#191919] border border-[#303030] rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-[#1677FF]"
          >
            {genres.map((g) => (
              <option key={g} value={g}>
                {g === 'ALL' ? 'All Genres' : g}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#191919] border border-[#303030] text-xs text-[#AAAAAA] hover:text-white"
            title="Toggle sort direction"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {sortAsc ? 'Asc' : 'Desc'}
          </button>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort tracks"
            className="bg-[#191919] border border-[#303030] rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-[#1677FF]"
          >
            <option value="title">Title</option>
            <option value="artist">Artist</option>
            <option value="album">Album</option>
            <option value="duration">Duration</option>
            <option value="addedAt">Date Added</option>
            <option value="playCount">Most Played</option>
          </select>

          <div className="flex items-center p-1 bg-[#191919] border border-[#303030] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-[#242424] text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-[#242424] text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#191919] border border-[#303030] rounded-xl">
          <p className="text-sm text-[#AAAAAA] mb-4">No audio tracks match the current filter.</p>
          <button
            type="button"
            onClick={onOpenAddFolder}
            className="px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs transition-colors"
          >
            Add Music Folder or Files
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filtered.map((track) => {
            const active = track.id === currentMediaId;
            return (
              <div
                key={track.id}
                className={`group bg-[#242424] border rounded-xl p-3 transition-colors ${
                  active ? 'border-[#1677FF]' : 'border-[#303030] hover:border-[#484848]'
                }`}
              >
                <div className="relative mb-2.5">
                  <ArtworkCover src={track.artworkPath} alt={track.title} className="w-full aspect-square" />
                  <button
                    type="button"
                    onClick={() => onPlayMedia(track, filtered)}
                    aria-label={`Play ${track.title}`}
                    className="absolute inset-0 rounded-lg bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  >
                    <div className="w-10 h-10 rounded-full bg-[#1677FF] text-white flex items-center justify-center">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </button>
                  {active && isPlaying && (
                    <div className="absolute bottom-2 right-2 px-1.5 py-1 rounded bg-black/75 border border-[#1677FF]/40 flex items-end gap-0.5 h-5 pointer-events-none">
                      <span className="w-0.5 h-3 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '0ms' }} />
                      <span className="w-0.5 h-3.5 bg-[#1677FF] rounded-full carbon-eq-bar" style={{ animationDelay: '150ms' }} />
                      <span className="w-0.5 h-2.5 bg-[#7CE8FF] rounded-full carbon-eq-bar" style={{ animationDelay: '280ms' }} />
                    </div>
                  )}
                </div>
                <div className={`text-sm font-semibold truncate ${active ? 'text-[#1677FF]' : 'text-white'}`}>
                  {track.title}
                </div>
                <div className="text-xs text-[#AAAAAA] truncate mt-0.5">{track.artist}</div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#888888] font-mono-tabular">
                  <span>{track.format} · {formatDuration(track.duration)}</span>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(track.id)}
                    className={track.isFavorite ? 'text-[#1677FF]' : 'hover:text-white'}
                  >
                    <Heart className={`w-3.5 h-3.5 ${track.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#191919] border border-[#303030] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#2A2A2A] text-[11px] font-semibold text-[#888888]">
                <th className="py-3 pl-4 pr-2 w-10">#</th>
                <th className="py-3 px-2">Title</th>
                <th className="py-3 px-2 hidden md:table-cell">Album</th>
                <th className="py-3 px-2 hidden lg:table-cell">Genre</th>
                <th className="py-3 px-2 hidden sm:table-cell">Format</th>
                <th className="py-3 px-2 text-right">Duration</th>
                <th className="py-3 pl-2 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232323]">
              {filtered.map((track, idx) => {
                const active = track.id === currentMediaId;
                return (
                  <tr
                    key={track.id}
                    className={`group hover:bg-[#222222] transition-colors ${active ? 'bg-[#202020]' : ''}`}
                  >
                    <td className="py-2.5 pl-4 pr-2 text-xs font-mono-tabular text-[#888888]">
                      <button
                        type="button"
                        onClick={() => onPlayMedia(track, filtered)}
                        className="w-6 h-6 flex items-center justify-center rounded hover:text-[#1677FF]"
                        aria-label={`Play ${track.title}`}
                      >
                        {active && isPlaying ? (
                          <div className="flex items-end gap-0.5 h-3.5" aria-label="Playing">
                            <span className="w-0.5 h-2.5 bg-[#38BDF8] rounded-full carbon-eq-bar" style={{ animationDelay: '0ms' }} />
                            <span className="w-0.5 h-3.5 bg-[#1677FF] rounded-full carbon-eq-bar" style={{ animationDelay: '160ms' }} />
                            <span className="w-0.5 h-2 bg-[#7CE8FF] rounded-full carbon-eq-bar" style={{ animationDelay: '300ms' }} />
                          </div>
                        ) : (
                          track.trackNumber > 0 ? track.trackNumber : idx + 1
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 max-w-[280px]">
                      <button
                        type="button"
                        onClick={() => onPlayMedia(track, filtered)}
                        className="flex items-center gap-3 min-w-0 text-left w-full"
                      >
                        <ArtworkCover src={track.artworkPath} alt={track.title} className="w-9 h-9" />
                        <div className="min-w-0">
                          <div className={`text-sm font-medium truncate ${active ? 'text-[#1677FF]' : 'text-white'}`}>
                            {track.title}
                          </div>
                          <div className="text-xs text-[#AAAAAA] truncate">{track.artist}</div>
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-xs text-[#AAAAAA] hidden md:table-cell truncate max-w-[180px]">
                      {track.album}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-[#AAAAAA] hidden lg:table-cell truncate">
                      {track.genre}
                    </td>
                    <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA] hidden sm:table-cell">
                      {track.format}
                    </td>
                    <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA] text-right">
                      {formatDuration(track.duration)}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(track.id)}
                          title="Favorite"
                          className={`p-1.5 rounded hover:bg-[#2C2C2C] transition-colors ${
                            track.isFavorite ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${track.isFavorite ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToQueue(track)}
                          title="Add to Play Queue"
                          className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C] transition-colors"
                        >
                          <ListPlus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAddToPlaylist(track)}
                          title="Add to Playlist"
                          className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenEditMetadata(track)}
                          title="Edit Metadata"
                          className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C] transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFileInfo(track)}
                          title="File Properties"
                          className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C] transition-colors"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMedia(track.id)}
                          title="Remove from Library"
                          className="p-1.5 rounded text-[#888888] hover:text-red-400 hover:bg-[#2C2C2C] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
