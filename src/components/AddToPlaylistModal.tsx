import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  addTracksToPlaylist,
  createPlaylist,
  getPlaylists,
  PlaylistMetadata,
} from '../api/tauriCommands';
import Modal from './Modal';
import { ListPlus, Plus } from 'lucide-react';

interface AddToPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  trackIds: string[];
  onComplete?: () => Promise<void> | void;
}

export default function AddToPlaylistModal({
  isOpen,
  onClose,
  trackIds,
  onComplete,
}: AddToPlaylistModalProps) {
  const [playlists, setPlaylists] = useState<PlaylistMetadata[]>([]);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDescription, setPlaylistDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      void loadPlaylists();
    }
  }, [isOpen]);

  async function loadPlaylists() {
    try {
      const loaded = await getPlaylists();
      setPlaylists(loaded);
    } catch (error) {
      console.error('Failed to load playlists:', error);
    }
  }

  async function handleAddToPlaylist(playlistId: string) {
    if (trackIds.length === 0 || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      await addTracksToPlaylist(playlistId, trackIds);
      await onComplete?.();
      onClose();
    } catch (error) {
      console.error('Failed to add tracks to playlist:', error);
      alert(`Failed to add tracks to playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCreateAndAdd() {
    const normalizedName = playlistName.trim();
    if (!normalizedName || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    try {
      const playlist = await createPlaylist(normalizedName, playlistDescription);
      await addTracksToPlaylist(playlist.id, trackIds);
      setPlaylistName('');
      setPlaylistDescription('');
      await onComplete?.();
      onClose();
    } catch (error) {
      console.error('Failed to create playlist:', error);
      alert(`Failed to create playlist: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add to Playlist">
      <div className="space-y-5">
        <p className="text-sm theme-text-secondary">
          Add {trackIds.length} {trackIds.length === 1 ? 'track' : 'tracks'} to an existing playlist, or create a new one.
        </p>

        <div className="space-y-3">
          <label className="block text-sm font-medium theme-text-secondary">Create Playlist</label>
          <div className="flex gap-3">
            <input
              type="text"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              placeholder="Late Night Rotation"
              className="flex-1 px-4 py-3 theme-input rounded-lg focus:outline-none transition-all"
            />
            <motion.button
              whileHover={{ scale: isSubmitting ? 1 : 1.02 }}
              whileTap={{ scale: isSubmitting ? 1 : 0.98 }}
              onClick={handleCreateAndAdd}
              disabled={isSubmitting || !playlistName.trim()}
              className="px-4 py-3 bg-[#6366f1] hover:bg-[#5856eb] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
            >
              <Plus size={16} />
              Create
            </motion.button>
          </div>
          <textarea
            value={playlistDescription}
            onChange={(e) => setPlaylistDescription(e.target.value)}
            placeholder="Optional note about the mood, purpose, or listening ritual..."
            className="min-h-[92px] w-full resize-none rounded-lg px-4 py-3 theme-textarea focus:outline-none transition-all"
          />
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium theme-text-secondary">Existing Playlists</label>
          {playlists.length === 0 ? (
            <div className="rounded-xl theme-panel p-5 text-center text-sm theme-text-tertiary">
              No playlists yet. Create one above.
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-auto pr-1">
              {playlists.map((playlist) => (
                <motion.button
                  key={playlist.id}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => handleAddToPlaylist(playlist.id)}
                  disabled={isSubmitting}
                  className="w-full rounded-xl theme-panel px-4 py-3 text-left transition-colors theme-hover-surface disabled:opacity-50"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium theme-text-primary">{playlist.name}</div>
                      <div className="text-sm theme-text-secondary">
                        {playlist.track_count} {playlist.track_count === 1 ? 'track' : 'tracks'}
                      </div>
                    </div>
                    <ListPlus size={18} className="theme-text-tertiary" />
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
