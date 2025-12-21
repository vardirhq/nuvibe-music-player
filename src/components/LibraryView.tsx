import { useEffect, useMemo, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { getTracks, getTrackFilePath, updateTrackMetadata, bulkUpdateTrackMetadata } from '../api/tauriCommands';
import { TrackMetadata } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Search, Plus, FolderOpen, Edit, Music2, Edit3 } from 'lucide-react';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { electronAPI } from '../api/electronAPI';
import EditMetadataModal from './EditMetadataModal';
import BulkEditModal from './BulkEditModal';
import { useThemeColors } from '../hooks/useThemeColors';

export default function LibraryView() {
  const { tracks, searchQuery, setSearchQuery, setTracks } = useLibraryStore();
  const { setQueue, setCurrentTrack, setQueueIndex, addToQueue, currentTrack, playbackState, setPlaybackSource } = usePlayerStore();
  const themeColors = useThemeColors();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: TrackMetadata } | null>(null);
  const [editModalTrack, setEditModalTrack] = useState<TrackMetadata | null>(null);
  const [selectedTracks, setSelectedTracks] = useState<Set<string>>(new Set());
  const [lastSelectedIndex, setLastSelectedIndex] = useState<number | null>(null);
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);
  const lastSelectedIndexRef = useRef<number | null>(null);

  useEffect(() => {
    loadTracks();
  }, []);

  async function loadTracks() {
    try {
      const loadedTracks = await getTracks();
      setTracks(loadedTracks as TrackMetadata[]);
    } catch (error) {
      console.error('Failed to load tracks:', error);
    }
  }

  const filteredTracks = useMemo(() => {
    return tracks.filter((track) => {
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      return (
        track.title.toLowerCase().includes(query) ||
        track.artist.toLowerCase().includes(query) ||
        track.album.toLowerCase().includes(query)
      );
    });
  }, [tracks, searchQuery]);

  const handlePlayTrack = async (track: TrackMetadata) => {
    try {
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      
      // Find the index of this track in the filtered tracks
      const trackIndex = filteredTracks.findIndex(t => t.id === track.id);
      
      // Set playback source to library
      setPlaybackSource('library', filteredTracks, trackIndex >= 0 ? trackIndex : 0);
      
      await audioPlayer.playTrack(track, filePath);
      setCurrentTrack(track);
      // Don't set queueIndex when playing from library - keep it at -1 so queue takes priority when items are added
      usePlayerStore.getState().setPlaybackState('playing');
    } catch (error) {
      console.error('[Frontend] Failed to play track:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Failed to play track: ${errorMessage}`);
    }
  };

  const handlePlayAll = () => {
    setQueue(filteredTracks);
    if (filteredTracks.length > 0) {
      // Set playback source to library
      setPlaybackSource('library', filteredTracks, 0);
      setCurrentTrack(filteredTracks[0]);
      setQueueIndex(0);
      handlePlayTrack(filteredTracks[0]);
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
    await loadTracks();
  };

  const handleBulkSaveMetadata = async (artist: string, album: string) => {
    const updates: { artist?: string; album?: string } = {};
    if (artist) updates.artist = artist;
    if (album) updates.album = album;
    
    if (Object.keys(updates).length === 0) {
      return;
    }

    await bulkUpdateTrackMetadata(Array.from(selectedTracks), updates);
    setSelectedTracks(new Set());
    await loadTracks();
  };

  const handleTrackSelect = (trackId: string, index: number, e: React.MouseEvent) => {
    // Don't select if double-clicking (let it play instead)
    if (e.detail === 2) {
      return;
    }
    
    const newSelected = new Set(selectedTracks);
    
    if (e.ctrlKey || e.metaKey) {
      // Ctrl/Cmd+click: toggle individual selection
      if (newSelected.has(trackId)) {
        newSelected.delete(trackId);
      } else {
        newSelected.add(trackId);
      }
      lastSelectedIndexRef.current = index;
    } else if (e.shiftKey && lastSelectedIndexRef.current !== null) {
      // Shift+click: select range
      const start = Math.min(lastSelectedIndexRef.current, index);
      const end = Math.max(lastSelectedIndexRef.current, index);
      for (let i = start; i <= end; i++) {
        newSelected.add(filteredTracks[i].id);
      }
    } else {
      // Regular click: replace selection
      newSelected.clear();
      newSelected.add(trackId);
      lastSelectedIndexRef.current = index;
    }
    
    setSelectedTracks(newSelected);
    setLastSelectedIndex(index);
  };

  const contextMenuItems = (track: TrackMetadata): ContextMenuItem[] => [
    {
      label: 'Play',
      icon: <Play size={16} />,
      onClick: () => handlePlayTrack(track),
    },
    {
      label: 'Add to Queue',
      icon: <Plus size={16} />,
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

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-8 border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0f] to-transparent">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between mb-6"
        >
          <div>
            <h1 className="text-4xl font-bold mb-2 tracking-tight">Your Library</h1>
            <p className="text-sm text-gray-500">
              {filteredTracks.length} {filteredTracks.length === 1 ? 'track' : 'tracks'}
              {selectedTracks.size > 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="ml-2"
                  style={{ color: themeColors.accent }}
                >
                  • {selectedTracks.size} {selectedTracks.size === 1 ? 'selected' : 'selected'}
                </motion.span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {selectedTracks.size > 0 && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsBulkEditOpen(true)}
                className="px-5 py-2.5 text-white rounded-xl text-sm font-medium flex items-center gap-2 shadow-lg transition-all"
                style={{ 
                  backgroundColor: themeColors.accent,
                  boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.3)}`
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = themeColors.accentLight;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = themeColors.accent;
                }}
              >
                <Edit3 size={16} />
                Bulk Edit ({selectedTracks.size})
              </motion.button>
            )}
            {filteredTracks.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handlePlayAll}
                className="px-5 py-2.5 text-white rounded-xl text-sm font-medium flex items-center gap-2 shadow-lg transition-all"
                style={{ 
                  backgroundColor: themeColors.accent,
                  boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.3)}`
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = themeColors.accentLight;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = themeColors.accent;
                }}
              >
                <Play size={16} fill="currentColor" />
                Play All
              </motion.button>
            )}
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
            placeholder="Search your library..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3.5 bg-white/[0.05] backdrop-blur-sm border border-white/[0.1] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:bg-white/[0.08] transition-all text-sm"
            style={{
              borderColor: searchQuery ? themeColors.accentRgba(0.3) : undefined
            }}
          />
        </motion.div>
      </div>

      {/* Track List */}
      <div className="flex-1 overflow-auto">
        {filteredTracks.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-gray-500">
                {tracks.length === 0 ? 'No tracks in library. Scan your music folders in Settings.' : 'No tracks found.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-8">
            <table className="w-full border-separate border-spacing-0">
              <thead>
                <tr className="border-b border-white/[0.06] text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="pb-4 pl-4 font-semibold">Title</th>
                  <th className="pb-4 px-4 font-semibold">Artist</th>
                  <th className="pb-4 px-4 font-semibold">Album</th>
                  <th className="pb-4 px-4 font-semibold text-right">Duration</th>
                  <th className="pb-4 pr-4 w-12"></th>
                </tr>
              </thead>
              <tbody>
                {filteredTracks.map((track, index) => {
                  const isPlaying = currentTrack?.id === track.id && playbackState === 'playing';
                  const isPaused = currentTrack?.id === track.id && playbackState === 'paused';
                  const isSelected = selectedTracks.has(track.id);
                  
                  return (
                    <motion.tr
                      key={track.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.02, duration: 0.3 }}
                      whileHover={{ x: 4 }}
                      className={`transition-colors group cursor-pointer select-none rounded-lg my-1 border ${
                        isSelected
                          ? 'hover:bg-white/[0.04]'
                          : isPlaying || isPaused
                          ? 'hover:bg-white/[0.04]'
                          : 'border-transparent hover:bg-white/[0.03] hover:border-white/[0.06]'
                      }`}
                      style={isSelected ? {
                        backgroundColor: themeColors.accentRgba(0.2),
                        borderColor: themeColors.accentRgba(0.3)
                      } : (isPlaying || isPaused) ? {
                        backgroundColor: themeColors.accentRgba(0.1),
                        borderColor: themeColors.accentRgba(0.2)
                      } : {}}
                      onClick={(e) => handleTrackSelect(track.id, index, e)}
                      onDoubleClick={() => handlePlayTrack(track)}
                      onContextMenu={(e) => handleContextMenu(e, track)}
                    >
                      <td className="py-4 pl-4 font-medium text-[15px] select-none first:rounded-l-lg">
                        <div className="flex items-center gap-3">
                          {(isPlaying || isPaused) && (
                            <Music2 
                              size={16} 
                              className={isPlaying ? 'animate-pulse' : ''}
                              style={{ color: themeColors.accent }}
                            />
                          )}
                          <span style={isPlaying || isPaused ? { color: themeColors.accent } : {}}>{track.title}</span>
                        </div>
                      </td>
                      <td 
                        className="py-4 px-4 text-[15px] select-none text-gray-400"
                        style={isPlaying || isPaused ? { color: themeColors.accentRgba(0.8) } : {}}
                      >
                        {track.artist}
                      </td>
                      <td 
                        className="py-4 px-4 text-[15px] select-none text-gray-400"
                        style={isPlaying || isPaused ? { color: themeColors.accentRgba(0.8) } : {}}
                      >
                        {track.album}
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

      {/* Bulk Edit Modal */}
      <BulkEditModal
        isOpen={isBulkEditOpen}
        onClose={() => {
          setIsBulkEditOpen(false);
          setSelectedTracks(new Set());
        }}
        tracks={filteredTracks.filter(t => selectedTracks.has(t.id))}
        onSave={handleBulkSaveMetadata}
      />
    </div>
  );
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
