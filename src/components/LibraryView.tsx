import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { BulkTrackMetadataUpdate, bulkUpdateTrackMetadata, getTrackFilePath, getTracks, TrackMetadata, TrackMetadataUpdate, updateTrackMetadata } from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { Play, Search, Plus, FolderOpen, Edit, Music2, Edit3, ListPlus, Waves, Library, CheckSquare, SquareStack, ArrowUpDown } from 'lucide-react';
import ContextMenu, { ContextMenuItem } from './ContextMenu';
import { electronAPI } from '../api/electronAPI';
import EditMetadataModal from './EditMetadataModal';
import BulkEditModal from './BulkEditModal';
import { useThemeColors } from '../hooks/useThemeColors';
import AddToPlaylistModal from './AddToPlaylistModal';
import { useAppSettingsStore } from '../store/appSettingsStore';
import CustomSelect from './CustomSelect';

type LibrarySort = 'title' | 'artist' | 'album' | 'duration';
type LibraryGroup = 'none' | 'album' | 'artist';
type LibraryRow =
  | {
      type: 'section';
      key: string;
      label: string;
      subtitle?: string;
      trackCount: number;
    }
  | {
      type: 'track';
      key: string;
      track: TrackMetadata;
      index: number;
    };

export default function LibraryView() {
  const { tracks, searchQuery, setSearchQuery, setTracks } = useLibraryStore();
  const setQueue = usePlayerStore((state) => state.setQueue);
  const setCurrentTrack = usePlayerStore((state) => state.setCurrentTrack);
  const setQueueIndex = usePlayerStore((state) => state.setQueueIndex);
  const addToQueue = usePlayerStore((state) => state.addToQueue);
  const setPlaybackSource = usePlayerStore((state) => state.setPlaybackSource);
  const currentTrackId = usePlayerStore((state) => state.currentTrack?.id ?? null);
  const playbackState = usePlayerStore((state) => state.playbackState);
  const themeColors = useThemeColors();
  const settings = useAppSettingsStore((state) => state.settings);
  const patchSettings = useAppSettingsStore((state) => state.patchSettings);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: TrackMetadata } | null>(null);
  const [editModalTrack, setEditModalTrack] = useState<TrackMetadata | null>(null);
  const [selectedTracks, setSelectedTracks] = useState<Set<string>>(new Set());
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);
  const [playlistTrackIds, setPlaylistTrackIds] = useState<string[] | null>(null);
  const [sortBy, setSortBy] = useState<LibrarySort>('artist');
  const [groupBy, setGroupBy] = useState<LibraryGroup>('album');
  const lastSelectedIndexRef = useRef<number | null>(null);
  const scrollParentRef = useRef<HTMLDivElement | null>(null);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    if (!settings) {
      return;
    }

    setSortBy(settings.library.default_sort_by);
    setGroupBy(settings.library.default_group_by);
  }, [settings?.library.default_sort_by, settings?.library.default_group_by]);

  useEffect(() => {
    if (!settings?.library.remember_library_view) {
      return;
    }

    void patchSettings({
      library: {
        default_sort_by: sortBy,
        default_group_by: groupBy,
      },
    });
  }, [sortBy, groupBy, settings?.library.remember_library_view, patchSettings]);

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
      if (!deferredSearchQuery) return true;
      const query = deferredSearchQuery.toLowerCase();
      return (
        track.title.toLowerCase().includes(query) ||
        track.artist.toLowerCase().includes(query) ||
        track.album.toLowerCase().includes(query)
      );
    });
  }, [tracks, deferredSearchQuery]);

  const orderedTracks = useMemo(() => {
    const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
    const sorted = [...filteredTracks];

    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'title':
          return collator.compare(a.title, b.title) || collator.compare(a.artist, b.artist);
        case 'album':
          return (
            collator.compare(getAlbumGroupKey(a), getAlbumGroupKey(b)) ||
            collator.compare(a.album, b.album) ||
            collator.compare(a.track_number?.toString() || '', b.track_number?.toString() || '') ||
            collator.compare(a.title, b.title)
          );
        case 'duration':
          return a.duration_ms - b.duration_ms || collator.compare(a.title, b.title);
        case 'artist':
        default:
          return (
            collator.compare(a.album_artist, b.album_artist) ||
            collator.compare(a.artist, b.artist) ||
            collator.compare(a.album, b.album) ||
            collator.compare(a.track_number?.toString() || '', b.track_number?.toString() || '') ||
            collator.compare(a.title, b.title)
          );
      }
    });

    return sorted;
  }, [filteredTracks, sortBy]);

  const groupedTracks = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: 'All Tracks', tracks: orderedTracks }];
    }

    const sections = new Map<string, TrackMetadata[]>();
    for (const track of orderedTracks) {
      const key = groupBy === 'album'
        ? getAlbumGroupKey(track)
        : track.artist;
      const existing = sections.get(key) ?? [];
      existing.push(track);
      sections.set(key, existing);
    }

    return Array.from(sections.entries()).map(([key, sectionTracks]) => ({
      key,
      label: groupBy === 'album' ? sectionTracks[0].album : sectionTracks[0].artist,
      subtitle:
        groupBy === 'album'
          ? formatAlbumGroupSubtitle(sectionTracks)
          : `${sectionTracks.length} ${sectionTracks.length === 1 ? 'track' : 'tracks'}`,
      tracks: sectionTracks,
    }));
  }, [groupBy, orderedTracks]);

  const trackIndexMap = useMemo(
    () => new Map(orderedTracks.map((track, index) => [track.id, index])),
    [orderedTracks]
  );

  const visibleSelectedTracks = useMemo(
    () => orderedTracks.filter((track) => selectedTracks.has(track.id)),
    [orderedTracks, selectedTracks]
  );

  const rows = useMemo<LibraryRow[]>(() => {
    if (groupBy === 'none') {
      return orderedTracks.map((track, index) => ({
        type: 'track',
        key: track.id,
        track,
        index,
      }));
    }

    const nextRows: LibraryRow[] = [];
    groupedTracks.forEach((section) => {
      nextRows.push({
        type: 'section',
        key: `section:${section.key}`,
        label: section.label,
        subtitle: typeof (section as { subtitle?: string }).subtitle === 'string'
          ? (section as { subtitle?: string }).subtitle
          : undefined,
        trackCount: section.tracks.length,
      });

      section.tracks.forEach((track) => {
        nextRows.push({
          type: 'track',
          key: track.id,
          track,
          index: trackIndexMap.get(track.id) ?? 0,
        });
      });
    });

    return nextRows;
  }, [groupBy, groupedTracks, orderedTracks, trackIndexMap]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: (index) => rows[index]?.type === 'section' ? 72 : 68,
    overscan: settings?.advanced.performance_mode === 'efficiency' ? 6 : settings?.advanced.performance_mode === 'quality' ? 16 : 12,
  });

  const handlePlayTrack = async (track: TrackMetadata) => {
    try {
      const filePath = await getTrackFilePath(track.id);
      if (!filePath) {
        throw new Error('File path not found for track');
      }
      
      // Find the index of this track in the filtered tracks
      const trackIndex = trackIndexMap.get(track.id) ?? 0;
      
      // Set playback source to library
      setPlaybackSource('library', orderedTracks, trackIndex >= 0 ? trackIndex : 0);
      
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
    setQueue(orderedTracks);
    if (orderedTracks.length > 0) {
      // Set playback source to library
      setPlaybackSource('library', orderedTracks, 0);
      setCurrentTrack(orderedTracks[0]);
      setQueueIndex(0);
      handlePlayTrack(orderedTracks[0]);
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

  const handleAddTracksToPlaylist = (trackIds: string[]) => {
    setPlaylistTrackIds(trackIds);
    setContextMenu(null);
  };

  const handleSaveMetadata = async (trackId: string, metadata: TrackMetadataUpdate) => {
    await updateTrackMetadata(trackId, metadata);
    await loadTracks();
  };

  const handleBulkSaveMetadata = async (updates: BulkTrackMetadataUpdate) => {
    if (Object.keys(updates).length === 0) {
      return;
    }

    await bulkUpdateTrackMetadata(visibleSelectedTracks.map((track) => track.id), updates);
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
        newSelected.add(orderedTracks[i].id);
      }
    } else {
      // Regular click: replace selection
      newSelected.clear();
      newSelected.add(trackId);
      lastSelectedIndexRef.current = index;
    }
    
    setSelectedTracks(newSelected);
  };

  const handleSelectAllVisible = () => {
    setSelectedTracks(new Set(orderedTracks.map((track) => track.id)));
    lastSelectedIndexRef.current = orderedTracks.length > 0 ? orderedTracks.length - 1 : null;
  };

  const handleClearSelection = () => {
    setSelectedTracks(new Set());
    lastSelectedIndexRef.current = null;
  };

  useEffect(() => {
    const visibleTrackIds = new Set(orderedTracks.map((track) => track.id));
    setSelectedTracks((previous) => {
      const next = new Set(Array.from(previous).filter((id) => visibleTrackIds.has(id)));
      return next.size === previous.size ? previous : next;
    });
  }, [orderedTracks]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && orderedTracks.length > 0) {
        event.preventDefault();
        handleSelectAllVisible();
      }

      if (event.key === 'Escape' && selectedTracks.size > 0) {
        handleClearSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [orderedTracks, selectedTracks]);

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
      label: 'Add to Playlist',
      icon: <ListPlus size={16} />,
      onClick: () => handleAddTracksToPlaylist([track.id]),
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
      <div className="p-8 theme-page-header">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between mb-6"
        >
          <div>
            <h1 className="text-4xl font-bold mb-2 tracking-tight">Your Library</h1>
            <p className="text-sm theme-text-tertiary max-w-2xl">
              Dense, searchable access to your local collection with queue actions, bulk edits, and playlist curation built in.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
              <div className="inline-flex rounded-full theme-pill px-3 py-1 theme-text-secondary">
                {filteredTracks.length} {filteredTracks.length === 1 ? 'track' : 'tracks'}
              </div>
              {selectedTracks.size > 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex rounded-full px-3 py-1"
                  style={{ backgroundColor: themeColors.accentRgba(0.14), color: themeColors.accent }}
                >
                  {selectedTracks.size} selected
                </motion.div>
              )}
              <div className="inline-flex rounded-full theme-pill px-3 py-1 theme-text-secondary">
                Sorted by {sortBy}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {orderedTracks.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={selectedTracks.size === orderedTracks.length ? handleClearSelection : handleSelectAllVisible}
                className="px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 theme-panel theme-text-primary transition-all theme-hover-surface"
              >
                <CheckSquare size={16} />
                {selectedTracks.size === orderedTracks.length ? 'Clear Visible' : 'Select Visible'}
              </motion.button>
            )}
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
            {selectedTracks.size > 0 && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleAddTracksToPlaylist(Array.from(selectedTracks))}
                className="px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 theme-panel theme-text-primary transition-all theme-hover-surface"
              >
                <ListPlus size={16} />
                Add to Playlist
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
        
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <motion.div
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="relative self-start"
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
              <Search className="-translate-y-px theme-text-tertiary" size={18} />
            </div>
            <input
              type="text"
              placeholder="Search your library..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 leading-none theme-input backdrop-blur-sm rounded-xl focus:outline-none transition-all text-sm"
              style={{
                borderColor: searchQuery ? themeColors.accentRgba(0.3) : undefined
              }}
            />
          </motion.div>

          <motion.div
            initial={{ y: -10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.14 }}
            className="grid grid-cols-2 gap-3"
          >
            <label className="rounded-xl theme-panel px-4 py-3 text-sm theme-text-secondary">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
                <SquareStack size={13} />
                Group
              </div>
              <CustomSelect
                value={groupBy}
                onChange={(value) => setGroupBy(value as LibraryGroup)}
                options={[
                  { value: 'album', label: 'Album' },
                  { value: 'artist', label: 'Artist' },
                  { value: 'none', label: 'Flat List' },
                ]}
                minimal
                buttonClassName="theme-text-primary"
                menuClassName="min-w-[180px]"
              />
            </label>
            <label className="rounded-xl theme-panel px-4 py-3 text-sm theme-text-secondary">
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] theme-text-tertiary">
                <ArrowUpDown size={13} />
                Sort
              </div>
              <CustomSelect
                value={sortBy}
                onChange={(value) => setSortBy(value as LibrarySort)}
                options={[
                  { value: 'artist', label: 'Artist' },
                  { value: 'album', label: 'Album' },
                  { value: 'title', label: 'Title' },
                  { value: 'duration', label: 'Duration' },
                ]}
                minimal
                buttonClassName="theme-text-primary"
                menuClassName="min-w-[180px]"
              />
            </label>
          </motion.div>
        </div>
      </div>

      {/* Track List */}
      <div ref={scrollParentRef} className="flex-1 overflow-auto">
        {filteredTracks.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="max-w-lg text-center">
              <div className="w-24 h-24 mx-auto mb-5 rounded-full theme-panel flex items-center justify-center">
                {tracks.length === 0 ? <Library size={36} className="theme-text-tertiary" /> : <Waves size={36} className="theme-text-tertiary" />}
              </div>
              <h3 className="text-2xl font-semibold theme-text-primary mb-3">
                {tracks.length === 0 ? 'Your collection is waiting' : 'No tracks match this search'}
              </h3>
              <p className="theme-text-tertiary">
                {tracks.length === 0
                  ? 'Scan your music folders in Settings to turn this into a working catalog of albums, playlists, and queue-ready tracks.'
                  : 'Try a different title, artist, or album search to pull another part of your library into view.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-8">
            <div className="sticky top-0 z-10 mb-4 grid grid-cols-[minmax(0,2.2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)_100px_44px] gap-4 rounded-2xl theme-panel-overlay px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider theme-text-tertiary backdrop-blur-xl">
              <div>Title</div>
              <div>Artist</div>
              <div>Album</div>
              <div className="text-right">Duration</div>
              <div />
            </div>

            <div
              className="relative"
              style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index];
                if (!row) {
                  return null;
                }

                return (
                  <div
                    key={row.key}
                    ref={rowVirtualizer.measureElement}
                    data-index={virtualRow.index}
                    className="absolute left-0 top-0 w-full"
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    {row.type === 'section' ? (
                      <LibrarySectionHeader
                        label={row.label}
                        subtitle={row.subtitle}
                        trackCount={row.trackCount}
                      />
                    ) : (
                      <LibraryTrackRow
                        track={row.track}
                        index={row.index}
                        isPlaying={currentTrackId === row.track.id && playbackState === 'playing'}
                        isPaused={currentTrackId === row.track.id && playbackState === 'paused'}
                        isSelected={selectedTracks.has(row.track.id)}
                        accent={themeColors.accent}
                        accentMuted={themeColors.accentRgba(0.8)}
                        selectedBackground={themeColors.accentRgba(0.2)}
                        selectedBorder={themeColors.accentRgba(0.3)}
                        activeBackground={themeColors.accentRgba(0.1)}
                        activeBorder={themeColors.accentRgba(0.2)}
                        onSelect={handleTrackSelect}
                        onPlay={handlePlayTrack}
                        onContextMenu={handleContextMenu}
                      />
                    )}
                  </div>
                );
              })}
            </div>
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
        tracks={visibleSelectedTracks}
        onSave={handleBulkSaveMetadata}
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

