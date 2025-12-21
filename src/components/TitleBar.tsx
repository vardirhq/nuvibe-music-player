import { motion } from 'framer-motion';
import { electronAPI } from '../api/electronAPI';
import { Minus, Square, X } from 'lucide-react';

export default function TitleBar() {
  const handleMinimize = async () => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.minimizeWindow();
      } else {
        console.error('electronAPI not available');
      }
    } catch (error) {
      console.error('Failed to minimize:', error);
    }
  };

  const handleMaximize = async () => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.maximizeWindow();
      } else {
        console.error('electronAPI not available');
      }
    } catch (error) {
      console.error('Failed to maximize:', error);
    }
  };

  const handleClose = async () => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.closeWindow();
      } else {
        console.error('electronAPI not available');
      }
    } catch (error) {
      console.error('Failed to close:', error);
    }
  };

  return (
    <div
      className="h-11 bg-gradient-to-r from-[#0f0f15] via-[#0f0f15] to-[#0a0a0f] border-b border-white/[0.08] flex items-center justify-between px-4 select-none relative overflow-hidden"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#6366f1]/5 via-transparent to-transparent pointer-events-none" />
      
      {/* Left side - Branding */}
      <div className="flex items-center gap-3 px-2 relative z-10" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <motion.img 
          src="/logo.png" 
          alt="Nuvibe Music Player" 
          className="w-6 h-6 rounded-lg shadow-sm"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          onError={(e) => {
            // Hide logo if it fails to load
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-bold text-white tracking-tight">Nuvibe</span>
          <span className="text-[10px] font-medium text-gray-500 tracking-wider uppercase leading-none">Music Player</span>
        </div>
      </div>
      
      {/* Right side - Window controls */}
      <div className="flex items-center gap-1 relative z-10" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <motion.button
          onClick={handleMinimize}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md text-gray-400 hover:text-white transition-all duration-200 group"
          title="Minimize"
        >
          <Minus size={13} className="group-hover:scale-110 transition-transform" />
        </motion.button>
        <motion.button
          onClick={handleMaximize}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md text-gray-400 hover:text-white transition-all duration-200 group"
          title="Maximize"
        >
          <Square size={9} className="group-hover:scale-110 transition-transform" />
        </motion.button>
        <motion.button
          onClick={handleClose}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(239, 68, 68, 0.25)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md text-gray-400 hover:text-red-400 transition-all duration-200 group"
          title="Close"
        >
          <X size={13} className="group-hover:scale-110 transition-transform" />
        </motion.button>
      </div>
    </div>
  );
}

