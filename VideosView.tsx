import { useMemo, useState } from 'react';
import { Edit3, Heart, Info, LayoutGrid, List, ListPlus, Play, Plus, Trash2 } from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatDuration, formatFileSize } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface VideosViewProps {
  videos: MediaItem[];
  currentMediaId: number | null;
  onPlayVideo: (item: MediaItem, queue?: MediaItem[]) => void;
  onAddToQueue: (item: MediaItem) => void;
  onToggleFavorite: (id: number) => void;
  onOpenEditMetadata: (item: MediaItem) => void;
  onOpenFileInfo: (item: MediaItem) => void;
  onDeleteMedia: (id: number) => void;
  onOpenAddFolder: () => void;
}

export function VideosView({
  videos,
  currentMediaId,
  onPlayVideo,
  onAddToQueue,
  onToggleFavorite,
  onOpenEditMetadata,
  onOpenFileInfo,
  onDeleteMedia,
  onOpenAddFolder,
}: VideosViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');

  const formats = useMemo(() => {
    const s = new Set(videos.map((v) => v.format).filter(Boolean));
    return ['ALL', ...Array.from(s).sort()];
  }, [videos]);

  const filtered = useMemo(() => {
    return videos.filter((v) => (formatFilter === 'ALL' ? true : v.format === formatFilter));
  }, [videos, formatFilter]);

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Videos & Cinema</h1>
          <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">
            {filtered.length} videos · Supports MP4, MKV, AVI, MOV, WebM, TS, FLV & multi-track subtitles
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAddFolder}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Import Videos
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#262626]">
        <div className="flex items-center gap-1 p-1 bg-[#191919] border border-[#303030] rounded-lg">
          {formats.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatFilter(fmt)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                formatFilter === fmt ? 'bg-[#242424] text-[#1677FF]' : 'text-[#AAAAAA] hover:text-white'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>

        <div className="flex items-center p-1 bg-[#191919] border border-[#303030] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-[#242424] text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-[#242424] text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#191919] border border-[#303030] rounded-xl">
          <p className="text-sm text-[#AAAAAA] mb-4">No video files found in your library.</p>
          <button
            type="button"
            onClick={onOpenAddFolder}
            className="px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
          >
            Add Video Folder or Files
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((video) => {
            const active = video.id === currentMediaId;
            const progressPct =
              video.duration > 0 ? Math.min(100, (video.watchedPosition / video.duration) * 100) : 0;
            return (
              <div
                key={video.id}
                className={`group bg-[#242424] border rounded-xl overflow-hidden transition-colors ${
                  active ? 'border-[#1677FF]' : 'border-[#303030] hover:border-[#484848]'
                }`}
              >
                <div className="relative aspect-video bg-[#141414]">
                  <ArtworkCover
                    src={video.artworkPath}
                    alt={video.title}
                    type="video"
                    className="w-full h-full"
                    rounded="rounded-none"
                  />
                  <button
                    type="button"
                    onClick={() => onPlayVideo(video, filtered)}
                    aria-label={`Play ${video.title}`}
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#1677FF] text-white flex items-center justify-center transform scale-95 group-hover:scale-100 transition-transform shadow-xl">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </button>
                  <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[11px] font-mono-tabular text-white">
                    {formatDuration(video.duration)}
                  </div>
                  {progressPct > 1 && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                      <div className="h-full bg-[#1677FF]" style={{ width: `${progressPct}%` }} />
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onPlayVideo(video, filtered)}
                      className={`text-base font-semibold truncate block text-left ${
                        active ? 'text-[#1677FF]' : 'text-white hover:text-[#1677FF]'
                      }`}
                    >
                      {video.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#AAAAAA] font-mono-tabular">
                      <span>{video.width && video.height ? `${video.width}×${video.height}` : 'HD'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{video.format}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatFileSize(video.fileSize)}</span>
                      {video.audioTracks.length > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{video.audioTracks.length} audio tracks</span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-[#777777]">
                      {video.lastPlayedAt ? `Last played ${new Date(video.lastPlayedAt).toLocaleDateString()}` : 'Not yet played'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(video.id)}
                      className={`p-1.5 rounded hover:bg-[#303030] ${video.isFavorite ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
                      title="Favorite"
                    >
                      <Heart className={`w-4 h-4 ${video.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFileInfo(video)}
                      className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#303030]"
                      title="Media Properties"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </div>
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
                <th className="py-3 pl-4 pr-2">Title</th>
                <th className="py-3 px-2">Resolution</th>
                <th className="py-3 px-2">Format / Codecs</th>
                <th className="py-3 px-2 text-right">Size</th>
                <th className="py-3 px-2 text-right">Duration</th>
                <th className="py-3 pl-2 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232323]">
              {filtered.map((video) => (
                <tr key={video.id} className="hover:bg-[#222222] transition-colors">
                  <td className="py-2.5 pl-4 pr-2">
                    <button
                      type="button"
                      onClick={() => onPlayVideo(video, filtered)}
                      className="flex items-center gap-3 text-left"
                    >
                      <ArtworkCover src={video.artworkPath} alt={video.title} type="video" className="w-16 h-9" rounded="rounded" />
                      <div>
                        <div className={`text-sm font-medium ${video.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                          {video.title}
                        </div>
                        <div className="text-xs text-[#AAAAAA]">{video.artist}</div>
                      </div>
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA]">
                    {video.width && video.height ? `${video.width}×${video.height}` : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA]">
                    {video.format} · {video.videoCodec || 'Video'} / {video.audioCodec}
                  </td>
                  <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA] text-right">
                    {formatFileSize(video.fileSize)}
                  </td>
                  <td className="py-2.5 px-2 text-xs font-mono-tabular text-[#AAAAAA] text-right">
                    {formatDuration(video.duration)}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(video.id)}
                        className={`p-1.5 rounded hover:bg-[#2C2C2C] ${video.isFavorite ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'}`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddToQueue(video)}
                        className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C]"
                        title="Add to Queue"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditMetadata(video)}
                        className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C]"
                        title="Edit Metadata"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFileInfo(video)}
                        className="p-1.5 rounded text-[#888888] hover:text-white hover:bg-[#2C2C2C]"
                        title="File Info"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedia(video.id)}
                        className="p-1.5 rounded text-[#888888] hover:text-red-400 hover:bg-[#2C2C2C]"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
