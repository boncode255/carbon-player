import {
  Clock,
  Disc,
  Disc3,
  Film,
  FolderPlus,
  Heart,
  Home,
  ListMusic,
  ListVideo,
  Mic2,
  Music,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import type { RefObject } from 'react';
import type { NavSection, Playlist } from '../types/media';
import { CarbonLogo } from './CarbonLogo';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  queueCount: number;
  playlists: Playlist[];
  selectedPlaylistId: number | null;
  onSelectPlaylist: (id: number) => void;
  onCreatePlaylist: () => void;
  onOpenAddFolder: (type: 'music' | 'video') => void;
  onRefreshLibrary: () => void;
  isScanning: boolean;
}

export function Sidebar({
  activeSection,
  onNavigate,
  searchQuery,
  onSearchChange,
  searchInputRef,
  queueCount,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  onCreatePlaylist,
  onOpenAddFolder,
  onRefreshLibrary,
  isScanning,
}: SidebarProps) {
  const navBtn = (section: NavSection, label: string, Icon: typeof Home, count?: number) => {
    const active = activeSection === section;
    return (
      <button
        key={section}
        type="button"
        onClick={() => onNavigate(section)}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors duration-150 whitespace-nowrap ${
          active
            ? 'bg-[#242424] text-white border border-[#303030]'
            : 'text-[#AAAAAA] hover:text-white hover:bg-[#202020] border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1677FF]' : 'text-[#888888]'}`} />
          <span className="truncate">{label}</span>
        </span>
        {typeof count === 'number' && count > 0 && (
          <span className="text-[11px] font-mono-tabular text-[#888888] ml-2">{count}</span>
        )}
      </button>
    );
  };

  const customPlaylists = playlists.filter((p) => !p.isSmart);

  return (
    <aside className="w-[248px] shrink-0 bg-[#191919] border-r border-[#303030] flex flex-col h-full select-none">
      {/* Brand Lockup */}
      <div className="px-4 pt-5 pb-4">
        <CarbonLogo size={32} subtitle="Your Music. Your Movies." />
      </div>

      {/* Global Search */}
      <div className="px-3 pb-3">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[#888888] absolute left-3 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search library (Ctrl+F)"
            aria-label="Search library"
            className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg pl-8 pr-7 py-1.5 text-[13px] text-white placeholder-[#777777] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2 text-[#888888] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 space-y-5 pb-4">
        <div className="space-y-0.5">
          <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#6E6E6E]">Library</div>
          {navBtn('home', 'Home', Home)}
          {navBtn('now-playing', 'Now Playing', Disc3)}
          {navBtn('music', 'Music Library', Music)}
          {navBtn('videos', 'Videos', Film)}
          {navBtn('albums', 'Albums', Disc)}
          {navBtn('artists', 'Artists', Mic2)}
          {navBtn('genres', 'Genres', Tag)}
        </div>

        <div className="space-y-0.5">
          <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#6E6E6E]">Collections</div>
          {navBtn('queue', 'Play Queue', ListVideo, queueCount)}
          {navBtn('playlists', 'Playlists', ListMusic, playlists.length)}
          {navBtn('favorites', 'Favorites', Heart)}
          {navBtn('recent', 'Recently Played', Clock)}
        </div>

        {customPlaylists.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-3 pb-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-[#6E6E6E]">My Playlists</span>
              <button
                type="button"
                onClick={onCreatePlaylist}
                aria-label="New playlist"
                className="text-[#888888] hover:text-[#1677FF] p-0.5 rounded transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {customPlaylists.map((pl) => {
              const isSelected = activeSection === 'playlists' && selectedPlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    onSelectPlaylist(pl.id);
                    onNavigate('playlists');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                    isSelected ? 'bg-[#242424] text-[#1677FF]' : 'text-[#AAAAAA] hover:text-white hover:bg-[#202020]'
                  }`}
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="text-[11px] font-mono-tabular text-[#777777] ml-2">{pl.itemCount}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-0.5 pt-2 border-t border-[#2A2A2A]">
          <div className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#6E6E6E]">Engine & Folders</div>
          {navBtn('equalizer', 'Equalizer', SlidersHorizontal)}
          <button
            type="button"
            onClick={() => onOpenAddFolder('music')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium text-[#AAAAAA] hover:text-white hover:bg-[#202020] transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-[#888888] shrink-0" />
            <span className="truncate">Add Music Folder</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAddFolder('video')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium text-[#AAAAAA] hover:text-white hover:bg-[#202020] transition-colors whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-[#888888] shrink-0" />
            <span className="truncate">Add Video Folder</span>
          </button>
          <button
            type="button"
            onClick={onRefreshLibrary}
            disabled={isScanning}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium text-[#AAAAAA] hover:text-white hover:bg-[#202020] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#888888] shrink-0 ${isScanning ? 'animate-spin text-[#1677FF]' : ''}`} />
            <span className="truncate">{isScanning ? 'Refreshing...' : 'Refresh Library'}</span>
          </button>
          {navBtn('settings', 'Settings', Settings)}
        </div>
      </nav>
    </aside>
  );
}
