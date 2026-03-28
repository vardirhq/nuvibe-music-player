import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { getTrackFilePath, TrackMetadata, TrackMetadataUpdate, updateTrackMetadata } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Trash2, FolderOpen, Edit, Music2, ListPlus } from 'lucide-react';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { electronAPI } from '../api/electronAPI';
import EditMetadataModal from './EditMetadataModal';
import { useThemeColors } from '../hooks/useThemeColors';
import AddToPlaylistModal from './AddToPlaylistModal';

export default function QueueView() {
  const { queue, queueIndex, setCurrentTrack, setQueueIndex, setQueue, currentTrack, playbackState, setPlaybackSource } = usePlayerStore();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: TrackMetadata; index: number } | null>(null);
  const [editModalTrack, setEditModalTrack] = useState<TrackMetadata | null>(null);
  const [playlistTrackIds, setPlaylistTrackIds] = useState<string[] | null>(null);
  const themeColors = useThemeColors();

  const handlePlayTrack = async (trackId: string, index: number) => {
    try {
      const track = queue[index];
      if (!track) return;
      
      const filePath = await getTrackFilePath(trackId);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      
      // Set playback source to queue
      setPlaybackSource('queue', queue, index);
      
      await audioPlayer.playTrack(track, filePath);
      setQueueIndex(index);
      setCurrentTrack(track);
      usePlayerStore.getState().setPlaybackState('playing');
    } catch (error) {
      console.error('Failed to play track:', error);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, track: TrackMetadata, index: number) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, track, index });
  };

  const handleRemoveFromQueue = (index: number) => {
    const newQueue = queue.filter((_, i) => i !== index);
    setQueue(newQueue);
    if (queueIndex >= newQueue.length) {
      setQueueIndex(Math.max(0, newQueue.length - 1));
    }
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
    // Update the track in the queue
    const updatedQueue = queue.map(t => 
      t.id === trackId 
        ? { ...t, ...metadata }
        : t
    );
    setQueue(updatedQueue);
  };

  const contextMenuItems = (track: TrackMetadata, index: number): ContextMenuItem[] => [
    {
      label: 'Play',
      icon: <Play size={16} />,
      onClick: () => handlePlayTrack(track.id, index),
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
      label: 'Remove from Queue',
      icon: <Trash2 size={16} />,
      onClick: () => handleRemoveFromQueue(index),
    },
    {
      label: 'Show in Folder',
      icon: <FolderOpen size={16} />,
      onClick: () => handleShowInFolder(track),
    },
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="p-8 theme-page-header">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <h2 className="text-4xl font-bold mb-2 tracking-tight">Queue</h2>
          <p className="text-sm theme-text-tertiary">{queue.length} {queue.length === 1 ? 'track' : 'tracks'}</p>
        </motion.div>
      </div>
      
      <div className="flex-1 overflow-auto">
        {queue.length === 0 ? (
          <div className="flex items-center justify-center h-full p-8">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full theme-panel flex items-center justify-center">
                <Play size={32} className="theme-text-tertiary" />
              </div>
              <p className="theme-text-tertiary">
                Queue is empty. Add tracks from the library to start playing.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-8 space-y-2">
            <AnimatePresence mode="popLayout">
              {queue.map((track, index) => {
                const isPlaying = index === queueIndex && currentTrack?.id === track.id && playbackState === 'playing';
                const isPaused = index === queueIndex && currentTrack?.id === track.id && playbackState === 'paused';
                const isCurrent = index === queueIndex;
                
                return (
                  <motion.div
                    key={track.id}
                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -100, scale: 0.9 }}
                    transition={{ delay: index * 0.03, duration: 0.3 }}
                    whileHover={{ x: 4, scale: 1.02 }}
                    className={`group rounded-lg p-4 transition-all duration-200 cursor-pointer border ${
                      isPlaying || isPaused || isCurrent
                        ? ''
                        : 'theme-divider theme-hover-surface'
                    }`}
                    style={(isPlaying || isPaused) ? {
                      backgroundColor: themeColors.accentRgba(0.15),
                      borderColor: themeColors.accentRgba(0.4)
                    } : isCurrent ? {
                      backgroundColor: themeColors.accentRgba(0.1),
                      borderColor: themeColors.accentRgba(0.3)
                    } : {}}
                    onDoubleClick={() => handlePlayTrack(track.id, index)}
                    onContextMenu={(e) => handleContextMenu(e, track, index)}
                  >
                  <div className="flex items-center gap-4">
                    <div 
                      className={`w-10 h-10 rounded-lg flex items-center justify-center font-semibold text-sm ${
                        isPlaying || isPaused || isCurrent
                          ? 'text-white'
                          : 'theme-panel theme-text-secondary'
                      }`}
                      style={(isPlaying || isPaused || isCurrent) ? {
                        backgroundColor: themeColors.accent
                      } : {}}
                    >
                      {isPlaying || isPaused ? (
                        <Music2 size={18} className={isPlaying ? 'animate-pulse' : ''} />
                      ) : (
                        index + 1
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div 
                        className="font-medium text-[15px] truncate mb-0.5 flex items-center gap-2"
                        style={isPlaying || isPaused ? { color: themeColors.accent } : {}}
                      >
                        {track.title}
                        {(isPlaying || isPaused) && (
                          <Music2 
                            size={14} 
                            className={isPlaying ? 'animate-pulse' : ''}
                            style={{ color: themeColors.accent }}
                          />
                        )}
                      </div>
                      <div 
                        className="text-sm truncate theme-text-secondary"
                        style={isPlaying || isPaused ? { color: themeColors.accentRgba(0.8) } : {}}
                      >
                        {track.artist} • {track.album}
                      </div>
                    </div>
                    <div className="text-sm theme-text-tertiary font-mono">
                      {formatDuration(track.duration_ms)}
                    </div>
                    <button
                      onClick={() => handlePlayTrack(track.id, index)}
                      className="opacity-0 group-hover:opacity-100 p-2 rounded-lg theme-hover-surface active:scale-95 transition-all"
                    >
                      <Play size={16} fill="currentColor" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenuItems(contextMenu.track, contextMenu.index)}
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

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
