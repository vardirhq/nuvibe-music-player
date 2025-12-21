import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { getPlaylists } from '../api/tauriCommands';
import { Plus, Trash2, Play } from 'lucide-react';
import { useThemeColors } from '../hooks/useThemeColors';

export default function PlaylistsView() {
  const [playlists, setPlaylists] = useState<any[]>([]);
  const themeColors = useThemeColors();

  useEffect(() => {
    loadPlaylists();
  }, []);

  async function loadPlaylists() {
    try {
      const loaded = await getPlaylists();
      setPlaylists(loaded);
    } catch (error) {
      console.error('Failed to load playlists:', error);
    }
  }

  const handleCreatePlaylist = () => {
    // TODO: Implement playlist creation
    alert('Playlist creation coming soon!');
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-8 border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0f] to-transparent">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between"
        >
          <div>
            <h2 className="text-4xl font-bold mb-2 tracking-tight">Playlists</h2>
            <p className="text-sm text-gray-500">{playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}</p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleCreatePlaylist}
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
            <Plus size={16} />
            New Playlist
          </motion.button>
        </motion.div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        {playlists.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                <Plus size={32} className="text-gray-500" />
              </div>
              <p className="text-gray-500">
                No playlists yet. Create one to get started!
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {playlists.map((playlist, index) => (
              <motion.div
                key={playlist.id}
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: index * 0.05, duration: 0.3 }}
                whileHover={{ scale: 1.05, y: -4 }}
                whileTap={{ scale: 0.98 }}
                className="group bg-white/[0.02] rounded-xl p-6 hover:bg-white/[0.04] transition-all duration-200 cursor-pointer border border-white/[0.06] hover:border-white/[0.1]"
              >
                <div className="flex items-start justify-between mb-4">
                  <div 
                    className="w-14 h-14 rounded-lg border flex items-center justify-center"
                    style={{
                      backgroundColor: themeColors.accentRgba(0.1),
                      borderColor: themeColors.accentRgba(0.2)
                    }}
                  >
                    <Play size={20} style={{ color: themeColors.accent }} fill="currentColor" />
                  </div>
                  <button className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all duration-200">
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="font-semibold text-base text-white mb-1">{playlist.name}</div>
                <div className="text-sm text-gray-400">
                  {playlist.trackCount || 0} {playlist.trackCount === 1 ? 'track' : 'tracks'}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

