import { Play, Search } from 'lucide-react';
import type { AlbumSummary, ArtistSummary, MediaItem } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface SearchResultsViewProps {
  query: string;
  allMedia: MediaItem[];
  albums: AlbumSummary[];
  artists: ArtistSummary[];
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
}

export function SearchResultsView({
  query,
  allMedia,
  albums,
  artists,
  currentMediaId,
  onPlayMedia,
}: SearchResultsViewProps) {
  const q = query.trim().toLowerCase();
  const matchedTracks = allMedia.filter(
    (m) =>
      m.type === 'audio' &&
      (m.title.toLowerCase().includes(q) ||
        m.artist.toLowerCase().includes(q) ||
        m.album.toLowerCase().includes(q) ||
        m.genre.toLowerCase().includes(q) ||
        m.format.toLowerCase().includes(q) ||
        m.fileName.toLowerCase().includes(q)),
  );
  const matchedVideos = allMedia.filter(
    (m) =>
      m.type === 'video' &&
      (m.title.toLowerCase().includes(q) ||
        m.artist.toLowerCase().includes(q) ||
        m.format.toLowerCase().includes(q) ||
        m.fileName.toLowerCase().includes(q)),
  );
  const matchedAlbums = albums.filter(
    (a) => a.name.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q),
  );
  const matchedArtists = artists.filter((a) => a.name.toLowerCase().includes(q));

  const totalHits = matchedTracks.length + matchedVideos.length + matchedAlbums.length + matchedArtists.length;

  return (
    <div className="p-6 max-w-[1300px] mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Search Results for “{query}”</h1>
        <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">{totalHits} matches across your library</div>
      </div>

      {totalHits === 0 ? (
        <div className="py-16 text-center bg-[#191919] border border-[#303030] rounded-xl text-sm text-[#888888] flex flex-col items-center gap-2">
          <Search className="w-8 h-8 text-[#555555]" />
          <span>No songs, videos, albums, or artists matched “{query}”.</span>
        </div>
      ) : (
        <>
          {matchedTracks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">Songs ({matchedTracks.length})</h2>
              <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
                {matchedTracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onPlayMedia(t, matchedTracks)}
                    className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[#222222] text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ArtworkCover src={t.artworkPath} alt={t.title} className="w-10 h-10" />
                      <div className="min-w-0">
                        <div className={`text-sm font-medium truncate ${t.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                          {t.title}
                        </div>
                        <div className="text-xs text-[#AAAAAA] truncate">
                          {t.artist} · {t.album} · {t.format}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono-tabular text-[#888888]">{formatDuration(t.duration)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchedVideos.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">Videos ({matchedVideos.length})</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {matchedVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onPlayMedia(v, matchedVideos)}
                    className="group bg-[#242424] border border-[#303030] hover:border-[#1677FF] rounded-xl overflow-hidden text-left"
                  >
                    <div className="relative aspect-video">
                      <ArtworkCover src={v.artworkPath} alt={v.title} type="video" className="w-full h-full" rounded="rounded-none" />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <div className="w-10 h-10 rounded-full bg-[#1677FF] text-white flex items-center justify-center">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-sm font-semibold text-white truncate">{v.title}</div>
                      <div className="text-xs font-mono-tabular text-[#AAAAAA] mt-0.5">
                        {v.format} · {formatDuration(v.duration)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchedAlbums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">Albums ({matchedAlbums.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {matchedAlbums.map((al) => (
                  <button
                    key={`${al.name}-${al.artist}`}
                    type="button"
                    onClick={() => al.tracks[0] && onPlayMedia(al.tracks[0], al.tracks)}
                    className="bg-[#242424] border border-[#303030] hover:border-[#1677FF] rounded-xl p-3 text-left"
                  >
                    <ArtworkCover src={al.artworkPath} alt={al.name} className="w-full aspect-square mb-2" />
                    <div className="text-sm font-semibold text-white truncate">{al.name}</div>
                    <div className="text-xs text-[#AAAAAA] truncate">{al.artist}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {matchedArtists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">Artists ({matchedArtists.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {matchedArtists.map((ar) => (
                  <button
                    key={ar.name}
                    type="button"
                    onClick={() => ar.tracks[0] && onPlayMedia(ar.tracks[0], ar.tracks)}
                    className="bg-[#242424] border border-[#303030] hover:border-[#1677FF] rounded-xl p-4 text-center"
                  >
                    <ArtworkCover src={ar.artworkPath} alt={ar.name} className="w-20 h-20 mx-auto mb-2" rounded="rounded-full" />
                    <div className="text-sm font-semibold text-white truncate">{ar.name}</div>
                    <div className="text-xs text-[#AAAAAA] font-mono-tabular">{ar.totalSongs} tracks</div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
