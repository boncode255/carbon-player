import { Film, Heart, ListMusic, Play, Plus } from 'lucide-react';
import carbonLogoBlue from '../assets/images/carbon_logo_blue_1796032245525.jpg';
import type { AlbumSummary, MediaItem, NavSection, PlaybackHistoryItem, PlayerSkin, Playlist } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface HomeViewProps {
  skin?: PlayerSkin;
  allMedia: MediaItem[];
  history: PlaybackHistoryItem[];
  albums: AlbumSummary[];
  playlists: Playlist[];
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onToggleFavorite: (id: number) => void;
  onNavigate: (section: NavSection) => void;
  onSelectPlaylist: (id: number) => void;
  onOpenAddFolder: (type: 'music' | 'video') => void;
  onToggleSidebar?: () => void;
}

export function HomeView({
  skin = 'classic',
  allMedia,
  history,
  albums,
  playlists,
  currentMediaId,
  onPlayMedia,
  onToggleFavorite,
  onNavigate,
  onSelectPlaylist,
  onOpenAddFolder,
  onToggleSidebar,
}: HomeViewProps) {
  const tracks = allMedia.filter((m) => m.type === 'audio');
  const videos = allMedia.filter((m) => m.type === 'video');
  const favorites = allMedia.filter((m) => m.isFavorite);
  const favoriteTracks = favorites.filter((m) => m.type === 'audio');
  const favoriteVideos = favorites.filter((m) => m.type === 'video');

  // Deduplicate recently played
  const recentlyPlayed: MediaItem[] = [];
  const seenIds = new Set<number>();
  for (const h of history) {
    if (!seenIds.has(h.media.id)) {
      seenIds.add(h.media.id);
      recentlyPlayed.push(h.media);
    }
    if (recentlyPlayed.length >= 6) break;
  }

  const recentlyAdded = [...allMedia].slice(0, 6);
  const resumeCandidate =
    videos.find((v) => v.watchedPosition > 1 && v.watchedPosition < v.duration - 1) ||
    recentlyPlayed[0] ||
    videos[0] ||
    tracks[0];

  if (skin === 'classic') {
    return (
      <div className="h-full w-full bg-[#000000] flex flex-col items-center justify-center p-8 text-center select-none">
        <button
          type="button"
          onClick={() => {
            if (resumeCandidate) {
              onPlayMedia(resumeCandidate, allMedia);
            } else {
              onOpenAddFolder('music');
            }
          }}
          className="group focus:outline-none"
          title={resumeCandidate ? `Play ${resumeCandidate.title}` : 'Open Music or Video Files'}
        >
          <img
            src={carbonLogoBlue}
            alt="CARBON PLAYER"
            className="w-40 h-40 rounded-full object-cover bg-black shadow-[0_0_44px_rgba(22,119,255,0.48)] ring-1 ring-[#38BDF8]/40 transition-transform duration-200 group-hover:scale-105"
          />
        </button>

        {allMedia.length === 0 ? (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAddFolder('music')}
              className="px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white font-semibold text-xs transition-colors"
            >
              Add Music Files
            </button>
            <button
              type="button"
              onClick={() => onOpenAddFolder('video')}
              className="px-4 py-2 rounded-lg bg-[#1A1A1A] hover:bg-[#262626] border border-[#333333] text-[#E5E5E5] font-medium text-xs transition-colors"
            >
              Add Video Files
            </button>
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="px-4 py-2 rounded-lg bg-[#1A1A1A] hover:bg-[#262626] border border-[#333333] text-[#B8B8B8] font-medium text-xs transition-colors"
              >
                Library Sidebar
              </button>
            )}
          </div>
        ) : (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {resumeCandidate && (
              <button
                type="button"
                onClick={() => onPlayMedia(resumeCandidate, allMedia)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white font-semibold text-xs transition-colors shadow-[0_0_16px_rgba(22,119,255,0.35)]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {resumeCandidate.watchedPosition > 1 ? 'Resume' : 'Play'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('music')}
              className="px-3.5 py-2 rounded-lg bg-[#161616] hover:bg-[#222222] border border-[#2D2D2D] text-[#E5E5E5] font-medium text-xs transition-colors"
            >
              Music ({tracks.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="px-3.5 py-2 rounded-lg bg-[#161616] hover:bg-[#222222] border border-[#2D2D2D] text-[#E5E5E5] font-medium text-xs transition-colors"
            >
              Videos ({videos.length})
            </button>
            <button
              type="button"
              onClick={() => onOpenAddFolder('music')}
              className="px-3.5 py-2 rounded-lg bg-[#161616] hover:bg-[#222222] border border-[#2D2D2D] text-[#B8B8B8] font-medium text-xs transition-colors"
            >
              Add Files
            </button>
          </div>
        )}
      </div>
    );
  }

  if (allMedia.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center">
        <img
          src={carbonLogoBlue}
          alt="CARBON PLAYER"
          className="w-24 h-24 rounded-full object-cover bg-black mb-5 shadow-[0_0_28px_rgba(22,119,255,0.5)] ring-1 ring-[#38BDF8]/40"
        />
        <h1 className="text-2xl font-bold text-white mb-2">Welcome to CARBON PLAYER</h1>
        <p className="text-sm text-[#AAAAAA] max-w-md mb-6">
          Your offline-ready audio and cinema workspace. Import local music folders, high-bitrate FLAC tracks, or MKV/MP4 films to begin.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAddFolder('music')}
            className="px-5 py-2.5 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-sm transition-colors"
          >
            Add Music Files
          </button>
          <button
            type="button"
            onClick={() => onOpenAddFolder('video')}
            className="px-5 py-2.5 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white font-medium text-sm transition-colors"
          >
            Add Video Files
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-8 max-w-[1400px] mx-auto">
      {/* Hero Focal Anchor */}
      {resumeCandidate && (
        <section className="relative rounded-xl bg-[#191919] border border-[#303030] overflow-hidden">
          <div className="flex flex-col md:flex-row items-stretch">
            <div className="md:w-[340px] lg:w-[400px] shrink-0 relative bg-[#141414]">
              <ArtworkCover
                src={resumeCandidate.artworkPath}
                alt={resumeCandidate.title}
                type={resumeCandidate.type}
                className="w-full h-52 md:h-full"
                rounded="rounded-none"
              />
            </div>
            <div className="flex-1 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#1677FF] mb-1.5">
                  {resumeCandidate.watchedPosition > 1 ? 'Resume Playback' : 'Featured in Your Library'}
                </div>
                <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">
                  {resumeCandidate.title}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[#AAAAAA]">
                  <span>{resumeCandidate.artist}</span>
                  <span aria-hidden="true">·</span>
                  <span>{resumeCandidate.album}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{resumeCandidate.format}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{formatDuration(resumeCandidate.duration)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPlayMedia(resumeCandidate, allMedia)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {resumeCandidate.watchedPosition > 1 ? 'Resume Now' : 'Play Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAddFolder('music')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-sm font-medium transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Import Media
                  </button>
                </div>

                <div className="flex items-center gap-6 text-xs text-[#AAAAAA]">
                  <div>
                    <span className="text-white font-semibold font-mono-tabular">{tracks.length}</span> Tracks
                  </div>
                  <div>
                    <span className="text-white font-semibold font-mono-tabular">{videos.length}</span> Videos
                  </div>
                  <div>
                    <span className="text-white font-semibold font-mono-tabular">{albums.length}</span> Albums
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recently Played */}
      {recentlyPlayed.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recently Played</h2>
            <button
              type="button"
              onClick={() => onNavigate('recent')}
              className="text-xs font-medium text-[#AAAAAA] hover:text-[#1677FF] transition-colors"
            >
              View All
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {recentlyPlayed.map((item) => (
              <MediaSquareCard
                key={item.id}
                item={item}
                isActive={item.id === currentMediaId}
                onPlay={() => onPlayMedia(item, recentlyPlayed)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recently Added */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Recently Added</h2>
          <button
            type="button"
            onClick={() => onNavigate('music')}
            className="text-xs font-medium text-[#AAAAAA] hover:text-[#1677FF] transition-colors"
          >
            Browse Music
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {recentlyAdded.map((item) => (
            <MediaSquareCard
              key={item.id}
              item={item}
              isActive={item.id === currentMediaId}
              onPlay={() => onPlayMedia(item, recentlyAdded)}
            />
          ))}
        </div>
      </section>

      {/* Favorite Tracks & Favorite Videos */}
      {(favoriteTracks.length > 0 || favoriteVideos.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {favoriteTracks.length > 0 && (
            <section className="bg-[#191919] border border-[#303030] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">Favorite Tracks</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('favorites')}
                  className="text-xs text-[#AAAAAA] hover:text-[#1677FF]"
                >
                  All Favorites
                </button>
              </div>
              <div className="divide-y divide-[#262626]">
                {favoriteTracks.slice(0, 4).map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-3 group"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayMedia(t, favoriteTracks)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <ArtworkCover src={t.artworkPath} alt={t.title} className="w-10 h-10" />
                      <div className="min-w-0">
                        <div className={`text-sm font-medium truncate ${t.id === currentMediaId ? 'text-[#1677FF]' : 'text-white group-hover:text-[#1677FF]'}`}>
                          {t.title}
                        </div>
                        <div className="text-xs text-[#AAAAAA] truncate">
                          {t.artist} · {t.format}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-mono-tabular text-[#888888]">{formatDuration(t.duration)}</span>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(t.id)}
                        aria-label="Toggle favorite"
                        className="text-[#1677FF] hover:scale-110 transition-transform"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {favoriteVideos.length > 0 && (
            <section className="bg-[#191919] border border-[#303030] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">Favorite Videos</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('videos')}
                  className="text-xs text-[#AAAAAA] hover:text-[#1677FF]"
                >
                  All Videos
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favoriteVideos.slice(0, 2).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onPlayMedia(v, videos)}
                    className="group text-left bg-[#242424] border border-[#303030] hover:border-[#1677FF]/60 rounded-lg overflow-hidden transition-colors"
                  >
                    <div className="relative aspect-video bg-[#141414]">
                      <ArtworkCover src={v.artworkPath} alt={v.title} type="video" className="w-full h-full" rounded="rounded-none" />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-[#1677FF] text-white flex items-center justify-center">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-sm font-medium text-white truncate">{v.title}</div>
                      <div className="text-xs text-[#AAAAAA] mt-0.5 font-mono-tabular">
                        {v.width && v.height ? `${v.width}×${v.height}` : v.format} · {formatDuration(v.duration)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Quick Access Albums & Playlists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Albums</h2>
            <button
              type="button"
              onClick={() => onNavigate('albums')}
              className="text-xs text-[#AAAAAA] hover:text-[#1677FF]"
            >
              View All Albums
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {albums.slice(0, 4).map((album) => (
              <button
                key={`${album.name}-${album.artist}`}
                type="button"
                onClick={() => album.tracks[0] && onPlayMedia(album.tracks[0], album.tracks)}
                className="group text-left bg-[#242424] border border-[#303030] hover:border-[#444444] rounded-xl p-3 transition-colors"
              >
                <ArtworkCover src={album.artworkPath} alt={album.name} className="w-full aspect-square mb-2.5" />
                <div className="text-sm font-semibold text-white truncate group-hover:text-[#1677FF] transition-colors">
                  {album.name}
                </div>
                <div className="text-xs text-[#AAAAAA] truncate mt-0.5">{album.artist}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Playlists</h2>
            <button
              type="button"
              onClick={() => onNavigate('playlists')}
              className="text-xs text-[#AAAAAA] hover:text-[#1677FF]"
            >
              Manage Playlists
            </button>
          </div>
          <div className="space-y-2">
            {playlists.slice(0, 5).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  onSelectPlaylist(pl.id);
                  onNavigate('playlists');
                }}
                className="w-full flex items-center justify-between bg-[#242424] hover:bg-[#2A2A2A] border border-[#303030] rounded-lg px-3.5 py-2.5 transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-[#191919] border border-[#303030] flex items-center justify-center shrink-0">
                    {pl.smartKey === 'favorites' ? (
                      <Heart className="w-4 h-4 text-[#1677FF]" />
                    ) : (
                      <ListMusic className="w-4 h-4 text-[#AAAAAA]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{pl.name}</div>
                    <div className="text-xs text-[#AAAAAA] truncate">{pl.description}</div>
                  </div>
                </div>
                <span className="text-xs font-mono-tabular text-[#888888] ml-3 shrink-0">
                  {pl.itemCount} items
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function MediaSquareCard({
  item,
  isActive,
  onPlay,
}: {
  item: MediaItem;
  isActive: boolean;
  onPlay: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPlay}
      className={`group text-left bg-[#242424] border rounded-xl p-3 transition-colors ${
        isActive ? 'border-[#1677FF]' : 'border-[#303030] hover:border-[#484848]'
      }`}
    >
      <div className="relative mb-2.5">
        <ArtworkCover
          src={item.artworkPath}
          alt={item.title}
          type={item.type}
          className="w-full aspect-square"
          rounded="rounded-lg"
        />
        <div className="absolute inset-0 rounded-lg bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-10 h-10 rounded-full bg-[#1677FF] text-white flex items-center justify-center shadow-lg">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
        </div>
        {item.type === 'video' && (
          <div className="absolute top-2 right-2 w-6 h-6 rounded-md bg-black/70 flex items-center justify-center">
            <Film className="w-3.5 h-3.5 text-white" />
          </div>
        )}
      </div>
      <div className={`text-sm font-semibold truncate ${isActive ? 'text-[#1677FF]' : 'text-white'}`}>
        {item.title}
      </div>
      <div className="text-xs text-[#AAAAAA] truncate mt-0.5">
        {item.artist} · {item.format}
      </div>
    </button>
  );
}
