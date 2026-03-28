import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  createPlaylist,
  deletePlaylist,
  getPlaylistTracks,
  getPlaylists,
  getTrackFilePath,
  PlaylistMetadata,
  renamePlaylist,
  reorderPlaylistTracks,
  removeTrackFromPlaylist,
  TrackMetadata,
  updatePlaylistDescription,
} from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { usePlayerStore } from '../store/playerStore';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Disc3,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useThemeColors } from '../hooks/useThemeColors';
import Modal from './Modal';

export default function PlaylistsView() {
  const [playlists, setPlaylists] = useState<PlaylistMetadata[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<PlaylistMetadata | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<TrackMetadata[]>([]);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDescription, setPlaylistDescription] = useState('');
  const [renameValue, setRenameValue] = useState('');
  const [descriptionDraft, setDescriptionDraft] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    currentTrack,
    playbackState,
    setCurrentTrack,
    setPlaybackSource,
  } = usePlayerStore();
  const themeColors = useThemeColors();

  useEffect(() => {
    void loadPlaylists();
  }, []);

  useEffect(() => {
    if (selectedPlaylist) {
      void loadPlaylistTracks(selectedPlaylist.id);
      setDescriptionDraft(selectedPlaylist.description || '');
    }
  }, [selectedPlaylist]);

  const totalDuration = useMemo(
    () => playlistTracks.reduce((sum, track) => sum + track.duration_ms, 0),
    [playlistTracks]
  );

  async function loadPlaylists() {
    try {
      const loaded = await getPlaylists();
      setPlaylists(loaded);
      if (selectedPlaylist) {
        const updatedSelected = loaded.find((playlist) => playlist.id === selectedPlaylist.id) || null;
        setSelectedPlaylist(updatedSelected);
      }
    } catch (error) {
      console.error('Failed to load playlists:', error);
    }
  }

  async function loadPlaylistTracks(playlistId: string) {
    try {
      const tracks = await getPlaylistTracks(playlistId);
      setPlaylistTracks(tracks);
    } catch (error) {
      console.error('Failed to load playlist tracks:', error);
    }
  }

  async function handleCreatePlaylist() {
    const normalizedName = playlistName.trim();
    if (!normalizedName || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const playlist = await createPlaylist(normalizedName, playlistDescription);
      setIsCreateModalOpen(false);
      setPlaylistName('');
      setPlaylistDescription('');
      await loadPlaylists();
      setSelectedPlaylist(playlist);
    } catch (error) {
      console.error('Failed to create playlist:', error);
      alert(`Failed to create playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRenamePlaylist() {
    if (!selectedPlaylist || !renameValue.trim() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      await renamePlaylist(selectedPlaylist.id, renameValue.trim());
      setIsRenameModalOpen(false);
      await loadPlaylists();
    } catch (error) {
      console.error('Failed to rename playlist:', error);
      alert(`Failed to rename playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeletePlaylist(playlist: PlaylistMetadata) {
    const confirmed = window.confirm(`Delete playlist "${playlist.name}"?`);
    if (!confirmed) {
      return;
    }

    try {
      await deletePlaylist(playlist.id);
      if (selectedPlaylist?.id === playlist.id) {
        setSelectedPlaylist(null);
        setPlaylistTracks([]);
      }
      await loadPlaylists();
    } catch (error) {
      console.error('Failed to delete playlist:', error);
      alert(`Failed to delete playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function handleSaveDescription() {
    if (!selectedPlaylist || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      await updatePlaylistDescription(selectedPlaylist.id, descriptionDraft);
      await loadPlaylists();
    } catch (error) {
      console.error('Failed to update playlist description:', error);
      alert(`Failed to update playlist description: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePlayPlaylist(trackIndex = 0) {
    const track = playlistTracks[trackIndex];
    if (!track) {
      return;
    }

    try {
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }

      setPlaybackSource('playlist', playlistTracks, trackIndex);
      await audioPlayer.playTrack(track, filePath);
      setCurrentTrack(track);
      usePlayerStore.getState().setPlaybackState('playing');
    } catch (error) {
      console.error('Failed to play playlist track:', error);
      alert(`Failed to play playlist track: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function handleRemoveTrack(trackId: string) {
    if (!selectedPlaylist) {
      return;
    }

    try {
      await removeTrackFromPlaylist(selectedPlaylist.id, trackId);
      await loadPlaylists();
      await loadPlaylistTracks(selectedPlaylist.id);
    } catch (error) {
      console.error('Failed to remove track from playlist:', error);
      alert(`Failed to remove track from playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async function handleMoveTrack(trackId: string, direction: -1 | 1) {
    if (!selectedPlaylist) {
      return;
    }

    const index = playlistTracks.findIndex((track) => track.id === trackId);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= playlistTracks.length) {
      return;
    }

    const reordered = [...playlistTracks];
    const [track] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, track);

    setPlaylistTracks(reordered);

    try {
      await reorderPlaylistTracks(
        selectedPlaylist.id,
        reordered.map((item) => item.id)
      );
      await loadPlaylists();
    } catch (error) {
      console.error('Failed to reorder playlist tracks:', error);
      alert(`Failed to reorder playlist tracks: ${error instanceof Error ? error.message : 'Unknown error'}`);
      await loadPlaylistTracks(selectedPlaylist.id);
    }
  }

  if (selectedPlaylist) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-8 theme-page-header">
          <div className="flex items-start gap-4">
            <motion.button
              onClick={() => setSelectedPlaylist(null)}
              whileHover={{ scale: 1.08, x: -2 }}
              whileTap={{ scale: 0.95 }}
              className="mt-1 rounded-lg p-2 theme-text-secondary transition-colors theme-hover-surface hover:text-[color:var(--text-primary)]"
            >
              <ArrowLeft size={20} />
            </motion.button>
            <div className="flex-1">
              <div className="mb-4 flex items-center gap-3 text-xs uppercase tracking-[0.25em] theme-text-tertiary">
                <span>Playlist</span>
                <span className="h-1 w-1 rounded-full" style={{ backgroundColor: 'var(--panel-border)' }} />
                <span>Curated</span>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div>
                  <h1 className="mb-2 text-4xl font-bold tracking-tight theme-text-primary">{selectedPlaylist.name}</h1>
                  <p className="text-sm theme-text-secondary">
                    {playlistTracks.length} {playlistTracks.length === 1 ? 'track' : 'tracks'} • {formatLongDuration(totalDuration)}
                  </p>
                  {selectedPlaylist.description ? (
                    <p className="mt-4 max-w-2xl text-sm leading-6 theme-text-tertiary">
                      {selectedPlaylist.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setRenameValue(selectedPlaylist.name);
                      setIsRenameModalOpen(true);
                    }}
                    className="rounded-xl theme-panel px-4 py-2.5 text-sm font-medium theme-text-secondary transition-colors theme-hover-surface"
                  >
                    <span className="flex items-center gap-2">
                      <Pencil size={15} />
                      Rename
                    </span>
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void handleDeletePlaylist(selectedPlaylist)}
                    className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/15"
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 size={15} />
                      Delete
                    </span>
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => void handlePlayPlaylist(0)}
                    disabled={playlistTracks.length === 0}
                    className="rounded-xl px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      backgroundColor: themeColors.accent,
                      boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.3)}`,
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Play size={16} fill="currentColor" />
                      Play Playlist
                    </span>
                  </motion.button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-8">
          <div className="mb-6 rounded-3xl theme-panel-overlay p-5">
            <div className="mb-3 text-xs uppercase tracking-[0.18em] theme-text-tertiary">Playlist Note</div>
            <textarea
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
              placeholder="What this sequence is for, when it works best, what it should feel like..."
              className="min-h-[120px] w-full resize-none rounded-2xl px-4 py-3 text-sm leading-6 theme-textarea focus:outline-none"
            />
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-xs theme-text-tertiary">Keep a note on why this playlist exists.</p>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => void handleSaveDescription()}
                disabled={isSubmitting}
                className="rounded-2xl px-4 py-2.5 text-sm font-medium text-white transition-all disabled:opacity-60"
                style={{
                  backgroundColor: themeColors.accent,
                  boxShadow: `0 10px 24px ${themeColors.accentRgba(0.24)}`,
                }}
              >
                {isSubmitting ? 'Saving...' : 'Save Note'}
              </motion.button>
            </div>
          </div>

          {playlistTracks.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full theme-panel">
                  <Disc3 size={32} className="theme-text-tertiary" />
                </div>
                <p className="theme-text-tertiary">This playlist is empty. Add tracks from your library, albums, or queue.</p>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl theme-panel">
              <table className="w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider theme-text-tertiary">
                    <th className="px-5 py-4">#</th>
                    <th className="px-5 py-4">Title</th>
                    <th className="px-5 py-4">Artist</th>
                    <th className="px-5 py-4 text-right">Duration</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {playlistTracks.map((track, index) => {
                    const isPlaying = currentTrack?.id === track.id && playbackState === 'playing';
                    const isPaused = currentTrack?.id === track.id && playbackState === 'paused';

                    return (
                      <motion.tr
                        key={track.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.02 }}
                        className="border-t theme-divider transition-colors theme-hover-surface"
                      >
                        <td className="px-5 py-4 text-sm theme-text-tertiary">{index + 1}</td>
                        <td className="px-5 py-4">
                          <button
                            onClick={() => void handlePlayPlaylist(index)}
                            className="text-left"
                          >
                            <div
                              className="font-medium theme-text-primary"
                              style={isPlaying || isPaused ? { color: themeColors.accent } : undefined}
                            >
                              {track.title}
                            </div>
                            <div className="mt-1 text-sm theme-text-tertiary">{track.album}</div>
                          </button>
                        </td>
                        <td className="px-5 py-4 text-sm theme-text-secondary">{track.artist}</td>
                        <td className="px-5 py-4 text-right font-mono text-sm theme-text-tertiary">
                          {formatDuration(track.duration_ms)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => void handleMoveTrack(track.id, -1)}
                              disabled={index === 0}
                              className="rounded-lg p-2 theme-text-secondary transition-colors theme-hover-surface hover:text-[color:var(--text-primary)] disabled:opacity-30"
                            >
                              <ArrowUp size={16} />
                            </button>
                            <button
                              onClick={() => void handleMoveTrack(track.id, 1)}
                              disabled={index === playlistTracks.length - 1}
                              className="rounded-lg p-2 theme-text-secondary transition-colors theme-hover-surface hover:text-[color:var(--text-primary)] disabled:opacity-30"
                            >
                              <ArrowDown size={16} />
                            </button>
                            <button
                              onClick={() => void handleRemoveTrack(track.id)}
                              className="rounded-lg p-2 theme-text-tertiary transition-colors hover:bg-red-500/10 hover:text-red-300"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Modal isOpen={isRenameModalOpen} onClose={() => setIsRenameModalOpen(false)} title="Rename Playlist">
          <div className="space-y-4">
            <input
              type="text"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-lg theme-input px-4 py-3 focus:outline-none"
              placeholder="Playlist name"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="flex-1 rounded-lg theme-panel px-4 py-3 font-medium theme-text-secondary transition-colors theme-hover-surface"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleRenamePlaylist()}
                disabled={isSubmitting || !renameValue.trim()}
                className="flex-1 rounded-lg px-4 py-3 font-medium text-white transition-colors disabled:opacity-50"
                style={{ backgroundColor: themeColors.accent }}
              >
                Save
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-8 theme-page-header">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between"
        >
          <div>
            <div className="mb-3 inline-flex rounded-full theme-pill px-3 py-1 text-xs uppercase tracking-[0.25em] theme-text-tertiary">
              Curated Listening
            </div>
            <h2 className="mb-2 text-4xl font-bold tracking-tight theme-text-primary">Playlists</h2>
            <p className="text-sm theme-text-tertiary">
              {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsCreateModalOpen(true)}
            className="rounded-xl px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all"
            style={{
              backgroundColor: themeColors.accent,
              boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.3)}`,
            }}
          >
            <span className="flex items-center gap-2">
              <Plus size={16} />
              New Playlist
            </span>
          </motion.button>
        </motion.div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        {playlists.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="max-w-md text-center">
              <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full theme-panel">
                <Disc3 size={36} className="theme-text-tertiary" />
              </div>
              <h3 className="mb-3 text-2xl font-semibold theme-text-primary">Build your first sequence</h3>
              <p className="mb-6 theme-text-tertiary">
                Playlists are where Nuvibe starts to feel personal. Collect tracks from the library, albums, and queue into moods you actually come back to.
              </p>
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="rounded-xl theme-panel px-5 py-3 font-medium theme-text-primary transition-colors theme-hover-surface"
              >
                Create Playlist
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {playlists.map((playlist, index) => (
              <motion.div
                key={playlist.id}
                initial={{ opacity: 0, scale: 0.94, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: index * 0.04, duration: 0.25 }}
                whileHover={{ y: -4 }}
                className="group overflow-hidden rounded-2xl theme-panel transition-all theme-hover-surface"
              >
                <div className="p-6">
                  <div className="mb-6 flex items-start justify-between gap-4">
                    <button
                      onClick={() => setSelectedPlaylist(playlist)}
                      className="flex h-16 w-16 items-center justify-center rounded-2xl border"
                      style={{
                        backgroundColor: themeColors.accentRgba(0.12),
                        borderColor: themeColors.accentRgba(0.2),
                      }}
                    >
                      <Play size={22} fill="currentColor" style={{ color: themeColors.accent }} />
                    </button>
                    <button
                      onClick={() => void handleDeletePlaylist(playlist)}
                      className="rounded-lg p-2 theme-text-tertiary opacity-0 transition-all hover:bg-red-500/10 hover:text-red-300 group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <button onClick={() => setSelectedPlaylist(playlist)} className="w-full text-left">
                    <div className="mb-2 text-xl font-semibold theme-text-primary">{playlist.name}</div>
                    <div className="text-sm theme-text-secondary">
                      {playlist.track_count} {playlist.track_count === 1 ? 'track' : 'tracks'}
                    </div>
                    <div className="mt-3 line-clamp-2 text-sm leading-6 theme-text-tertiary">
                      {playlist.description || 'No curator note yet. Give this sequence a purpose and a mood.'}
                    </div>
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Create Playlist">
        <div className="space-y-4">
          <input
            type="text"
            value={playlistName}
            onChange={(e) => setPlaylistName(e.target.value)}
            className="w-full rounded-lg theme-input px-4 py-3 focus:outline-none"
            placeholder="Night Drive"
          />
          <textarea
            value={playlistDescription}
            onChange={(e) => setPlaylistDescription(e.target.value)}
            className="min-h-[110px] w-full resize-none rounded-lg theme-textarea px-4 py-3 focus:outline-none"
            placeholder="A short note about what belongs here..."
          />
          <div className="flex gap-3">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="flex-1 rounded-lg theme-panel px-4 py-3 font-medium theme-text-secondary transition-colors theme-hover-surface"
            >
              Cancel
            </button>
            <button
              onClick={() => void handleCreatePlaylist()}
              disabled={isSubmitting || !playlistName.trim()}
              className="flex-1 rounded-lg px-4 py-3 font-medium text-white transition-colors disabled:opacity-50"
              style={{ backgroundColor: themeColors.accent }}
            >
              Create
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function formatLongDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}
