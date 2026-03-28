import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlbumCollectionState,
  AlbumMetadata,
  getAlbumCollectionState,
  getAlbums,
  getArtwork,
  getTrackFilePath,
  getTracksByAlbum,
  saveAlbumCollectionState,
  TrackMetadata,
  TrackMetadataUpdate,
  updateTrackMetadata,
} from '../api/tauriCommands';
import { usePlayerStore } from '../store/playerStore';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Search, Music2, ChevronLeft, Edit, FolderOpen, Disc3, ListPlus, Library, Clock3, Heart, Edit3 } from 'lucide-react';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { electronAPI } from '../api/electronAPI';
import EditMetadataModal from './EditMetadataModal';
import { useThemeColors } from '../hooks/useThemeColors';
import AddToPlaylistModal from './AddToPlaylistModal';

export default function AlbumsView() {
  const [albums, setAlbums] = useState<AlbumMetadata[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumMetadata | null>(null);
  const [albumTracks, setAlbumTracks] = useState<TrackMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [albumCollectionState, setAlbumCollectionState] = useState<AlbumCollectionState | null>(null);
  const [albumNoteDraft, setAlbumNoteDraft] = useState('');
  const [isSavingAlbumState, setIsSavingAlbumState] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: TrackMetadata } | null>(null);
  const [editModalTrack, setEditModalTrack] = useState<TrackMetadata | null>(null);
  const [playlistTrackIds, setPlaylistTrackIds] = useState<string[] | null>(null);
  const { currentTrack, playbackState, setCurrentTrack, setPlaybackSource, addToQueue } = usePlayerStore();
  const themeColors = useThemeColors();

  useEffect(() => {
    loadAlbums();
  }, []);

  useEffect(() => {
    if (selectedAlbum) {
      loadAlbumTracks(selectedAlbum.id);
      void loadAlbumCollectionState(selectedAlbum.id);
    }
  }, [selectedAlbum]);

  async function loadAlbums() {
    try {
      const loaded = await getAlbums();
      setAlbums(loaded as AlbumMetadata[]);
    } catch (error) {
      console.error('Failed to load albums:', error);
    }
  }

  async function loadAlbumTracks(albumId: string) {
    try {
      const tracks = await getTracksByAlbum(albumId);
      setAlbumTracks(tracks);
    } catch (error) {
      console.error('Failed to load album tracks:', error);
    }
  }

  async function loadAlbumCollectionState(albumId: string) {
    try {
      const state = await getAlbumCollectionState(albumId);
      setAlbumCollectionState(state);
      setAlbumNoteDraft(state.note);
    } catch (error) {
      console.error('Failed to load album collection state:', error);
    }
  }

  const filteredAlbums = useMemo(() => {
    return albums.filter((album) => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        album.album.toLowerCase().includes(query) ||
        album.album_artist.toLowerCase().includes(query) ||
        album.artist.toLowerCase().includes(query)
      );
    });
  }, [albums, searchQuery]);

  const albumDuration = useMemo(
    () => albumTracks.reduce((total, track) => total + track.duration_ms, 0),
    [albumTracks]
  );

  const handlePlayTrack = async (track: TrackMetadata) => {
    try {
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      
      // Find the index of this track in the album tracks
      const trackIndex = albumTracks.findIndex(t => t.id === track.id);
      
      // Set playback source to playlist (albums are like playlists)
      setPlaybackSource('playlist', albumTracks, trackIndex >= 0 ? trackIndex : 0);
      
      await audioPlayer.playTrack(track, filePath);
      setCurrentTrack(track);
      usePlayerStore.getState().setPlaybackState('playing');
    } catch (error) {
      console.error('[Frontend] Failed to play track:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to play track: ${errorMessage}`);
    }
  };

  const handlePlayAlbum = async () => {
    if (albumTracks.length > 0) {
      const filePath = await getTrackFilePath(albumTracks[0].id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      
      // Set playback source to playlist
      setPlaybackSource('playlist', albumTracks, 0);
      
      await audioPlayer.playTrack(albumTracks[0], filePath);
      setCurrentTrack(albumTracks[0]);
      usePlayerStore.getState().setPlaybackState('playing');
    }
  };

  const handleContextMenu = (e: React.MouseEvent, track: TrackMetadata) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, track });
  };

  const handleAddToQueue = (track: TrackMetadata) => {
    addToQueue([track]);
  };

  const handleShowInFolder = async (track: TrackMetadata) => {
    try {
      const filePath = await getTrackFilePath(track.id);
      if (filePath) {
        await electronAPI.showInFolder(filePath);
      }
    } catch (error) {
      console.error('Failed to show file in folder:', error);
    }
  };

  const handleEditMetadata = (track: TrackMetadata) => {
    setEditModalTrack(track);
    setContextMenu(null);
  };

  const handleAddToPlaylist = (track: TrackMetadata) => {
    setPlaylistTrackIds([track.id]);
    setContextMenu(null);
  };

  const handleSaveMetadata = async (trackId: string, metadata: TrackMetadataUpdate) => {
    await updateTrackMetadata(trackId, metadata);
    // Reload album tracks to reflect changes
    if (selectedAlbum) {
      await loadAlbumTracks(selectedAlbum.id);
    }
  };

  const handleSaveAlbumState = async (nextFavorite: boolean = albumCollectionState?.is_favorite ?? false) => {
    if (!selectedAlbum) {
      return;
    }

    setIsSavingAlbumState(true);
    try {
      await saveAlbumCollectionState(selectedAlbum.id, albumNoteDraft, nextFavorite);
      await loadAlbumCollectionState(selectedAlbum.id);
    } catch (error) {
      console.error('Failed to save album collection state:', error);
    } finally {
      setIsSavingAlbumState(false);
    }
  };

  const contextMenuItems = (track: TrackMetadata): ContextMenuItem[] => [
    {
      label: 'Play',
      icon: <Play size={16} />,
      onClick: () => handlePlayTrack(track),
    },
    {
      label: 'Add to Queue',
      icon: <Play size={16} />,
      onClick: () => handleAddToQueue(track),
    },
    {
      separator: true,
      label: '',
      onClick: () => {},
    },
    {
      label: 'Edit Metadata',
      icon: <Edit size={16} />,
      onClick: () => handleEditMetadata(track),
    },
    {
      label: 'Add to Playlist',
      icon: <ListPlus size={16} />,
      onClick: () => handleAddToPlaylist(track),
    },
    {
      label: 'Show in Folder',
      icon: <FolderOpen size={16} />,
      onClick: () => handleShowInFolder(track),
    },
  ];

  // If an album is selected, show its tracks
  if (selectedAlbum) {
    return (
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="p-8 theme-page-header">
          <div className="flex items-start gap-6 mb-8">
            <motion.button
              onClick={() => setSelectedAlbum(null)}
              whileHover={{ scale: 1.1, x: -2 }}
              whileTap={{ scale: 0.95 }}
              className="mt-1 p-2 rounded-lg theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-colors"
            >
              <ChevronLeft size={20} />
            </motion.button>
            <AlbumHeroArtwork album={selectedAlbum} />
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 rounded-full theme-pill px-3 py-1 text-[11px] uppercase tracking-[0.24em] theme-text-tertiary">
                <Library size={12} />
                Album Focus
              </div>
              <h1 className="text-4xl font-semibold mt-4 mb-2 tracking-tight">{selectedAlbum.album}</h1>
              <p className="text-lg theme-text-secondary mb-5">{selectedAlbum.album_artist}</p>
              <div className="flex flex-wrap gap-3 text-sm theme-text-secondary">
                <div className="rounded-full theme-pill px-4 py-2">
                  {albumTracks.length} {albumTracks.length === 1 ? 'track' : 'tracks'}
                </div>
                <div className="rounded-full theme-pill px-4 py-2 flex items-center gap-2">
                  <Clock3 size={14} />
                  {formatLongDuration(albumDuration)}
                </div>
                {albumCollectionState ? (
                  <div className="rounded-full theme-pill px-4 py-2">
                    {albumCollectionState.play_count} {albumCollectionState.play_count === 1 ? 'listen' : 'listens'}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="flex gap-3">
              {albumTracks.length > 0 && (
                <motion.button
                  onClick={handlePlayAlbum}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-5 py-2.5 text-white rounded-lg transition-all text-sm font-medium flex items-center gap-2 shadow-lg"
                  style={{
                    backgroundColor: themeColors.accent,
                    boxShadow: `0 10px 24px ${themeColors.accentRgba(0.24)}`,
                  }}
                >
                  <Play size={16} fill="currentColor" />
                  Play Album
                </motion.button>
              )}
              {albumTracks.length > 0 && (
                <motion.button
                  onClick={() => setPlaylistTrackIds(albumTracks.map((track) => track.id))}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 theme-panel theme-text-primary transition-all theme-hover-surface"
                >
                  <ListPlus size={16} />
                  Add Album to Playlist
                </motion.button>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="rounded-3xl theme-panel p-5 backdrop-blur-sm">
              <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
                <Heart size={12} />
                Collector State
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <AlbumStatCard
                  label="Plays"
                  value={(albumCollectionState?.play_count ?? 0).toString()}
                />
                <AlbumStatCard
                  label="Last Visit"
                  value={albumCollectionState?.last_played_at ? formatAlbumDate(albumCollectionState.last_played_at) : 'First spin'}
                />
                <AlbumStatCard
                  label="Tracks"
                  value={(albumCollectionState?.track_count ?? albumTracks.length).toString()}
                />
                <AlbumStatCard
                  label="Runtime"
                  value={formatLongDuration(albumCollectionState?.total_duration_ms ?? albumDuration)}
                />
              </div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => void handleSaveAlbumState(!(albumCollectionState?.is_favorite ?? false))}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition-all"
                style={albumCollectionState?.is_favorite ? {
                  borderColor: themeColors.accentRgba(0.28),
                  backgroundColor: themeColors.accentRgba(0.14),
                  color: themeColors.accent,
                } : {
                  borderColor: 'var(--panel-border)',
                  backgroundColor: 'var(--panel-muted)',
                  color: 'var(--text-primary)',
                }}
              >
                <Heart size={16} fill={albumCollectionState?.is_favorite ? 'currentColor' : 'none'} />
                {albumCollectionState?.is_favorite ? 'On Essentials Shelf' : 'Mark as Essential'}
              </motion.button>
            </div>

            <div className="rounded-3xl theme-panel-overlay p-5 backdrop-blur-sm">
              <div className="mb-4 flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
                <Edit3 size={12} />
                Personal Note
              </div>
              <textarea
                value={albumNoteDraft}
                onChange={(e) => setAlbumNoteDraft(e.target.value)}
                placeholder="Why this album matters, where you found it, what mood it belongs to..."
                className="min-h-[132px] w-full resize-none rounded-2xl px-4 py-3 text-sm leading-6 theme-textarea focus:outline-none"
              />
              <div className="mt-4 flex items-center justify-between gap-4">
                <p className="text-xs theme-text-tertiary">
                  This note stays local to your collection.
                </p>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void handleSaveAlbumState()}
                  disabled={isSavingAlbumState}
                  className="rounded-2xl px-4 py-2.5 text-sm font-medium text-white transition-all disabled:opacity-60"
                  style={{
                    backgroundColor: themeColors.accent,
                    boxShadow: `0 10px 24px ${themeColors.accentRgba(0.24)}`,
                  }}
                >
                  {isSavingAlbumState ? 'Saving...' : 'Save Note'}
                </motion.button>
              </div>
            </div>
          </div>
        </div>

        {/* Track List */}
        <div className="flex-1 overflow-auto">
          {albumTracks.length === 0 ? (
            <div className="flex items-center justify-center h-full p-8">
              <div className="text-center">
                <p className="theme-text-tertiary">No tracks found in this album.</p>
              </div>
            </div>
          ) : (
            <div className="p-8">
              <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr className="border-b theme-divider text-left text-xs font-semibold theme-text-tertiary uppercase tracking-wider">
                  <th className="pb-4 pl-4 font-semibold w-12">#</th>
                  <th className="pb-4 px-4 font-semibold">Title</th>
                  <th className="pb-4 px-4 font-semibold text-right">Duration</th>
                  <th className="pb-4 pr-4 w-12"></th>
                </tr>
              </thead>
              <tbody>
                  {albumTracks.map((track, index) => {
                    const isPlaying = currentTrack?.id === track.id && playbackState === 'playing';
                    const isPaused = currentTrack?.id === track.id && playbackState === 'paused';
                    
                    return (
                      <motion.tr
                        key={track.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.02, duration: 0.3 }}
                        whileHover={{ x: 4 }}
                        className={`transition-colors group cursor-pointer select-none rounded-lg my-1 ${
                          isPlaying || isPaused
                            ? ''
                            : 'border border-transparent theme-hover-surface'
                        }`}
                        style={isPlaying || isPaused ? {
                          backgroundColor: themeColors.accentRgba(0.1),
                          borderColor: themeColors.accentRgba(0.2),
                        } : undefined}
                        onDoubleClick={() => handlePlayTrack(track)}
                        onContextMenu={(e) => handleContextMenu(e, track)}
                      >
                        <td className="py-4 pl-4 theme-text-tertiary text-sm font-mono select-none first:rounded-l-lg">
                          {track.track_number || index + 1}
                        </td>
                        <td className="py-4 px-4 font-medium text-[15px] select-none theme-text-primary">
                          <div className="flex items-center gap-3">
                            {(isPlaying || isPaused) && (
                              <Music2 
                                size={16} 
                                className={isPlaying ? 'animate-pulse' : ''} 
                                style={{ color: themeColors.accent }}
                              />
                            )}
                            <span style={isPlaying || isPaused ? { color: themeColors.accent } : undefined}>{track.title}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 theme-text-tertiary text-right text-sm font-mono select-none">{formatDuration(track.duration_ms)}</td>
                        <td className="py-4 pr-4 last:rounded-r-lg">
                          <button
                            onClick={() => handlePlayTrack(track)}
                            className="opacity-0 group-hover:opacity-100 p-2 rounded-lg theme-hover-surface active:scale-95 transition-all"
                          >
                            <Play size={16} fill="currentColor" />
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Context Menu */}
        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            items={contextMenuItems(contextMenu.track)}
            onClose={() => setContextMenu(null)}
          />
        )}

        {/* Edit Metadata Modal */}
        <EditMetadataModal
          isOpen={editModalTrack !== null}
          onClose={() => setEditModalTrack(null)}
          track={editModalTrack}
          onSave={handleSaveMetadata}
        />

        <AddToPlaylistModal
          isOpen={playlistTrackIds !== null}
          onClose={() => setPlaylistTrackIds(null)}
          trackIds={playlistTrackIds ?? []}
        />
      </div>
    );
  }

  // Show album grid
  return (
    <div className="h-full flex flex-col">
      <div className="p-8 theme-page-header">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between mb-6"
        >
          <div>
            <h2 className="text-4xl font-bold mb-2 tracking-tight">Albums</h2>
            <p className="text-sm theme-text-tertiary max-w-2xl">
              Browse your collection as complete records, not just loose files. Artwork-first, artist-led, and built for longer listening sessions.
            </p>
            <div className="mt-4 inline-flex rounded-full theme-pill px-3 py-1 text-xs theme-text-secondary">
              {filteredAlbums.length} {filteredAlbums.length === 1 ? 'album' : 'albums'}
            </div>
          </div>
        </motion.div>
        
        {/* Search */}
        <motion.div
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="relative"
        >
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
            <Search className="theme-text-tertiary" size={19} />
          </div>
          <input
            type="text"
            placeholder="Search albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3.5 theme-input backdrop-blur-sm rounded-xl focus:outline-none transition-all text-sm"
            style={{
              borderColor: searchQuery ? themeColors.accentRgba(0.3) : undefined
            }}
          />
        </motion.div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        {filteredAlbums.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="max-w-md text-center">
              <div className="w-24 h-24 mx-auto mb-5 rounded-full theme-panel flex items-center justify-center">
                <Disc3 size={36} className="theme-text-tertiary" />
              </div>
              <h3 className="text-2xl font-semibold theme-text-primary mb-3">
                {albums.length === 0 ? 'No albums yet' : 'No matching albums'}
              </h3>
              <p className="theme-text-tertiary">
                {albums.length === 0 ? 'No albums in library. Scan your music folders in Settings.' : 'No albums found.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredAlbums.map((album, index) => (
              <AlbumCard
                key={album.id}
                album={album}
                index={index}
                onClick={() => setSelectedAlbum(album)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface AlbumCardProps {
  album: AlbumMetadata;
  index: number;
  onClick: () => void;
}

function AlbumCard({ album, index, onClick }: AlbumCardProps) {
  const [artwork, setArtwork] = useState<string | null>(null);
  const themeColors = useThemeColors();

  useEffect(() => {
    if (album.artwork_hash) {
      loadArtwork(album.artwork_hash);
    }
  }, [album.artwork_hash]);

  async function loadArtwork(hash: string) {
    try {
      const data = await getArtwork(hash);
      setArtwork(data);
    } catch (error) {
      console.error('Failed to load artwork:', error);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      whileHover={{ scale: 1.05, y: -4 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className="group theme-panel rounded-xl overflow-hidden transition-all duration-200 cursor-pointer theme-hover-surface"
    >
      <div className="aspect-square relative overflow-hidden" style={{ backgroundColor: 'var(--panel-elevated)' }}>
        {artwork ? (
          <img
            src={`data:image/jpeg;base64,${artwork}`}
            alt={album.album}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Disc3 size={48} className="theme-text-tertiary" />
          </div>
        )}
        <div className="absolute inset-0 theme-art-overlay opacity-80 group-hover:opacity-100 transition-opacity" />
        <div className="absolute left-4 top-4 rounded-full theme-panel-overlay px-3 py-1 text-[11px] uppercase tracking-[0.18em] theme-text-secondary backdrop-blur-sm">
          Album
        </div>
        <motion.div
          initial={{ scale: 0 }}
          whileHover={{ scale: 1 }}
          className="absolute bottom-4 right-4 w-12 h-12 rounded-full flex items-center justify-center shadow-lg"
          style={{
            backgroundColor: themeColors.accent,
            boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.4)}`
          }}
        >
          <Play size={20} fill="white" />
        </motion.div>
      </div>
      <div className="p-4">
        <div className="font-semibold text-base theme-text-primary mb-1 truncate">{album.album}</div>
        <div className="text-sm theme-text-secondary truncate">{album.album_artist}</div>
      </div>
    </motion.div>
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

function formatAlbumDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function AlbumStatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl theme-panel px-4 py-3">
      <div className="text-xs uppercase tracking-[0.16em] theme-text-tertiary">{label}</div>
      <div className="mt-2 text-lg font-semibold theme-text-primary">{value}</div>
    </div>
  );
}

function AlbumHeroArtwork({ album }: { album: AlbumMetadata }) {
  const [artwork, setArtwork] = useState<string | null>(null);

  useEffect(() => {
    if (album.artwork_hash) {
      void loadArtwork(album.artwork_hash);
    } else {
      setArtwork(null);
    }
  }, [album.artwork_hash]);

  async function loadArtwork(hash: string) {
    try {
      const data = await getArtwork(hash);
      setArtwork(data);
    } catch (error) {
      console.error('Failed to load artwork:', error);
    }
  }

  return (
    <div className="w-40 h-40 shrink-0 overflow-hidden rounded-3xl theme-panel shadow-2xl">
      {artwork ? (
        <img
          src={`data:image/jpeg;base64,${artwork}`}
          alt={album.album}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="h-full w-full flex items-center justify-center">
          <Disc3 size={52} className="theme-text-tertiary" />
        </div>
      )}
    </div>
  );
}
