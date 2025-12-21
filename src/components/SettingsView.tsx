import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLibraryStore } from '../store/libraryStore';
import { useThemeStore } from '../store/themeStore';
import { useThemeColors } from '../hooks/useThemeColors';
import { scanLibrary, getLibraryFolders, setLibraryFolders, addLibraryFolder, removeLibraryFolder } from '../api/tauriCommands';
import { FolderOpen, RefreshCw, CheckCircle, XCircle, AlertCircle, Palette, Moon, Sun } from 'lucide-react';
import { electronAPI } from '../api/electronAPI';
import Modal from './Modal';

export default function SettingsView() {
  const { libraryFolders, setLibraryFolders, isScanning, setIsScanning } = useLibraryStore();
  const { mode, accentColor, customAccentColor, setMode, setAccentColor, setCustomAccentColor, getAccentColorValue } = useThemeStore();
  const themeColors = useThemeColors();
  const [selectedFolders, setSelectedFolders] = useState<string[]>([]);
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  // Load library folders from database on mount
  useEffect(() => {
    loadLibraryFolders();
  }, []);

  async function loadLibraryFolders() {
    try {
      const folders = await getLibraryFolders();
      setSelectedFolders(folders);
      setLibraryFolders(folders);
    } catch (error) {
      console.error('Failed to load library folders:', error);
    }
  }

  const showModal = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    setModalState({ isOpen: true, type, title, message });
  };

  const closeModal = () => {
    setModalState({ ...modalState, isOpen: false });
  };

  const handleAddFolder = async () => {
    try {
      const selected = await electronAPI.openFolderDialog();

      if (selected) {
        // Check if folder already exists
        if (selectedFolders.includes(selected)) {
          showModal('info', 'Folder Already Added', 'This folder is already in your library');
          return;
        }

        const newFolders = [...selectedFolders, selected];
        setSelectedFolders(newFolders);
        setLibraryFolders(newFolders);
        // Persist to database
        await addLibraryFolder(selected);
      }
    } catch (error) {
      console.error('Failed to select folder:', error);
      showModal('error', 'Error', 'Failed to add folder. Please try again.');
    }
  };

  const handleRemoveFolder = async (folder: string) => {
    const newFolders = selectedFolders.filter((f) => f !== folder);
    setSelectedFolders(newFolders);
    setLibraryFolders(newFolders);
    // Persist to database
    await removeLibraryFolder(folder);
  };

  const handleScanLibrary = async () => {
    if (selectedFolders.length === 0) {
      showModal('info', 'No Folders', 'Please add at least one music folder before scanning.');
      return;
    }

    setIsScanning(true);
    try {
      await scanLibrary(selectedFolders);
      showModal('success', 'Scan Complete', 'Library scan completed successfully!');
    } catch (error) {
      console.error('Failed to scan library:', error);
      showModal('error', 'Scan Failed', 'Failed to scan library. Check console for details.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-8 border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0f] to-transparent">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
        >
          <h2 className="text-4xl font-bold mb-2 tracking-tight">Settings</h2>
          <p className="text-sm text-gray-500">Manage your music library</p>
        </motion.div>
      </div>

      <div className="flex-1 overflow-auto p-8">
        <div className="space-y-8 max-w-2xl">
          <section className="bg-white/[0.02] rounded-xl p-6 border border-white/[0.06]">
            <h3 className="text-lg font-semibold mb-6 text-white">Library Folders</h3>
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {selectedFolders.map((folder, index) => (
                  <motion.div
                    key={folder}
                    initial={{ opacity: 0, x: -20, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: 'auto' }}
                    exit={{ opacity: 0, x: 20, height: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                    className="flex items-center justify-between p-4 bg-white/[0.02] rounded-lg border border-white/[0.06] hover:border-white/[0.1] transition-all duration-200 overflow-hidden"
                  >
                  <span className="text-gray-400 truncate flex-1 font-mono text-sm">{folder}</span>
                  <button
                    onClick={() => handleRemoveFolder(folder)}
                    className="ml-4 px-3 py-1.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all duration-200 text-sm font-medium"
                  >
                    Remove
                  </button>
                </motion.div>
              ))}
              </AnimatePresence>
              <button
                onClick={handleAddFolder}
                className="w-full px-4 py-3 bg-white/[0.02] border border-white/[0.06] rounded-lg hover:bg-white/[0.04] hover:border-white/[0.1] transition-all duration-200 flex items-center justify-center gap-2 text-gray-400 hover:text-white text-sm font-medium"
              >
                <FolderOpen size={18} />
                Add Music Folder
              </button>
            </div>
          </section>

          <section>
            <button
              onClick={handleScanLibrary}
              disabled={isScanning || selectedFolders.length === 0}
              className="px-6 py-3 text-white rounded-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-lg"
              style={{ 
                backgroundColor: themeColors.accent,
                boxShadow: `0 10px 15px -3px ${themeColors.accentRgba(0.2)}`
              }}
              onMouseEnter={(e) => {
                if (!isScanning && selectedFolders.length > 0) {
                  e.currentTarget.style.backgroundColor = themeColors.accentLight;
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = themeColors.accent;
              }}
            >
              <RefreshCw size={18} className={isScanning ? 'animate-spin' : ''} />
              {isScanning ? 'Scanning...' : 'Scan Library'}
            </button>
          </section>

          {/* Theme Settings */}
          <section className="bg-white/[0.02] rounded-xl p-6 border border-white/[0.06]">
            <h3 className="text-lg font-semibold mb-6 text-white flex items-center gap-2">
              <Palette size={20} />
              Appearance
            </h3>
            
            <div className="space-y-6">
              {/* Theme Mode */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">Theme Mode</label>
                <div className="flex gap-3">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setMode('dark')}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg border transition-all ${
                      mode === 'dark'
                        ? 'text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-gray-400 hover:border-white/[0.12]'
                    }`}
                  >
                    <Moon size={18} />
                    <span>Dark</span>
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setMode('light')}
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg border transition-all ${
                      mode === 'light'
                        ? 'text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-gray-400 hover:border-white/[0.12]'
                    }`}
                  >
                    <Sun size={18} />
                    <span>Light</span>
                  </motion.button>
                </div>
              </div>

              {/* Accent Color */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">Accent Color</label>
                <div className="grid grid-cols-4 gap-3">
                  {(['purple', 'blue', 'pink', 'green', 'orange', 'red'] as const).map((color) => (
                    <motion.button
                      key={color}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setAccentColor(color)}
                      className={`h-12 rounded-lg border-2 transition-all ${
                        accentColor === color
                          ? 'border-white scale-110'
                          : 'border-white/[0.2] hover:border-white/[0.4]'
                      }`}
                      style={{
                        backgroundColor: color === 'purple' ? '#6366f1' :
                                       color === 'blue' ? '#3b82f6' :
                                       color === 'pink' ? '#ec4899' :
                                       color === 'green' ? '#10b981' :
                                       color === 'orange' ? '#f59e0b' :
                                       '#ef4444'
                      }}
                      title={color.charAt(0).toUpperCase() + color.slice(1)}
                    />
                  ))}
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setAccentColor('custom')}
                    className={`h-12 rounded-lg border-2 transition-all flex items-center justify-center ${
                      accentColor === 'custom'
                        ? 'border-white scale-110'
                        : 'border-white/[0.2] hover:border-white/[0.4]'
                    }`}
                    style={{ backgroundColor: customAccentColor }}
                    title="Custom"
                  >
                    <Palette size={18} className="text-white/80" />
                  </motion.button>
                </div>
                
                {accentColor === 'custom' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-3"
                  >
                    <input
                      type="color"
                      value={customAccentColor}
                      onChange={(e) => setCustomAccentColor(e.target.value)}
                      className="w-full h-12 rounded-lg cursor-pointer"
                    />
                  </motion.div>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        title={modalState.title}
      >
        <div className="flex flex-col items-center text-center">
          {modalState.type === 'success' && (
            <CheckCircle size={48} className="text-green-500 mb-4" />
          )}
          {modalState.type === 'error' && (
            <XCircle size={48} className="text-red-500 mb-4" />
          )}
          {modalState.type === 'info' && (
            <AlertCircle size={48} className="mb-4" style={{ color: themeColors.accent }} />
          )}
          <p className="text-gray-300 mb-6">{modalState.message}</p>
          <button
            onClick={closeModal}
            className="px-6 py-2.5 text-white rounded-lg active:scale-95 transition-all duration-200 font-medium"
            style={{ backgroundColor: themeColors.accent }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = themeColors.accentLight;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = themeColors.accent;
            }}
          >
            OK
          </button>
        </div>
      </Modal>
    </div>
  );
}

