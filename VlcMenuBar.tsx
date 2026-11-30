import { useEffect, useRef, useState } from 'react';
import type { MediaItem, NavSection, PlayerSkin } from '../types/media';

interface MenuAction {
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  checked?: boolean;
  dividerAfter?: boolean;
}

interface VlcMenuBarProps {
  skin: PlayerSkin;
  sidebarOpen: boolean;
  currentMedia: MediaItem | null;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  playbackSpeed: number;
  subtitlesEnabled: boolean;
  borderlessVideo: boolean;
  activeSection: NavSection;
  onChangeSkin: (skin: PlayerSkin) => void;
  onToggleSidebar: () => void;
  onOpenFiles: (type: 'music' | 'video') => void;
  onOpenNetworkStream: () => void;
  onOpenJumpToTime: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSpeedChange: (speed: number) => void;
  onVolumeStep: (delta: number) => void;
  onToggleMute: () => void;
  onOpenEqualizer: () => void;
  onToggleSubtitles: () => void;
  onOpenVideoPlayer: () => void;
  onToggleFullscreen: () => void;
  onToggleBorderless: () => void;
  onTakeSnapshot: () => void;
  onOpenMediaInfo: () => void;
  onNavigate: (sec: NavSection) => void;
  onFocusSearch: () => void;
  onOpenAbout: () => void;
}

