import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getAlbums, getTracksByAlbum, getTrackFilePath, getArtwork, updateTrackMetadata } from '../api/tauriCommands';
import { TrackMetadata } from '../api/tauriCommands';
import { usePlayerStore } from '../store/playerStore';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Search, Music2, ChevronLeft, Edit, FolderOpen, Disc3 } from 'lucide-react';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { electronAPI } from '../api/electronAPI';
import EditMetadataModal from './EditMetadataModal';
import { useThemeColors } from '../hooks/useThemeColors';

interface AlbumMetadata {
  id: string;
  album: string;
  artist: string;
  artwork_hash: string | null;
}

export default function AlbumsView() {
  const [albums, setAlbums] = useState<AlbumMetadata[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumMetadata | null>(null);
  const [albumTracks, setAlbumTracks] = useState<TrackMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: TrackMetadata } | null>(null);
  const [editModalTrack, setEditModalTrack] = useState<TrackMetadata | null>(null);
  const { currentTrack, playbackState, setCurrentTrack, setPlaybackSource, addToQueue } = usePlayerStore();
  const themeColors = useThemeColors();

  useEffect(() => {
    loadAlbums();
  }, []);

  useEffect(() => {
    if (selectedAlbum) {
      loadAlbumTracks(selectedAlbum.id);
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

  const filteredAlbums = useMemo(() => {
    return albums.filter((album) => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        album.album.toLowerCase().includes(query) ||
        album.artist.toLowerCase().includes(query)
      );
    });
  }, [albums, searchQuery]);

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

  const handleSaveMetadata = async (trackId: string, metadata: { title: string; artist: string; album: string; track_number: number | null }) => {
    await updateTrackMetadata(trackId, metadata);
    // Reload album tracks to reflect changes
    if (selectedAlbum) {
      await loadAlbumTracks(selectedAlbum.id);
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
        <div className="p-8 border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0f] to-transparent">
          <div className="flex items-center gap-4 mb-8">
            <motion.button
              onClick={() => setSelectedAlbum(null)}
              whileHover={{ scale: 1.1, x: -2 }}
              whileTap={{ scale: 0.95 }}
              className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/[0.04] transition-colors"
            >
              <ChevronLeft size={20} />
            </motion.button>
            <div className="flex-1">
              <h1 className="text-3xl font-semibold mb-1 tracking-tight">{selectedAlbum.album}</h1>
              <p className="text-sm text-gray-500">{selectedAlbum.artist}</p>
            </div>
            {albumTracks.length > 0 && (
              <motion.button
                onClick={handlePlayAlbum}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-5 py-2.5 bg-[#6366f1] text-white rounded-lg hover:bg-[#5856eb] transition-all text-sm font-medium flex items-center gap-2 shadow-lg shadow-[#6366f1]/20"
              >
                <Play size={16} fill="currentColor" />
                Play Album
              </motion.button>
            )}
          </div>
        </div>

        {/* Track List */}
        <div className="flex-1 overflow-auto">
          {albumTracks.length === 0 ? (
            <div className="flex items-center justify-center h-full p-8">
              <div className="text-center">
                <p className="text-gray-500">No tracks found in this album.</p>
              </div>
            </div>
          ) : (
            <div className="p-8">
              <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr className="border-b border-white/[0.06] text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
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
                            ? 'bg-[#6366f1]/10 border border-[#6366f1]/20 hover:bg-[#6366f1]/15'
                            : 'border border-transparent hover:bg-white/[0.03] hover:border-white/[0.06]'
                        }`}
                        onDoubleClick={() => handlePlayTrack(track)}
                        onContextMenu={(e) => handleContextMenu(e, track)}
                      >
                        <td className="py-4 pl-4 text-gray-500 text-sm font-mono select-none first:rounded-l-lg">
                          {track.track_number || index + 1}
                        </td>
                        <td className="py-4 px-4 font-medium text-[15px] select-none">
                          <div className="flex items-center gap-3">
                            {(isPlaying || isPaused) && (
                              <Music2 
                                size={16} 
                                className={`text-[#6366f1] ${isPlaying ? 'animate-pulse' : ''}`} 
                              />
                            )}
                            <span className={isPlaying || isPaused ? 'text-[#6366f1]' : ''}>{track.title}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-gray-500 text-right text-sm font-mono select-none">{formatDuration(track.duration_ms)}</td>
                        <td className="py-4 pr-4 last:rounded-r-lg">
                          <button
                            onClick={() => handlePlayTrack(track)}
                            className="opacity-0 group-hover:opacity-100 p-2 rounded-lg hover:bg-white/[0.08] active:scale-95 transition-all"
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
      </div>
    );
  }

  // Show album grid
  return (
    <div className="h-full flex flex-col">
      <div className="p-8 border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0f] to-transparent">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between mb-6"
        >
          <div>
            <h2 className="text-4xl font-bold mb-2 tracking-tight">Albums</h2>
            <p className="text-sm text-gray-500">{filteredAlbums.length} {filteredAlbums.length === 1 ? 'album' : 'albums'}</p>
          </div>
        </motion.div>
        
        {/* Search */}
        <motion.div
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="relative"
        >
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500" size={19} />
          <input
            type="text"
            placeholder="Search albums..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3.5 bg-white/[0.05] backdrop-blur-sm border border-white/[0.1] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:bg-white/[0.08] transition-all text-sm"
            style={{
              borderColor: searchQuery ? themeColors.accentRgba(0.3) : undefined
            }}
          />
        </motion.div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        {filteredAlbums.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                <Disc3 size={32} className="text-gray-500" />
              </div>
              <p className="text-gray-500">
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
      className="group bg-white/[0.02] rounded-xl overflow-hidden hover:bg-white/[0.04] transition-all duration-200 cursor-pointer border border-white/[0.06] hover:border-white/[0.1]"
    >
      <div className="aspect-square relative overflow-hidden bg-white/[0.03]">
        {artwork ? (
          <img
            src={`data:image/jpeg;base64,${artwork}`}
            alt={album.album}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Disc3 size={48} className="text-gray-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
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
        <div className="font-semibold text-base text-white mb-1 truncate">{album.album}</div>
        <div className="text-sm text-gray-400 truncate">{album.artist}</div>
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

