import { useRef, useState } from 'react';
import { Clock, FolderPlus, Globe, Info, ListMusic, Upload, X } from 'lucide-react';
import type { MediaItem, MediaType, Playlist } from '../types/media';
import { formatBitrate, formatDuration, formatFileSize } from '../utils/formatters';

export function AddMediaModal({
  initialType,
  onClose,
  onScanFolder,
  onUploadFiles,
}: {
  initialType: 'music' | 'video';
  onClose: () => void;
  onScanFolder: (folderPath: string, type: 'music' | 'video') => Promise<void>;
  onUploadFiles: (files: FileList) => Promise<void>;
}) {
  const [folderPath, setFolderPath] = useState('');
  const [mediaType, setMediaType] = useState<'music' | 'video'>(initialType);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderPath.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onScanFolder(folderPath.trim(), mediaType);
      onClose();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setStatusMsg(`Inspecting ${files.length} file(s) with FFprobe...`);
    try {
      await onUploadFiles(files);
      onClose();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#191919] border border-[#303030] rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-[#1677FF]" />
            Import {mediaType === 'music' ? 'Music' : 'Video'} Media
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Upload local files directly */}
        <div className="bg-[#121212] border border-dashed border-[#383838] rounded-xl p-6 text-center space-y-3">
          <Upload className="w-8 h-8 text-[#1677FF] mx-auto" />
          <div className="text-sm font-medium text-white">Select Local Audio or Video Files</div>
          <p className="text-xs text-[#888888]">
            Supports MP3, FLAC, WAV, OGG, OPUS, M4A, MP4, MKV, AVI, MOV, WebM, TS, and more.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="audio/*,video/*,.flac,.mkv,.avi,.wmv,.opus,.ogg,.m4a,.alac,.ape,.ac3,.dts,.ts,.flv"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files)}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="px-5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs disabled:opacity-50"
          >
            {busy ? 'Importing...' : 'Browse Computer Files'}
          </button>
        </div>

        {/* Scan Server / Local Directory Path */}
        <form onSubmit={handleScan} className="space-y-3 pt-2 border-t border-[#2A2A2A]">
          <div className="text-xs font-semibold text-[#AAAAAA]">Or Index Local Directory Path</div>
          <div className="flex items-center gap-2">
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as 'music' | 'video')}
              className="bg-[#121212] border border-[#303030] rounded-lg px-2.5 py-2 text-xs text-white"
            >
              <option value="music">Music</option>
              <option value="video">Video</option>
            </select>
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              placeholder="e.g. resources/media/Music"
              className="flex-1 bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-xs text-white outline-none font-mono-tabular"
            />
            <button
              type="submit"
              disabled={busy || !folderPath.trim()}
              className="px-4 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-xs font-medium text-white disabled:opacity-40"
            >
              Scan
            </button>
          </div>
          {statusMsg && <div className="text-xs text-amber-400">{statusMsg}</div>}
        </form>
      </div>
    </div>
  );
}

