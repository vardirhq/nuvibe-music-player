import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Hash, Layers3, Wand2 } from 'lucide-react';
import { BulkTrackMetadataUpdate, TrackMetadata } from '../api/tauriCommands';
import Modal from './Modal';

interface BulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  tracks: TrackMetadata[];
  onSave: (updates: BulkTrackMetadataUpdate) => Promise<void>;
}

export default function BulkEditModal({ isOpen, onClose, tracks, onSave }: BulkEditModalProps) {
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [albumArtist, setAlbumArtist] = useState('');
  const [renumberFrom, setRenumberFrom] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || tracks.length === 0) {
      return;
    }

    const firstTrack = tracks[0];
    const allSameArtist = tracks.every((track) => track.artist === firstTrack.artist);
    const allSameAlbum = tracks.every((track) => track.album === firstTrack.album);
    const allSameAlbumArtist = tracks.every((track) => track.album_artist === firstTrack.album_artist);

    setArtist(allSameArtist ? firstTrack.artist : '');
    setAlbum(allSameAlbum ? firstTrack.album : '');
    setAlbumArtist(allSameAlbumArtist ? firstTrack.album_artist : '');
    setRenumberFrom('');
  }, [isOpen, tracks]);

  const handleSave = async () => {
    if (!artist.trim() && !album.trim() && !albumArtist.trim() && !renumberFrom.trim()) {
      alert('Please change at least one field or set a renumber starting point.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        artist: artist.trim() || undefined,
        album: album.trim() || undefined,
        album_artist: albumArtist.trim() || undefined,
        renumber_from: renumberFrom.trim() ? parseInt(renumberFrom.trim(), 10) : undefined,
      });
      onClose();
      setArtist('');
      setAlbum('');
      setAlbumArtist('');
      setRenumberFrom('');
    } catch (error) {
      console.error('Failed to save metadata:', error);
      alert(`Failed to save metadata: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Metadata Studio"
      panelClassName="max-w-4xl"
      contentClassName="p-0"
    >
      <div className="grid lg:grid-cols-[280px_1fr]">
        <aside className="border-r theme-divider p-6">
          <div className="rounded-3xl theme-panel p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
              <Layers3 size={12} />
              Batch Scope
            </div>
            <div className="mt-4 text-3xl font-semibold theme-text-primary">{tracks.length}</div>
            <div className="mt-1 text-sm theme-text-secondary">{tracks.length === 1 ? 'track selected' : 'tracks selected'}</div>
          </div>
          <div className="mt-4 rounded-3xl theme-panel-overlay p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
              <Wand2 size={12} />
              Batch Tools
            </div>
            <div className="mt-4 space-y-3 text-sm theme-text-secondary">
              <p>Album artist is the release-level credit. It is usually the right fix for features, compilations, and remixes.</p>
              <p>Renumbering follows the current visible selection order in the library.</p>
            </div>
          </div>
        </aside>

        <div className="p-6">
          <div className="mb-6">
            <h3 className="text-2xl font-semibold theme-text-primary">Apply a shared metadata pass</h3>
            <p className="mt-2 text-sm theme-text-secondary">Leave any field empty to keep each track’s current value. Only the fields you fill in will change.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <StudioField label="Track Artist" value={artist} setValue={setArtist} placeholder="Set the same track artist across the selection" autoFocus />
            <StudioField label="Album" value={album} setValue={setAlbum} placeholder="Set a shared release title" />
            <StudioField label="Album Artist" value={albumArtist} setValue={setAlbumArtist} placeholder="Set the release-level artist credit" />
            <StudioField label="Renumber From" value={renumberFrom} setValue={setRenumberFrom} placeholder="1" type="number" icon={<Hash size={15} />} />
          </div>

          <div className="mt-5 rounded-3xl theme-panel p-5">
            <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">Preview</div>
            <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
              <PreviewTile label="Track Artist" value={artist || 'Keep current values'} />
              <PreviewTile label="Album" value={album || 'Keep current values'} />
              <PreviewTile label="Album Artist" value={albumArtist || 'Keep current values'} />
              <PreviewTile label="Track Numbering" value={renumberFrom ? `Renumber from ${renumberFrom}` : 'Keep current sequence numbers'} />
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className="flex-1 px-4 py-3 theme-panel theme-text-secondary rounded-2xl theme-hover-surface transition-colors font-medium"
            >
              Cancel
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleSave}
              disabled={isSaving || (!artist.trim() && !album.trim() && !albumArtist.trim() && !renumberFrom.trim())}
              className="flex-1 px-4 py-3 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl transition-colors font-medium"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              {isSaving ? 'Applying Studio Pass...' : 'Apply Changes'}
            </motion.button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function StudioField({
  label,
  value,
  setValue,
  placeholder,
  type = 'text',
  autoFocus = false,
  icon,
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
  placeholder: string;
  type?: 'text' | 'number';
  autoFocus?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl theme-panel p-4">
      <label className="mb-3 block text-sm font-medium theme-text-secondary">{label}</label>
      <div className="relative">
        {icon ? <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center theme-text-tertiary">{icon}</div> : null}
        <input
          autoFocus={autoFocus}
          type={type}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className={`w-full rounded-2xl theme-input px-4 py-3 focus:outline-none ${icon ? 'pl-11' : ''}`}
          min={type === 'number' ? '1' : undefined}
        />
      </div>
    </div>
  );
}

function PreviewTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl theme-panel-overlay px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.16em] theme-text-tertiary">{label}</div>
      <div className="mt-2 theme-text-primary">{value}</div>
    </div>
  );
}
