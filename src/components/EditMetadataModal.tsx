import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { TrackMetadata } from '../api/tauriCommands';
import Modal from './Modal';
import { Save, X } from 'lucide-react';

interface EditMetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: TrackMetadata | null;
  onSave: (trackId: string, metadata: { title: string; artist: string; album: string; track_number: number | null }) => Promise<void>;
}

export default function EditMetadataModal({ isOpen, onClose, track, onSave }: EditMetadataModalProps) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [trackNumber, setTrackNumber] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (track) {
      setTitle(track.title || '');
      setArtist(track.artist || '');
      setAlbum(track.album || '');
      setTrackNumber(track.track_number?.toString() || '');
    }
  }, [track]);

  const handleSave = async () => {
    if (!track) return;

    setIsSaving(true);
    try {
      await onSave(track.id, {
        title: title.trim(),
        artist: artist.trim(),
        album: album.trim(),
        track_number: trackNumber.trim() ? parseInt(trackNumber.trim()) : null,
      });
      onClose();
    } catch (error) {
      console.error('Failed to save metadata:', error);
      alert('Failed to save metadata. Check console for details.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!track) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Metadata" showCloseButton={true}>
      <div className="space-y-4">
        {[
          { label: 'Title', value: title, onChange: setTitle, placeholder: 'Track title', type: 'text' as const },
          { label: 'Artist', value: artist, onChange: setArtist, placeholder: 'Artist name', type: 'text' as const },
          { label: 'Album', value: album, onChange: setAlbum, placeholder: 'Album name', type: 'text' as const },
          { label: 'Track Number', value: trackNumber, onChange: setTrackNumber, placeholder: 'Track number (optional)', type: 'number' as const },
        ].map((field, index) => (
          <motion.div
            key={field.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <label className="block text-sm font-medium text-gray-300 mb-2">
              {field.label}
            </label>
            <motion.input
              type={field.type}
              value={field.value}
              onChange={(e) => field.onChange(e.target.value)}
              whileFocus={{ scale: 1.02 }}
              className="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.08] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#6366f1]/50 focus:bg-white/[0.05] transition-all"
              placeholder={field.placeholder}
              min={field.type === 'number' ? '1' : undefined}
            />
          </motion.div>
        ))}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="flex items-center gap-3 pt-4"
        >
          <motion.button
            onClick={handleSave}
            disabled={isSaving || !title.trim() || !artist.trim() || !album.trim()}
            whileHover={{ scale: isSaving || !title.trim() || !artist.trim() || !album.trim() ? 1 : 1.02 }}
            whileTap={{ scale: isSaving || !title.trim() || !artist.trim() || !album.trim() ? 1 : 0.98 }}
            className="flex-1 px-4 py-2.5 bg-[#6366f1] text-white rounded-lg hover:bg-[#5856eb] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 font-medium"
          >
            <Save size={18} />
            {isSaving ? 'Saving...' : 'Save'}
          </motion.button>
          <motion.button
            onClick={onClose}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="px-4 py-2.5 bg-white/[0.05] text-gray-300 rounded-lg hover:bg-white/[0.08] transition-all duration-200 font-medium"
          >
            Cancel
          </motion.button>
        </motion.div>
      </div>
    </Modal>
  );
}