export function EditMetadataModal({
  item,
  onClose,
  onSave,
}: {
  item: MediaItem;
  onClose: () => void;
  onSave: (id: number, patch: { title: string; artist: string; album: string; genre: string; trackNumber: number; releaseYear: number | null }) => Promise<void>;
}) {
  const [title, setTitle] = useState(item.title);
  const [artist, setArtist] = useState(item.artist);
  const [album, setAlbum] = useState(item.album);
  const [genre, setGenre] = useState(item.genre);
  const [trackNumber, setTrackNumber] = useState(item.trackNumber);
  const [releaseYear, setReleaseYear] = useState(item.releaseYear ? String(item.releaseYear) : '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(item.id, {
      title,
      artist,
      album,
      genre,
      trackNumber: Number(trackNumber) || 0,
      releaseYear: releaseYear ? Number(releaseYear) : null,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#191919] border border-[#303030] rounded-2xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Edit Media Metadata</h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <Field label="Title" value={title} onChange={setTitle} />
          <Field label="Artist" value={artist} onChange={setArtist} />
          <Field label="Album" value={album} onChange={setAlbum} />
          <div className="grid grid-cols-3 gap-3">
            <Field label="Genre" value={genre} onChange={setGenre} />
            <Field label="Track #" value={String(trackNumber)} onChange={(v) => setTrackNumber(Number(v) || 0)} />
            <Field label="Year" value={releaseYear} onChange={setReleaseYear} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-[#242424] text-xs text-[#AAAAAA]">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#1677FF] text-white font-semibold text-xs">
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1">
      <span className="text-[#AAAAAA] font-medium">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-xs text-white outline-none"
      />
    </label>
  );
}

export function FileInfoModal({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#191919] border border-[#303030] rounded-2xl p-6 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Info className="w-5 h-5 text-[#1677FF]" />
            File & Stream Properties
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#121212] border border-[#2C2C2C] rounded-xl p-4 space-y-2 text-xs">
          <Prop label="Filename" value={item.fileName} />
          <Prop label="Container Format" value={item.format} />
          <Prop label="Duration" value={formatDuration(item.duration)} />
          <Prop label="File Size" value={formatFileSize(item.fileSize)} />
          <Prop label="Bitrate" value={formatBitrate(item.bitrate)} />
          <Prop label="Audio Codec" value={`${item.audioCodec} (${item.sampleRate} Hz, ${item.channels} ch)`} />
          {item.type === 'video' && (
            <>
              <Prop label="Video Codec" value={item.videoCodec || '—'} />
              <Prop label="Resolution" value={item.width && item.height ? `${item.width}×${item.height}` : '—'} />
              <Prop label="Frame Rate" value={item.fps ? `${item.fps} fps` : '—'} />
            </>
          )}
          <Prop label="Audio Streams" value={String(item.audioTracks.length || 1)} />
          <Prop label="Subtitle Streams" value={String(item.subtitleTracks.length)} />
          <Prop label="Signature Hash" value={item.fileHash} />
        </div>

        <div className="text-[11px] font-mono-tabular text-[#888888] break-all bg-[#121212] p-3 rounded-lg border border-[#2C2C2C]">
          {item.filePath}
        </div>
      </div>
    </div>
  );
}

function Prop({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-[#888888]">{label}</span>
      <span className="text-white font-mono-tabular text-right">{value}</span>
    </div>
  );
}

export function AddToPlaylistModal({
  item,
  playlists,
  onClose,
  onAdd,
  onCreateAndAdd,
}: {
  item: MediaItem;
  playlists: Playlist[];
  onClose: () => void;
  onAdd: (playlistId: number, mediaId: number) => Promise<void>;
  onCreateAndAdd: (name: string, mediaId: number) => Promise<void>;
}) {
  const [newName, setNewName] = useState('');
  const customPlaylists = playlists.filter((p) => !p.isSmart);

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#191919] border border-[#303030] rounded-2xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Add to Playlist</h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="text-xs text-[#AAAAAA] truncate">{item.title}</div>

        <div className="space-y-1.5 max-h-52 overflow-y-auto">
          {customPlaylists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={async () => {
                await onAdd(pl.id, item.id);
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs text-white"
            >
              <span className="flex items-center gap-2 truncate">
                <ListMusic className="w-3.5 h-3.5 text-[#1677FF]" />
                {pl.name}
              </span>
              <span className="font-mono-tabular text-[#888888]">{pl.itemCount}</span>
            </button>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            await onCreateAndAdd(newName.trim(), item.id);
            onClose();
          }}
          className="flex items-center gap-2 pt-2 border-t border-[#2A2A2A]"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
          />
          <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#1677FF] text-white text-xs font-semibold">
            Create
          </button>
        </form>
      </div>
    </div>
  );
}

export function NetworkStreamModal({
  onClose,
  onOpenStream,
}: {
  onClose: () => void;
  onOpenStream: (url: string, title: string, mediaType: MediaType) => void;
}) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('video');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter an HTTP or HTTPS media stream URL.');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Only http:// and https:// stream URLs are permitted.');
        return;
      }
      const fallbackTitle =
        title.trim() ||
        decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '') ||
        parsed.hostname;
      onOpenStream(parsed.toString(), fallbackTitle, mediaType);
      onClose();
    } catch {
      setError('Please enter a valid stream URL (e.g. https://example.com/movie.mp4).');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#191919] border border-[#303030] rounded-2xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#1677FF]" />
            Open Network Stream
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="text-[#AAAAAA] font-medium">Network URL (HTTP / HTTPS)</span>
            <input
              type="url"
              autoFocus
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              placeholder="https://stream.example.com/media.mp4"
              className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-xs text-white outline-none font-mono-tabular"
            />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 block space-y-1">
              <span className="text-[#AAAAAA] font-medium">Stream Title (Optional)</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Live Radio / Movie Stream"
                className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-xs text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#AAAAAA] font-medium">Stream Mode</span>
              <select
                value={mediaType}
                onChange={(e) => setMediaType(e.target.value as MediaType)}
                className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-2.5 py-2 text-xs text-white outline-none"
              >
                <option value="video">Video</option>
                <option value="audio">Audio</option>
              </select>
            </label>
          </div>

          <p className="text-[11px] text-[#888888]">
            Streams play directly in CARBON PLAYER without modifying your indexed local library.
          </p>
          {error && <div className="text-xs text-red-400">{error}</div>}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-[#242424] text-xs text-[#AAAAAA]">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs">
            Play Stream
          </button>
        </div>
      </form>
    </div>
  );
}

function parseTimeExpression(input: string): number | null {
  const clean = input.trim();
  if (!clean) return null;
  if (/^\d+(\.\d+)?$/.test(clean)) {
    return Number(clean);
  }
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function JumpToTimeModal({
  currentTime,
  duration,
  onClose,
  onJump,
}: {
  currentTime: number;
  duration: number;
  onClose: () => void;
  onJump: (seconds: number) => void;
}) {
  const [value, setValue] = useState(formatDuration(currentTime));
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTimeExpression(value);
    if (parsed === null) {
      setError('Enter seconds, MM:SS, or HH:MM:SS.');
      return;
    }
    const maxDur = duration > 0 ? duration : parsed;
    onJump(Math.max(0, Math.min(maxDur, parsed)));
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs bg-[#191919] border border-[#303030] rounded-2xl p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1677FF]" />
            Jump to Time
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-[#888888] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <input
            type="text"
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            placeholder="01:25 or 00:01:25"
            className="w-full bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-sm text-white outline-none font-mono-tabular"
          />
          <div className="flex items-center justify-between text-[11px] text-[#888888] font-mono-tabular">
            <span>Current: {formatDuration(currentTime)}</span>
            <span>Length: {formatDuration(duration)}</span>
          </div>
          {error && <div className="text-xs text-red-400">{error}</div>}
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg bg-[#242424] text-xs text-[#AAAAAA]">
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs">
            Go
          </button>
        </div>
      </form>
    </div>
  );
}

