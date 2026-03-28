import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Disc3, FileMusic, RefreshCcw, Save, Sparkles, Tag } from 'lucide-react';
import { getArtwork, TrackMetadata, TrackMetadataUpdate } from '../api/tauriCommands';
import Modal from './Modal';

interface EditMetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: TrackMetadata | null;
  onSave: (trackId: string, metadata: TrackMetadataUpdate) => Promise<void>;
}

const FIELD_CONFIG = [
  { key: 'title', label: 'Title', placeholder: 'Track title', type: 'text' as const },
  { key: 'artist', label: 'Track Artist', placeholder: 'Who is credited on this track?', type: 'text' as const },
  { key: 'album', label: 'Album', placeholder: 'Release name', type: 'text' as const },
  { key: 'album_artist', label: 'Album Artist', placeholder: 'The release-level artist credit', type: 'text' as const },
  { key: 'track_number', label: 'Track Number', placeholder: 'Position in sequence', type: 'number' as const },
] satisfies Array<{ key: keyof TrackMetadataUpdate; label: string; placeholder: string; type: 'text' | 'number' }>;

export default function EditMetadataModal({ isOpen, onClose, track, onSave }: EditMetadataModalProps) {
  const [form, setForm] = useState<TrackMetadataUpdate>({
    title: '',
    artist: '',
    album: '',
    album_artist: '',
    track_number: null,
  });
  const [artwork, setArtwork] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!track) {
      return;
    }

    setForm({
      title: track.title || '',
      artist: track.artist || '',
      album: track.album || '',
      album_artist: track.album_artist || track.artist || '',
      track_number: track.track_number,
    });
  }, [track]);

  useEffect(() => {
    if (!track?.artwork_hash) {
      setArtwork(null);
      return;
    }

    let cancelled = false;

    const loadArtwork = async () => {
      try {
        const data = await getArtwork(track.artwork_hash!);
        if (!cancelled) {
          setArtwork(data);
        }
      } catch (error) {
        console.error('Failed to load artwork for metadata studio:', error);
        if (!cancelled) {
          setArtwork(null);
        }
      }
    };

    void loadArtwork();

    return () => {
      cancelled = true;
    };
  }, [track?.artwork_hash]);

  const changedFields = useMemo(() => {
    if (!track) {
      return [];
    }

    return FIELD_CONFIG.filter((field) => {
      const currentValue = field.key === 'track_number'
        ? (track.track_number ?? '').toString()
        : (track[field.key as keyof TrackMetadata] ?? '').toString();
      const nextValue = field.key === 'track_number'
        ? (form.track_number ?? '').toString()
        : form[field.key].toString();
      return currentValue !== nextValue;
    });
  }, [form, track]);

  if (!track) {
    return null;
  }

  const resetForm = () => {
    setForm({
      title: track.title || '',
      artist: track.artist || '',
      album: track.album || '',
      album_artist: track.album_artist || track.artist || '',
      track_number: track.track_number,
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave(track.id, {
        title: form.title.trim(),
        artist: form.artist.trim(),
        album: form.album.trim(),
        album_artist: form.album_artist.trim() || form.artist.trim(),
        track_number: form.track_number,
      });
      onClose();
    } catch (error) {
      console.error('Failed to save metadata:', error);
      alert('Failed to save metadata. Check console for details.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Metadata Studio"
      panelClassName="max-w-5xl"
      contentClassName="p-0"
    >
      <div className="grid lg:grid-cols-[320px_1fr]">
        <aside className="border-r theme-divider p-6">
          <div className="rounded-3xl theme-panel p-4">
            <div className="aspect-square overflow-hidden rounded-2xl theme-panel">
              {artwork ? (
                <img
                  src={`data:image/jpeg;base64,${artwork}`}
                  alt={track.album}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Disc3 size={54} className="theme-text-tertiary" />
                </div>
              )}
            </div>
            <div className="mt-4">
              <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">Current Entry</div>
              <div className="mt-2 text-2xl font-semibold theme-text-primary">{track.title}</div>
              <div className="mt-1 theme-text-secondary">{track.artist}</div>
              <div className="mt-1 text-sm theme-text-tertiary">{track.album_artist} • {track.album}</div>
            </div>
          </div>

          <div className="mt-5 rounded-3xl theme-panel-overlay p-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
              <Sparkles size={12} />
              Studio Notes
            </div>
            <div className="mt-4 space-y-3 text-sm theme-text-secondary">
              <p>Album artist is what keeps guest-feature tracks and compilations grouped under the same release.</p>
              <p>MP3 files are written back to disk. Other formats still update the app library immediately.</p>
            </div>
            <div className="mt-4 rounded-2xl theme-panel px-4 py-3">
              <div className="text-xs uppercase tracking-[0.16em] theme-text-tertiary">Source File</div>
              <div className="mt-2 flex items-start gap-3 text-sm theme-text-secondary">
                <FileMusic size={16} className="mt-0.5 shrink-0" />
                <span className="break-all">{track.file_path}</span>
              </div>
            </div>
          </div>
        </aside>

        <div className="p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">Quick Edit</div>
              <h3 className="mt-2 text-2xl font-semibold theme-text-primary">Refine this library entry</h3>
              <p className="mt-2 text-sm theme-text-secondary">The studio shows exactly what will change before you write it back.</p>
            </div>
            <button
              onClick={resetForm}
              className="inline-flex items-center gap-2 rounded-2xl theme-panel px-4 py-2.5 text-sm font-medium theme-text-secondary transition-colors theme-hover-surface"
            >
              <RefreshCcw size={15} />
              Reset All
            </button>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4">
              {FIELD_CONFIG.map((field, index) => {
                const currentValue = field.key === 'track_number'
                  ? (track.track_number ?? '').toString()
                  : (track[field.key as keyof TrackMetadata] ?? '').toString();
                const nextValue = field.key === 'track_number'
                  ? (form.track_number ?? '').toString()
                  : form[field.key].toString();
                const isChanged = currentValue !== nextValue;

                return (
                  <motion.div
                    key={field.key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="rounded-3xl theme-panel p-4"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <label className="text-sm font-medium theme-text-secondary">{field.label}</label>
                      {isChanged ? (
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-medium"
                          style={{ backgroundColor: 'rgba(var(--accent-r), var(--accent-g), var(--accent-b), 0.12)', color: 'var(--accent-color)' }}
                        >
                          Changed
                        </span>
                      ) : (
                        <span className="text-[11px] uppercase tracking-[0.16em] theme-text-tertiary">Unchanged</span>
                      )}
                    </div>
                    <input
                      type={field.type}
                      value={field.key === 'track_number' ? (form.track_number ?? '').toString() : form[field.key].toString()}
                      onChange={(event) => {
                        const value = event.target.value;
                        setForm((current) => ({
                          ...current,
                          [field.key]: field.key === 'track_number' ? (value.trim() ? parseInt(value, 10) : null) : value,
                        }));
                      }}
                      className="w-full rounded-2xl px-4 py-3 theme-input focus:outline-none"
                      placeholder={field.placeholder}
                      min={field.type === 'number' ? '1' : undefined}
                    />
                    <div className="mt-3 flex items-start justify-between gap-3 text-xs">
                      <span className="theme-text-tertiary">Current: {currentValue || 'Empty'}</span>
                      {isChanged ? (
                        <button
                          onClick={() => {
                            setForm((current) => ({
                              ...current,
                              [field.key]: field.key === 'track_number'
                                ? track.track_number
                                : (track[field.key as keyof TrackMetadata] as string),
                            }));
                          }}
                          className="theme-text-secondary hover:text-[color:var(--text-primary)] transition-colors"
                        >
                          Revert field
                        </button>
                      ) : null}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="space-y-4">
              <div className="rounded-3xl theme-panel-overlay p-5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
                  <Tag size={12} />
                  Change Preview
                </div>
                <div className="mt-4 space-y-3">
                  {changedFields.length === 0 ? (
                    <div className="rounded-2xl border border-dashed theme-dashed px-4 py-5 text-sm theme-text-tertiary">
                      No changes yet. Adjust any field to preview what will update.
                    </div>
                  ) : (
                    changedFields.map((field) => (
                      <div key={field.key} className="rounded-2xl theme-panel px-4 py-3">
                        <div className="text-[11px] uppercase tracking-[0.16em] theme-text-tertiary">{field.label}</div>
                        <div className="mt-2 grid gap-2 text-sm">
                          <div className="theme-text-tertiary">
                            Before: {field.key === 'track_number' ? (track.track_number ?? 'Empty') : ((track[field.key as keyof TrackMetadata] as string) || 'Empty')}
                          </div>
                          <div className="theme-text-primary">
                            After: {field.key === 'track_number' ? (form.track_number ?? 'Empty') : (form[field.key] || 'Empty')}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-3xl theme-panel p-5">
                <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">Save Scope</div>
                <p className="mt-3 text-sm leading-6 theme-text-secondary">
                  Saving refreshes the track’s library entry and updates any album, queue, and now-playing surfaces that reference it.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <motion.button
              onClick={handleSave}
              disabled={isSaving || !form.title.trim() || !form.artist.trim() || !form.album.trim() || !form.album_artist.trim()}
              whileHover={{ scale: isSaving ? 1 : 1.01 }}
              whileTap={{ scale: isSaving ? 1 : 0.98 }}
              className="flex-1 rounded-2xl px-5 py-3.5 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium shadow-lg"
              style={{ backgroundColor: 'var(--accent-color)' }}
            >
              <Save size={18} />
              {isSaving ? 'Saving Metadata...' : `Save ${changedFields.length > 0 ? `${changedFields.length} Change${changedFields.length === 1 ? '' : 's'}` : 'Metadata'}`}
            </motion.button>
            <motion.button
              onClick={onClose}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="rounded-2xl px-5 py-3.5 theme-panel theme-text-secondary theme-hover-surface transition-all font-medium"
            >
              Cancel
            </motion.button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
