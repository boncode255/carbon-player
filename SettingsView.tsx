import { useRef, useState } from 'react';
import {
  Database,
  Download,
  FolderOpen,
  HardDrive,
  Keyboard,
  Palette,
  PlayCircle,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  Sliders,
  Subtitles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import type {
  AppSettings,
  AudioSettings,
  EngineCapabilities,
  LibraryFolder,
  MediaItem,
} from '../types/media';
import { formatFileSize } from '../utils/formatters';
import { CarbonLogo } from './CarbonLogo';

interface SettingsViewProps {
  settings: AppSettings;
  audioSettings: AudioSettings;
  folders: LibraryFolder[];
  allMedia: MediaItem[];
  capabilities: EngineCapabilities | null;
  duplicatesCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateAudioSettings: (next: AudioSettings) => void;
  onRemoveFolder: (id: number) => void;
  onRescanLibrary: () => void;
  onOpenAddFolder: (type: 'music' | 'video') => void;
  onRestoreBackup: (file: File) => Promise<void>;
  onResetDefaults: () => void;
}

type SettingsCategory =
  | 'General'
  | 'Appearance'
  | 'Audio'
  | 'Video'
  | 'Subtitles'
  | 'Library'
  | 'Playback'
  | 'Keyboard Shortcuts'
  | 'Storage'
  | 'Privacy'
  | 'About';

const CATEGORIES: { id: SettingsCategory; Icon: typeof SettingsIcon }[] = [
  { id: 'General', Icon: SettingsIcon },
  { id: 'Appearance', Icon: Palette },
  { id: 'Audio', Icon: Sliders },
  { id: 'Video', Icon: Video },
  { id: 'Subtitles', Icon: Subtitles },
  { id: 'Library', Icon: FolderOpen },
  { id: 'Playback', Icon: PlayCircle },
  { id: 'Keyboard Shortcuts', Icon: Keyboard },
  { id: 'Storage', Icon: HardDrive },
  { id: 'Privacy', Icon: Shield },
  { id: 'About', Icon: Database },
];

export function SettingsView({
  settings,
  audioSettings,
  folders,
  allMedia,
  capabilities,
  duplicatesCount,
  onUpdateSettings,
  onUpdateAudioSettings,
  onRemoveFolder,
  onRescanLibrary,
  onOpenAddFolder,
  onRestoreBackup,
  onResetDefaults,
}: SettingsViewProps) {
  const [category, setCategory] = useState<SettingsCategory>('General');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const totalBytes = allMedia.reduce((acc, m) => acc + m.fileSize, 0);
  const missingItems = allMedia.filter((m) => m.missing);

  return (
    <div className="p-6 max-w-[1280px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <div className="text-xs text-[#AAAAAA] mt-1">
          Configure playback engine, library storage, subtitles, keyboard shortcuts, and backups
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Category List */}
        <div className="md:col-span-3 space-y-1">
          {CATEGORIES.map(({ id, Icon }) => {
            const active = category === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-[#242424] text-[#1677FF] border border-[#303030]'
                    : 'text-[#AAAAAA] hover:text-white hover:bg-[#191919] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{id}</span>
              </button>
            );
          })}
        </div>

        {/* Settings Panel */}
        <div className="md:col-span-9 bg-[#191919] border border-[#303030] rounded-xl p-6 space-y-6">
          <h2 className="text-lg font-semibold text-white border-b border-[#2A2A2A] pb-3">{category}</h2>

          {category === 'General' && (
            <div className="space-y-4">
              <SettingRow label="Startup Workspace" desc="Initial screen shown when CARBON PLAYER opens">
                <select
                  value={settings.general.startPage}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      general: { ...settings.general, startPage: e.target.value as 'home' | 'music' | 'videos' },
                    })
                  }
                  className="bg-[#121212] border border-[#303030] rounded-lg px-3 py-1.5 text-xs text-white"
                >
                  <option value="home">Home</option>
                  <option value="music">Music Library</option>
                  <option value="videos">Videos</option>
                </select>
              </SettingRow>

              <SettingRow label="Default Volume" desc="Initial master output volume level">
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.general.defaultVolume}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        general: { ...settings.general, defaultVolume: Number(e.target.value) },
                      })
                    }
                    className="w-32 carbon-slider bg-[#303030] h-1 rounded-full"
                  />
                  <span className="text-xs font-mono-tabular text-[#1677FF] w-10 text-right">
                    {Math.round(settings.general.defaultVolume * 100)}%
                  </span>
                </div>
              </SettingRow>

              <SettingRow label="Remember Video Playback Position" desc="Automatically resume movies and long videos where you left off">
                <input
                  type="checkbox"
                  checked={settings.general.rememberVideoPosition}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      general: { ...settings.general, rememberVideoPosition: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>
            </div>
          )}

          {category === 'Appearance' && (
            <div className="space-y-4">
              <SettingRow label="Player Skin" desc="Switch between the Classic Desktop silver dock and Carbon Obsidian dark theme">
                <div className="flex items-center gap-1 p-1 bg-[#141414] border border-[#303030] rounded-lg">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        appearance: { ...settings.appearance, skin: 'classic' },
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      (settings.appearance.skin || 'classic') === 'classic'
                        ? 'bg-[#1677FF] text-white'
                        : 'text-[#AAAAAA] hover:text-white'
                    }`}
                  >
                    Classic Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        appearance: { ...settings.appearance, skin: 'carbon' },
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      settings.appearance.skin === 'carbon'
                        ? 'bg-[#1677FF] text-white'
                        : 'text-[#AAAAAA] hover:text-white'
                    }`}
                  >
                    Carbon Dark
                  </button>
                </div>
              </SettingRow>

              <SettingRow label="Accent Color" desc="Highlight color used for active playback controls">
                <div className="flex items-center gap-2">
                  {['#1677FF', '#38BDF8', '#19D66B', '#A855F7'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          appearance: { ...settings.appearance, accentColor: color },
                        })
                      }
                      className={`w-6 h-6 rounded-full border-2 ${
                        settings.appearance.accentColor === color ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Accent ${color}`}
                    />
                  ))}
                </div>
              </SettingRow>

              <SettingRow label="Animated Waveform Visualization" desc="Display live FFT frequency bars in the bottom player">
                <input
                  type="checkbox"
                  checked={settings.appearance.showWaveform}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      appearance: { ...settings.appearance, showWaveform: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>
            </div>
          )}

          {category === 'Audio' && (
            <div className="space-y-4">
              <SettingRow label="Gapless Playback" desc="Seamless transitions between consecutive album tracks">
                <input
                  type="checkbox"
                  checked={audioSettings.gapless}
                  onChange={(e) => onUpdateAudioSettings({ ...audioSettings, gapless: e.target.checked })}
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>

              <SettingRow label="Audio Normalization" desc="Dynamic range compression for consistent playback loudness">
                <input
                  type="checkbox"
                  checked={audioSettings.normalization}
                  onChange={(e) => onUpdateAudioSettings({ ...audioSettings, normalization: e.target.checked })}
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>

              <SettingRow label="Crossfade Duration" desc="Overlap fade between tracks (0s disables crossfade)">
                <span className="text-xs font-mono-tabular text-[#1677FF]">{audioSettings.crossfadeSeconds}s</span>
              </SettingRow>
            </div>
          )}

          {category === 'Video' && (
            <div className="space-y-4">
              <SettingRow label="Default Aspect Ratio" desc="Video scaling mode when opening cinema playback">
                <select
                  value={settings.video.defaultAspectRatio}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      video: {
                        ...settings.video,
                        defaultAspectRatio: e.target.value as AppSettings['video']['defaultAspectRatio'],
                      },
                    })
                  }
                  className="bg-[#121212] border border-[#303030] rounded-lg px-3 py-1.5 text-xs text-white"
                >
                  <option value="auto">Auto (Original)</option>
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="4:3">4:3 Standard</option>
                  <option value="21:9">21:9 CinemaScope</option>
                  <option value="fill">Fill Screen</option>
                </select>
              </SettingRow>

              <SettingRow label="Hardware Decoding Preference" desc="Use GPU acceleration (D3D11VA/DXVA2 in Windows mpv build)">
                <input
                  type="checkbox"
                  checked={settings.video.hardwareAcceleration}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      video: { ...settings.video, hardwareAcceleration: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>

              <SettingRow label="Control Overlay Auto-Hide" desc="Inactivity delay before hiding video controls">
                <select
                  value={settings.video.autoHideControlsMs}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      video: { ...settings.video, autoHideControlsMs: Number(e.target.value) },
                    })
                  }
                  className="bg-[#121212] border border-[#303030] rounded-lg px-3 py-1.5 text-xs text-white font-mono-tabular"
                >
                  <option value={2000}>2.0s</option>
                  <option value={3000}>3.0s</option>
                  <option value={5000}>5.0s</option>
                </select>
              </SettingRow>
            </div>
          )}

          {category === 'Subtitles' && (
            <div className="space-y-4">
              <SettingRow label="Subtitle Font Size" desc="Default text size for SRT, ASS, SSA, SUB, and VTT captions">
                <input
                  type="number"
                  min={12}
                  max={48}
                  value={settings.subtitles.fontSize}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitles: { ...settings.subtitles, fontSize: Number(e.target.value) || 20 },
                    })
                  }
                  className="w-20 bg-[#121212] border border-[#303030] rounded-lg px-2.5 py-1 text-xs font-mono-tabular text-white"
                />
              </SettingRow>

              <SettingRow label="Subtitle Text Color" desc="Caption foreground color">
                <input
                  type="color"
                  value={settings.subtitles.color}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitles: { ...settings.subtitles, color: e.target.value },
                    })
                  }
                  className="w-8 h-8 rounded bg-transparent cursor-pointer"
                />
              </SettingRow>

              <SettingRow label="Background Scrim Opacity" desc="Contrast backdrop behind subtitle text">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.subtitles.backgroundOpacity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      subtitles: { ...settings.subtitles, backgroundOpacity: Number(e.target.value) },
                    })
                  }
                  className="w-32 carbon-slider bg-[#303030] h-1 rounded-full"
                />
              </SettingRow>
            </div>
          )}

          {category === 'Library' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#AAAAAA]">
                  Watched Folders ({folders.length}) · Duplicate Groups: <span className="font-mono-tabular text-white">{duplicatesCount}</span> · Missing Files: <span className="font-mono-tabular text-white">{missingItems.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAddFolder('music')}
                    className="px-3 py-1.5 rounded-lg bg-[#1677FF] text-white text-xs font-semibold"
                  >
                    Add Folder / Files
                  </button>
                  <button
                    type="button"
                    onClick={onRescanLibrary}
                    className="px-3 py-1.5 rounded-lg bg-[#242424] border border-[#303030] text-xs text-white"
                  >
                    Rescan All
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#262626] border border-[#303030] rounded-xl overflow-hidden">
                {folders.map((folder) => (
                  <div key={folder.id} className="p-3.5 bg-[#141414] flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs font-mono-tabular text-white truncate">{folder.folderPath}</div>
                      <div className="text-[11px] text-[#888888] mt-0.5">
                        {folder.mediaType.toUpperCase()} · {folder.itemCount} items ·{' '}
                        <span className={folder.available ? 'text-[#1677FF]' : 'text-amber-400'}>
                          {folder.available ? 'Drive Online' : 'Drive Unavailable'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFolder(folder.id)}
                      className="p-1.5 rounded text-[#888888] hover:text-red-400"
                      title="Remove folder from index"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {category === 'Playback' && (
            <div className="space-y-4">
              <SettingRow label="Default Video Playback Speed" desc="Applied when opening new video files">
                <select
                  value={settings.video.defaultSpeed}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      video: { ...settings.video, defaultSpeed: Number(e.target.value) },
                    })
                  }
                  className="bg-[#121212] border border-[#303030] rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-white"
                >
                  {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                    <option key={s} value={s}>
                      {s}x
                    </option>
                  ))}
                </select>
              </SettingRow>
              <SettingRow label="Resume Playback on Launch" desc="Restore previous session state when opening the app">
                <input
                  type="checkbox"
                  checked={settings.general.resumePlaybackOnLaunch}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      general: { ...settings.general, resumePlaybackOnLaunch: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>
            </div>
          )}

          {category === 'Keyboard Shortcuts' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(settings.shortcuts)
                .filter(([action]) => action !== 'lyrics')
                .map(([action, keyBind]) => (
                <div
                  key={action}
                  className="flex items-center justify-between bg-[#141414] border border-[#2C2C2C] rounded-lg px-3.5 py-2.5"
                >
                  <span className="text-xs text-[#CCCCCC] capitalize">
                    {action.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <input
                    type="text"
                    value={keyBind}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        shortcuts: {
                          ...settings.shortcuts,
                          [action]: e.target.value,
                        },
                      })
                    }
                    className="w-24 text-center bg-[#242424] border border-[#383838] rounded px-2 py-1 text-xs font-mono-tabular text-[#1677FF] outline-none focus:border-[#1677FF]"
                  />
                </div>
              ))}
            </div>
          )}

          {category === 'Storage' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#141414] border border-[#2C2C2C] rounded-xl p-4">
                  <div className="text-xs text-[#888888]">Indexed Files</div>
                  <div className="text-xl font-bold font-mono-tabular text-white mt-1">{allMedia.length}</div>
                </div>
                <div className="bg-[#141414] border border-[#2C2C2C] rounded-xl p-4">
                  <div className="text-xs text-[#888888]">Total Media Footprint</div>
                  <div className="text-xl font-bold font-mono-tabular text-white mt-1">{formatFileSize(totalBytes)}</div>
                </div>
                <div className="bg-[#141414] border border-[#2C2C2C] rounded-xl p-4">
                  <div className="text-xs text-[#888888]">SQLite Database Health</div>
                  <div className="text-xl font-bold text-[#1677FF] mt-1">
                    {capabilities?.sqlite ? 'Verified OK' : 'Checking'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="/api/backup"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-xs font-medium text-white"
                >
                  <Download className="w-4 h-4 text-[#1677FF]" />
                  Export Settings & Metadata Backup (JSON)
                </a>

                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void onRestoreBackup(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-xs font-medium text-white"
                >
                  <Upload className="w-4 h-4" />
                  Restore Backup
                </button>

                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-xs font-medium text-red-400"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restore Default Settings
                </button>
              </div>
            </div>
          )}

          {category === 'Privacy' && (
            <div className="space-y-4">
              <SettingRow label="Offline-First Mode" desc="Disable external metadata & lyrics lookups to keep all activity local">
                <span className="text-xs font-mono-tabular text-[#1677FF]">
                  {!settings.privacy.enableOnlineMetadata && !settings.privacy.enableOnlineLyrics ? 'Strictly Offline' : 'Online Enabled'}
                </span>
              </SettingRow>
              <SettingRow label="Allow Optional Metadata Lookups" desc="Fetch missing album info when internet access is available">
                <input
                  type="checkbox"
                  checked={settings.privacy.enableOnlineMetadata}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      privacy: { ...settings.privacy, enableOnlineMetadata: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>
              <SettingRow label="Record Local Playback History" desc="Store play counts and Recently Played entries in local SQLite">
                <input
                  type="checkbox"
                  checked={settings.privacy.recordPlaybackHistory}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      privacy: { ...settings.privacy, recordPlaybackHistory: e.target.checked },
                    })
                  }
                  className="w-4 h-4 accent-[#1677FF]"
                />
              </SettingRow>
            </div>
          )}

          {category === 'About' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <CarbonLogo size={42} subtitle="Your Music. Your Movies. Your World." />
                <span className="text-xs font-mono-tabular text-[#AAAAAA]">
                  Version {capabilities?.version || '1.0.0'} · {capabilities?.runtime === 'electron' ? 'Windows Desktop' : 'Web + FFmpeg Runtime'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#141414] border border-[#2C2C2C] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-white">Multimedia Engine Status</div>
                  <div className="flex justify-between text-[#AAAAAA]">
                    <span>FFmpeg Transcoder</span>
                    <span className="font-mono-tabular text-[#1677FF]">{capabilities?.ffmpeg ? 'Active' : 'Unavailable'}</span>
                  </div>
                  <div className="flex justify-between text-[#AAAAAA]">
                    <span>FFprobe Inspector</span>
                    <span className="font-mono-tabular text-[#1677FF]">{capabilities?.ffprobe ? 'Active' : 'Unavailable'}</span>
                  </div>
                  <div className="flex justify-between text-[#AAAAAA]">
                    <span>SQLite Local Index</span>
                    <span className="font-mono-tabular text-[#1677FF]">{capabilities?.sqlite ? 'Healthy' : 'Error'}</span>
                  </div>
                  <div className="flex justify-between text-[#AAAAAA]">
                    <span>libmpv Native Bridge</span>
                    <span className="font-mono-tabular text-[#AAAAAA]">
                      {capabilities?.mpv ? 'Connected' : 'Desktop Build Target'}
                    </span>
                  </div>
                </div>

                <div className="bg-[#141414] border border-[#2C2C2C] rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-white">Supported Formats</div>
                  <div className="text-[#AAAAAA] leading-relaxed">
                    <span className="text-white">Audio:</span> {capabilities?.supportedAudioFormats.join(', ')}
                  </div>
                  <div className="text-[#AAAAAA] leading-relaxed">
                    <span className="text-white">Video:</span> {capabilities?.supportedVideoFormats.join(', ')}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingRow({
  label,
  desc,
  children,
}: {
  label: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-2 border-b border-[#242424] last:border-b-0">
      <div className="min-w-0">
        <div className="text-sm font-medium text-white">{label}</div>
        <div className="text-xs text-[#888888] mt-0.5">{desc}</div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
