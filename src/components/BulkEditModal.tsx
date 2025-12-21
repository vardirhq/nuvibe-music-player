import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { TrackMetadata } from '../api/tauriCommands';

interface BulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  tracks: TrackMetadata[];
  onSave: (artist: string, album: string) => Promise<void>;
}

export default function BulkEditModal({ isOpen, onClose, tracks, onSave }: BulkEditModalProps) {
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && tracks.length > 0) {
      // Pre-fill with common values if all tracks share the same artist/album
      const firstTrack = tracks[0];
      const allSameArtist = tracks.every(t => t.artist === firstTrack.artist);
      const allSameAlbum = tracks.every(t => t.album === firstTrack.album);
      
      setArtist(allSameArtist ? firstTrack.artist : '');
      setAlbum(allSameAlbum ? firstTrack.album : '');
    }
  }, [isOpen, tracks]);

  const handleSave = async () => {
    if (!artist.trim() && !album.trim()) {
      alert('Please enter at least an artist or album name.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(artist.trim(), album.trim());
      onClose();
      setArtist('');
      setAlbum('');
    } catch (error) {
      console.error('Failed to save metadata:', error);
      alert(`Failed to save metadata: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="bg-[#0f0f15] border border-white/[0.1] rounded-xl shadow-2xl max-w-md w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
            <h2 className="text-xl font-semibold text-white">Bulk Edit Metadata</h2>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all duration-200"
            >
              <X size={20} />
            </button>
          </div>

          <div className="p-6 space-y-6">
            <div>
              <p className="text-sm text-gray-400 mb-4">
                Editing {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
              </p>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Artist
              </label>
              <motion.input
                whileFocus={{ scale: 1.01 }}
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="Leave empty to keep current"
                className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.08] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#6366f1]/50 focus:bg-white/[0.05] transition-all"
                autoFocus
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Album
              </label>
              <motion.input
                whileFocus={{ scale: 1.01 }}
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                placeholder="Leave empty to keep current"
                className="w-full px-4 py-3 bg-white/[0.03] border border-white/[0.08] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#6366f1]/50 focus:bg-white/[0.05] transition-all"
              />
            </motion.div>

            <div className="flex gap-3 pt-2">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-white/[0.03] hover:bg-white/[0.06] text-gray-300 rounded-lg transition-colors font-medium"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSave}
                disabled={isSaving || (!artist.trim() && !album.trim())}
                className="flex-1 px-4 py-3 bg-[#6366f1] hover:bg-[#5856eb] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors font-medium"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

