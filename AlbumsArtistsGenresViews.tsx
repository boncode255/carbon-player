import { useState } from 'react';
import { ArrowLeft, Heart, Play, Shuffle } from 'lucide-react';
import type { AlbumSummary, ArtistSummary, GenreSummary, MediaItem } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

export function AlbumsView({
  albums,
  currentMediaId,
  onPlayMedia,
  onShufflePlay,
}: {
  albums: AlbumSummary[];
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onShufflePlay: (queue: MediaItem[]) => void;
}) {
  const [selected, setSelected] = useState<AlbumSummary | null>(null);

  if (selected) {
    return (
      <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#AAAAAA] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Albums
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 bg-[#191919] border border-[#303030] rounded-xl p-6">
          <ArtworkCover src={selected.artworkPath} alt={selected.name} className="w-40 h-40" rounded="rounded-xl" />
          <div className="space-y-3">
            <div className="text-xs font-medium text-[#1677FF]">Album</div>
            <h1 className="text-3xl font-bold text-white">{selected.name}</h1>
            <div className="text-sm text-[#AAAAAA]">
              {selected.artist}
              {selected.releaseYear ? ` · ${selected.releaseYear}` : ''} ·{' '}
              <span className="font-mono-tabular">{selected.trackCount} tracks</span> ·{' '}
              <span className="font-mono-tabular">{formatDuration(selected.totalDuration)}</span>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => selected.tracks[0] && onPlayMedia(selected.tracks[0], selected.tracks)}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Album
              </button>
              <button
                type="button"
                onClick={() => onShufflePlay(selected.tracks)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
            </div>
          </div>
        </div>

        <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
          {selected.tracks.map((track, idx) => (
            <button
              key={track.id}
              type="button"
              onClick={() => onPlayMedia(track, selected.tracks)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#222222] transition-colors text-left"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span className="w-6 text-xs font-mono-tabular text-[#888888]">
                  {track.trackNumber > 0 ? track.trackNumber : idx + 1}
                </span>
                <div className="min-w-0">
                  <div className={`text-sm font-medium truncate ${track.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                    {track.title}
                  </div>
                  <div className="text-xs text-[#AAAAAA] truncate">{track.artist} · {track.format}</div>
                </div>
              </div>
              <span className="text-xs font-mono-tabular text-[#888888] ml-4">{formatDuration(track.duration)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white">Albums</h1>
        <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">{albums.length} albums</div>
      </div>

      {albums.length === 0 ? (
        <div className="py-16 text-center bg-[#191919] border border-[#303030] rounded-xl text-sm text-[#AAAAAA]">
          No albums indexed yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {albums.map((album) => (
            <button
              key={`${album.name}-${album.artist}`}
              type="button"
              onClick={() => setSelected(album)}
              className="group text-left bg-[#242424] border border-[#303030] hover:border-[#484848] rounded-xl p-3 transition-colors"
            >
              <ArtworkCover src={album.artworkPath} alt={album.name} className="w-full aspect-square mb-2.5" />
              <div className="text-sm font-semibold text-white truncate group-hover:text-[#1677FF]">
                {album.name}
              </div>
              <div className="text-xs text-[#AAAAAA] truncate mt-0.5">{album.artist}</div>
              <div className="text-[11px] font-mono-tabular text-[#777777] mt-1">
                {album.releaseYear ? `${album.releaseYear} · ` : ''}
                {album.trackCount} tracks
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ArtistsView({
  artists,
  currentMediaId,
  onPlayMedia,
  onShufflePlay,
}: {
  artists: ArtistSummary[];
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onShufflePlay: (queue: MediaItem[]) => void;
}) {
  const [selected, setSelected] = useState<ArtistSummary | null>(null);

  if (selected) {
    return (
      <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#AAAAAA] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Artists
        </button>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 bg-[#191919] border border-[#303030] rounded-xl p-6">
          <ArtworkCover src={selected.artworkPath} alt={selected.name} className="w-28 h-28" rounded="rounded-full" />
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white">{selected.name}</h1>
            <div className="text-sm text-[#AAAAAA] font-mono-tabular">
              {selected.albums.length} albums · {selected.totalSongs} tracks
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => selected.tracks[0] && onPlayMedia(selected.tracks[0], selected.tracks)}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play All
              </button>
              <button
                type="button"
                onClick={() => onShufflePlay(selected.tracks)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-white">Tracks</h2>
          <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
            {selected.tracks.map((track) => (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayMedia(track, selected.tracks)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#222222] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ArtworkCover src={track.artworkPath} alt={track.title} className="w-9 h-9" />
                  <div className="min-w-0">
                    <div className={`text-sm font-medium truncate ${track.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                      {track.title}
                    </div>
                    <div className="text-xs text-[#AAAAAA] truncate">{track.album} · {track.format}</div>
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-[#888888]">{formatDuration(track.duration)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5 max-w-[1440px] mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white">Artists</h1>
        <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">{artists.length} artists</div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {artists.map((artist) => (
          <button
            key={artist.name}
            type="button"
            onClick={() => setSelected(artist)}
            className="group text-center bg-[#242424] border border-[#303030] hover:border-[#484848] rounded-xl p-4 transition-colors"
          >
            <ArtworkCover
              src={artist.artworkPath}
              alt={artist.name}
              className="w-24 h-24 mx-auto mb-3"
              rounded="rounded-full"
            />
            <div className="text-sm font-semibold text-white truncate group-hover:text-[#1677FF]">
              {artist.name}
            </div>
            <div className="text-xs font-mono-tabular text-[#AAAAAA] mt-1">
              {artist.totalSongs} tracks · {artist.albums.length} albums
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function GenresView({
  genres,
  allMedia,
  currentMediaId,
  onPlayMedia,
  onToggleFavorite,
}: {
  genres: GenreSummary[];
  allMedia: MediaItem[];
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onToggleFavorite: (id: number) => void;
}) {
  const [activeGenre, setActiveGenre] = useState<string>(genres[0]?.name || 'ALL');
  const filtered = activeGenre === 'ALL' ? allMedia : allMedia.filter((m) => m.genre === activeGenre);

  return (
    <div className="p-6 space-y-6 max-w-[1440px] mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-white">Genres</h1>
        <div className="text-xs text-[#AAAAAA] mt-1 font-mono-tabular">{genres.length} categories</div>
      </div>

      <div className="flex flex-wrap gap-2">
        {genres.map((g) => {
          const active = activeGenre === g.name;
          return (
            <button
              key={g.name}
              type="button"
              onClick={() => setActiveGenre(g.name)}
              className={`px-4 py-2.5 rounded-xl border text-left transition-colors ${
                active
                  ? 'bg-[#242424] border-[#1677FF] text-white'
                  : 'bg-[#191919] border-[#303030] text-[#AAAAAA] hover:text-white'
              }`}
            >
              <div className="text-sm font-semibold">{g.name}</div>
              <div className="text-[11px] font-mono-tabular text-[#888888] mt-0.5">
                {g.trackCount} items · {formatDuration(g.totalDuration)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="bg-[#191919] border border-[#303030] rounded-xl divide-y divide-[#262626]">
        {filtered.map((item) => (
          <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#222222]">
            <button
              type="button"
              onClick={() => onPlayMedia(item, filtered)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left"
            >
              <ArtworkCover src={item.artworkPath} alt={item.title} type={item.type} className="w-10 h-10" />
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${item.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                  {item.title}
                </div>
                <div className="text-xs text-[#AAAAAA] truncate">
                  {item.artist} · {item.album} · {item.format}
                </div>
              </div>
            </button>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-mono-tabular text-[#888888]">{formatDuration(item.duration)}</span>
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                className={item.isFavorite ? 'text-[#1677FF]' : 'text-[#888888] hover:text-white'}
              >
                <Heart className={`w-4 h-4 ${item.isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