export function VlcMenuBar({
  skin,
  sidebarOpen,
  currentMedia,
  isPlaying,
  isMuted,
  volume,
  playbackSpeed,
  subtitlesEnabled,
  borderlessVideo,
  activeSection,
  onChangeSkin,
  onToggleSidebar,
  onOpenFiles,
  onOpenNetworkStream,
  onOpenJumpToTime,
  onTogglePlay,
  onStop,
  onPrev,
  onNext,
  onSpeedChange,
  onVolumeStep,
  onToggleMute,
  onOpenEqualizer,
  onToggleSubtitles,
  onOpenVideoPlayer,
  onToggleFullscreen,
  onToggleBorderless,
  onTakeSnapshot,
  onOpenMediaInfo,
  onNavigate,
  onFocusSearch,
  onOpenAbout,
}: VlcMenuBarProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const isVideo = currentMedia?.type === 'video';
  const volPct = Math.round((isMuted ? 0 : volume) * 100);
  const isClassic = skin === 'classic';

  const menus: Record<string, MenuAction[]> = {
    Media: [
      { label: 'Open Music File / Folder...', shortcut: 'Ctrl+O', onClick: () => onOpenFiles('music') },
      { label: 'Open Video File / Folder...', shortcut: 'Ctrl+Shift+O', onClick: () => onOpenFiles('video') },
      { label: 'Open Network Stream...', shortcut: 'Ctrl+N', onClick: onOpenNetworkStream, dividerAfter: true },
      { label: 'Media & Codec Information', shortcut: 'Ctrl+I', onClick: onOpenMediaInfo, disabled: !currentMedia },
      { label: 'Preferences & Settings', onClick: () => onNavigate('settings') },
    ],
    Playback: [
      { label: isPlaying ? 'Pause' : 'Play', shortcut: 'Space', onClick: onTogglePlay },
      { label: 'Stop', onClick: onStop, disabled: !currentMedia, dividerAfter: true },
      { label: 'Previous', shortcut: 'P', onClick: onPrev, disabled: !currentMedia },
      { label: 'Next', shortcut: 'N', onClick: onNext, disabled: !currentMedia, dividerAfter: true },
      { label: 'Speed Faster (+0.1x)', shortcut: ']', onClick: () => onSpeedChange(Math.min(2, Number((playbackSpeed + 0.1).toFixed(2)))) },
      { label: 'Speed Slower (-0.1x)', shortcut: '[', onClick: () => onSpeedChange(Math.max(0.25, Number((playbackSpeed - 0.1).toFixed(2)))) },
      { label: 'Normal Speed (1.0x)', shortcut: '=', onClick: () => onSpeedChange(1), dividerAfter: true },
      { label: 'Jump to Specific Time...', shortcut: 'Ctrl+T', onClick: onOpenJumpToTime, disabled: !currentMedia },
    ],
    Audio: [
      { label: 'Increase Volume (+5%)', shortcut: 'Up', onClick: () => onVolumeStep(0.05) },
      { label: 'Decrease Volume (-5%)', shortcut: 'Down', onClick: () => onVolumeStep(-0.05) },
      { label: 'Boost Volume to 150%', onClick: () => onVolumeStep(1.5 - volume), checked: volume > 1.01 && !isMuted },
      { label: isMuted ? 'Unmute Audio' : 'Mute Audio', shortcut: 'M', onClick: onToggleMute, checked: isMuted, dividerAfter: true },
      { label: 'Audio Effects & 10-Band Equalizer', shortcut: 'E', onClick: onOpenEqualizer },
    ],
    Video: [
      { label: 'Open Player Stage', onClick: onOpenVideoPlayer, disabled: !currentMedia },
      { label: 'Toggle Fullscreen', shortcut: 'F', onClick: onToggleFullscreen, disabled: !isVideo },
      { label: 'Theater Mode (Hide Panels)', onClick: onToggleBorderless, checked: borderlessVideo, disabled: !currentMedia, dividerAfter: true },
      { label: 'Take Frame Snapshot', shortcut: 'Shift+S', onClick: onTakeSnapshot, disabled: !isVideo },
    ],
    Subtitle: [
      { label: subtitlesEnabled ? 'Disable Subtitles' : 'Enable Subtitles', onClick: onToggleSubtitles, checked: subtitlesEnabled, disabled: !isVideo },
      { label: 'Open Video Screen to Load .SRT/.ASS', onClick: onOpenVideoPlayer, disabled: !isVideo },
    ],
    Tools: [
      { label: '10-Band Equalizer & Compressor', shortcut: 'E', onClick: onOpenEqualizer },
      { label: 'Media Properties & Codecs', shortcut: 'Ctrl+I', onClick: onOpenMediaInfo, disabled: !currentMedia },
      { label: 'Search Library', shortcut: 'Ctrl+F', onClick: onFocusSearch },
    ],
    View: [
      { label: 'Skin: Classic Desktop', onClick: () => onChangeSkin('classic'), checked: skin === 'classic' },
      { label: 'Skin: Carbon Dark', onClick: () => onChangeSkin('carbon'), checked: skin === 'carbon', dividerAfter: true },
      { label: 'Show Library Sidebar', onClick: onToggleSidebar, checked: sidebarOpen, dividerAfter: true },
      { label: 'Player Home', onClick: () => onNavigate('home'), checked: activeSection === 'home' },
      { label: 'Now Playing Split Screen', onClick: () => onNavigate('now-playing'), checked: activeSection === 'now-playing' },
      { label: 'Music Library', onClick: () => onNavigate('music'), checked: activeSection === 'music' },
      { label: 'Videos Library', onClick: () => onNavigate('videos'), checked: activeSection === 'videos' },
      { label: 'Play Queue', onClick: () => onNavigate('queue'), checked: activeSection === 'queue' },
    ],
    Help: [
      { label: 'Keyboard Shortcuts & Preferences', onClick: () => onNavigate('settings') },
      { label: 'About CARBON PLAYER', onClick: onOpenAbout },
    ],
  };

  return (
    <header
      ref={barRef}
      style={
        isClassic
          ? { background: 'linear-gradient(180deg, #4B4B4B 0%, #343434 100%)' }
          : undefined
      }
      className={`h-8 shrink-0 px-3 flex items-center justify-between text-xs select-none z-40 ${
        isClassic
          ? 'border-b border-[#1E1E1E] text-[#F1F1F1]'
          : 'bg-[#141414] border-b border-[#2A2A2A]'
      }`}
    >
      <nav className="flex items-center gap-0.5" aria-label="Application menu">
        {Object.keys(menus).map((menuName) => {
          const isOpen = openMenu === menuName;
          return (
            <div key={menuName} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : menuName)}
                onMouseEnter={() => {
                  if (openMenu) setOpenMenu(menuName);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isOpen
                    ? isClassic
                      ? 'bg-[#262626] text-white'
                      : 'bg-[#262626] text-white'
                    : isClassic
                      ? 'text-[#EAEAEA] hover:text-white hover:bg-white/10'
                      : 'text-[#BDBDBD] hover:text-white hover:bg-[#202020]'
                }`}
              >
                {menuName}
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#1E1E1E] border border-[#383838] rounded-lg py-1 shadow-2xl z-50">
                  {menus[menuName].map((item) => (
                    <div key={item.label}>
                      <button
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          setOpenMenu(null);
                          item.onClick();
                        }}
                        className="w-full px-3 py-1.5 flex items-center justify-between text-left text-[11px] text-[#EAEAEA] hover:bg-[#2B2B2B] hover:text-[#38BDF8] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span className="w-3 text-[#1677FF] font-bold">
                            {item.checked ? '✓' : ''}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.shortcut && (
                          <span className="ml-3 text-[10px] font-mono-tabular text-[#888888] shrink-0">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                      {item.dividerAfter && <div className="my-1 border-t border-[#2E2E2E]" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 text-[11px] font-mono-tabular min-w-0">
        {currentMedia && (
          <span className={`truncate max-w-[240px] hidden md:inline ${isClassic ? 'text-[#DCDCDC]' : 'text-[#AAAAAA]'}`}>
            {currentMedia.title}
          </span>
        )}
        <button
          type="button"
          onClick={() => onChangeSkin(isClassic ? 'carbon' : 'classic')}
          title="Switch Player Skin"
          className={`px-2 py-0.5 rounded text-[10px] font-sans font-medium transition-colors whitespace-nowrap shrink-0 ${
            isClassic
              ? 'bg-black/30 hover:bg-black/50 text-[#E5E5E5] border border-white/15'
              : 'bg-[#202430] hover:bg-[#2B3142] text-[#CBD5E1] border border-[#32394C]'
          }`}
        >
          Skin: {isClassic ? 'Classic' : 'Carbon'}
        </button>
        <span className={`shrink-0 ${volPct > 100 ? 'text-[#38BDF8]' : isClassic ? 'text-[#CCCCCC]' : 'text-[#888888]'}`}>
          Vol {volPct}%
        </span>
      </div>
    </header>
  );
}
