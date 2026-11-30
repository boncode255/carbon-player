import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Edit2,
  ListMusic,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MediaItem, Playlist } from '../types/media';
import { formatDuration } from '../utils/formatters';
import { ArtworkCover } from './ArtworkCover';

interface PlaylistsViewProps {
  playlists: Playlist[];
  selectedPlaylistId: number | null;
  onSelectPlaylist: (id: number) => void;
  currentMediaId: number | null;
  onPlayMedia: (item: MediaItem, queue?: MediaItem[]) => void;
  onShufflePlay: (queue: MediaItem[]) => void;
  onCreatePlaylist: (name: string, description: string) => Promise<void>;
  onRenamePlaylist: (id: number, name: string) => Promise<void>;
  onDeletePlaylist: (id: number) => Promise<void>;
  onRemoveItem: (playlistId: number, itemId: number) => Promise<void>;
  onReorderItems: (playlistId: number, orderedIds: number[]) => Promise<void>;
  onImportPlaylistFile: (file: File) => Promise<void>;
}

export function PlaylistsView({
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  currentMediaId,
  onPlayMedia,
  onShufflePlay,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveItem,
  onReorderItems,
  onImportPlaylistFile,
}: PlaylistsViewProps) {
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const selected = playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null;
  const items = selected?.items || [];
  const mediaQueue = items.map((i) => i.media);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreatePlaylist(newName.trim(), '');
    setNewName('');
    setShowCreate(false);
  };

  const handleRenameSubmit = async (id: number) => {
    if (!editName.trim()) return;
    await onRenamePlaylist(id, editName.trim());
    setEditingId(null);
  };

  const moveItem = async (idx: number, delta: number) => {
    if (!selected || selected.isSmart) return;
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await onReorderItems(selected.id, copy.map((c) => c.id));
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Playlists</h1>
          <div className="text-xs text-[#AAAAAA] mt-1">
            Smart collections & custom M3U / M3U8 / PLS playlists
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".m3u,.m3u8,.pls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImportPlaylistFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            Import M3U / PLS
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            New Playlist
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="flex items-center gap-3 bg-[#191919] border border-[#303030] rounded-xl p-4">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Playlist title..."
            autoFocus
            className="flex-1 bg-[#121212] border border-[#303030] focus:border-[#1677FF] rounded-lg px-3 py-2 text-sm text-white outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(false)}
            className="px-3 py-2 rounded-lg bg-[#242424] text-xs text-[#AAAAAA] hover:text-white"
          >
            Cancel
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Playlist Picker */}
        <div className="lg:col-span-4 space-y-2">
          {playlists.map((pl) => {
            const active = selected?.id === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => onSelectPlaylist(pl.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border text-left transition-colors ${
                  active
                    ? 'bg-[#242424] border-[#1677FF]'
                    : 'bg-[#191919] border-[#303030] hover:border-[#444444]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ArtworkCover src={pl.coverPath} alt={pl.name} className="w-11 h-11" />
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold truncate ${active ? 'text-[#1677FF]' : 'text-white'}`}>
                      {pl.name}
                    </div>
                    <div className="text-xs text-[#AAAAAA] truncate">
                      {pl.isSmart ? 'Smart Playlist' : 'Custom Playlist'} ·{' '}
                      <span className="font-mono-tabular">{pl.itemCount} items</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Playlist Detail */}
        <div className="lg:col-span-8 bg-[#191919] border border-[#303030] rounded-xl overflow-hidden flex flex-col">
          {selected ? (
            <>
              <div className="p-5 border-b border-[#2A2A2A] flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  {editingId === selected.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="bg-[#121212] border border-[#1677FF] rounded px-2.5 py-1 text-sm text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSubmit(selected.id)}
                        className="px-3 py-1 rounded bg-[#1677FF] text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <h2 className="text-xl font-bold text-white truncate">{selected.name}</h2>
                  )}
                  <p className="text-xs text-[#AAAAAA] mt-1">{selected.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {mediaQueue.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => onPlayMedia(mediaQueue[0], mediaQueue)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1677FF] hover:bg-[#2E8BFF] text-white shadow-[0_0_16px_rgba(22,119,255,0.35)] font-semibold text-xs"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play
                      </button>
                      <button
                        type="button"
                        onClick={() => onShufflePlay(mediaQueue)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        Shuffle
                      </button>
                      <a
                        href={`/api/playlists/${selected.id}/export?format=m3u8`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        M3U8
                      </a>
                      <a
                        href={`/api/playlists/${selected.id}/export?format=pls`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] border border-[#303030] text-white text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PLS
                      </a>
                    </>
                  )}
                  {!selected.isSmart && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(selected.id);
                          setEditName(selected.name);
                        }}
                        title="Rename Playlist"
                        className="p-2 rounded-lg bg-[#242424] border border-[#303030] text-[#AAAAAA] hover:text-white"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlaylist(selected.id)}
                        title="Delete Playlist"
                        className="p-2 rounded-lg bg-[#242424] border border-[#303030] text-[#AAAAAA] hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {items.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#888888] flex flex-col items-center gap-2">
                  <ListMusic className="w-8 h-8 text-[#555555]" />
                  <span>This playlist has no items yet. Use the + icon on any song or video to add items.</span>
                </div>
              ) : (
                <div className="divide-y divide-[#262626]">
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#222222] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onPlayMedia(item.media, mediaQueue)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <span className="w-5 text-xs font-mono-tabular text-[#777777]">{idx + 1}</span>
                        <ArtworkCover src={item.media.artworkPath} alt={item.media.title} type={item.media.type} className="w-10 h-10" />
                        <div className="min-w-0">
                          <div className={`text-sm font-medium truncate ${item.media.id === currentMediaId ? 'text-[#1677FF]' : 'text-white'}`}>
                            {item.media.title}
                          </div>
                          <div className="text-xs text-[#AAAAAA] truncate">
                            {item.media.artist} · {item.media.format}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-mono-tabular text-[#888888] mr-2">
                          {formatDuration(item.media.duration)}
                        </span>
                        {!selected.isSmart && (
                          <>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 text-[#888888] hover:text-white disabled:opacity-30"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveItem(idx, 1)}
                              disabled={idx === items.length - 1}
                              className="p-1 text-[#888888] hover:text-white disabled:opacity-30"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(selected.id, item.id)}
                              className="p-1 text-[#888888] hover:text-red-400"
                              title="Remove from playlist"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