function getAlbumGroupKey(track: TrackMetadata): string {
  return `${track.album.toLowerCase()}\0${getAlbumClusterDiscriminator(track)}`;
}

function formatAlbumGroupSubtitle(tracks: TrackMetadata[]): string {
  const representativeTrack = getRepresentativeAlbumTrack(tracks);
  const primaryArtist = representativeTrack.album_artist || representativeTrack.artist;
  const trackArtists = Array.from(new Set(tracks.map((track) => track.artist))).filter(Boolean);

  if (!primaryArtist) {
    return 'Unknown artist';
  }

  const guestCount = trackArtists.filter((artist) => artist !== primaryArtist).length;
  return guestCount > 0
    ? `${primaryArtist} with ${guestCount} ${guestCount === 1 ? 'featured artist' : 'featured artists'}`
    : primaryArtist;
}

function getAlbumClusterDiscriminator(track: TrackMetadata): string {
  return (track.artwork_hash?.trim() || getParentFolder(track.file_path)).toLowerCase();
}

function getParentFolder(filePath: string): string {
  const normalizedPath = filePath.replace(/\\/g, '/');
  const lastSlash = normalizedPath.lastIndexOf('/');
  return lastSlash > 0 ? normalizedPath.slice(0, lastSlash) : normalizedPath;
}

function getRepresentativeAlbumTrack(tracks: TrackMetadata[]): TrackMetadata {
  return [...tracks].sort((a, b) => {
    const aTrack = a.track_number ?? Number.MAX_SAFE_INTEGER;
    const bTrack = b.track_number ?? Number.MAX_SAFE_INTEGER;
    return (
      aTrack - bTrack ||
      a.title.localeCompare(b.title) ||
      a.artist.localeCompare(b.artist)
    );
  })[0];
}

const LibrarySectionHeader = memo(function LibrarySectionHeader({
  label,
  subtitle,
  trackCount,
}: {
  label: string;
  subtitle?: string;
  trackCount: number;
}) {
  return (
    <div className="mb-3 mt-5 flex items-center justify-between">
      <div>
        <h3 className="text-lg font-semibold theme-text-primary">{label}</h3>
        {subtitle ? <p className="text-sm theme-text-tertiary">{subtitle}</p> : null}
      </div>
      <div className="rounded-full theme-pill px-3 py-1 text-xs theme-text-secondary">
        {trackCount} {trackCount === 1 ? 'track' : 'tracks'}
      </div>
    </div>
  );
});

const LibraryTrackRow = memo(function LibraryTrackRow({
  track,
  index,
  isPlaying,
  isPaused,
  isSelected,
  accent,
  accentMuted,
  selectedBackground,
  selectedBorder,
  activeBackground,
  activeBorder,
  onSelect,
  onPlay,
  onContextMenu,
}: {
  track: TrackMetadata;
  index: number;
  isPlaying: boolean;
  isPaused: boolean;
  isSelected: boolean;
  accent: string;
  accentMuted: string;
  selectedBackground: string;
  selectedBorder: string;
  activeBackground: string;
  activeBorder: string;
  onSelect: (trackId: string, index: number, e: React.MouseEvent) => void;
  onPlay: (track: TrackMetadata) => void;
  onContextMenu: (e: React.MouseEvent, track: TrackMetadata) => void;
}) {
  const isActive = isPlaying || isPaused;

  return (
    <div
      className={`group my-1 grid items-center cursor-pointer grid-cols-[minmax(0,2.2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)_100px_44px] gap-4 rounded-2xl border px-4 py-3 transition-colors ${
        isSelected || isActive
          ? 'theme-hover-surface'
          : 'border-transparent theme-hover-surface'
      }`}
      style={isSelected ? {
        backgroundColor: selectedBackground,
        borderColor: selectedBorder,
      } : isActive ? {
        backgroundColor: activeBackground,
        borderColor: activeBorder,
      } : undefined}
      onClick={(e) => onSelect(track.id, index, e)}
      onDoubleClick={() => onPlay(track)}
      onContextMenu={(e) => onContextMenu(e, track)}
    >
      <div className="min-w-0 font-medium text-[15px]">
        <div className="flex items-center gap-3">
          {isActive ? (
            <Music2
              size={16}
              className={isPlaying ? 'animate-pulse' : ''}
              style={{ color: accent }}
            />
          ) : null}
          <span className="truncate" style={isActive ? { color: accent } : undefined}>
            {track.title}
          </span>
        </div>
      </div>
      <div
        className="truncate text-[15px] theme-text-secondary"
        style={isActive ? { color: accentMuted } : undefined}
      >
        {track.artist}
      </div>
      <div
        className="truncate text-[15px] theme-text-secondary"
        style={isActive ? { color: accentMuted } : undefined}
      >
        {track.album}
      </div>
      <div className="text-right text-sm font-mono theme-text-tertiary">{formatDuration(track.duration_ms)}</div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onPlay(track);
        }}
        className="self-center opacity-0 group-hover:opacity-100 p-2 rounded-lg theme-hover-surface active:scale-95 transition-all"
      >
        <Play size={16} fill="currentColor" />
      </button>
    </div>
  );
});
