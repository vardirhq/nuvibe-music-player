import { motion } from 'framer-motion';
import { Minus, Square, X, Music4 } from 'lucide-react';

export default function TitleBar({ compact = false }: { compact?: boolean }) {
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
      className={`${compact ? 'h-10 px-4' : 'h-12 px-6'} bg-transparent flex items-center justify-between select-none relative overflow-hidden`}
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <div
        className={`absolute ${compact ? 'inset-x-3 inset-y-1.5' : 'inset-x-4 inset-y-1'} rounded-full backdrop-blur-xl pointer-events-none`}
        style={{
          border: '1px solid var(--panel-border)',
          backgroundColor: 'var(--panel-muted)',
        }}
      />
      
      {/* Left side - Branding */}
      <div className="flex items-center gap-3 px-2 relative z-10" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <div
          className={`${compact ? 'h-7 w-7' : 'h-8 w-8'} flex items-center justify-center rounded-full`}
          style={{ backgroundColor: 'var(--panel-muted-strong)', border: '1px solid var(--panel-border)' }}
        >
          <Music4 size={15} className="theme-text-secondary" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className={`${compact ? 'text-xs' : 'text-sm'} tracking-[0.14em] uppercase theme-text-primary`}>Nuvibe</span>
          <span className="text-[10px] font-medium tracking-[0.2em] uppercase leading-none theme-text-tertiary">Listening Room</span>
        </div>
      </div>
      
      {/* Right side - Window controls */}
      <div className="flex items-center gap-1 relative z-10" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <motion.button
          onClick={handleMinimize}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md theme-text-secondary transition-all duration-200 group"
          title="Minimize"
        >
          <Minus size={13} className="group-hover:scale-110 transition-transform" />
        </motion.button>
        <motion.button
          onClick={handleMaximize}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md theme-text-secondary transition-all duration-200 group"
          title="Maximize"
        >
          <Square size={9} className="group-hover:scale-110 transition-transform" />
        </motion.button>
        <motion.button
          onClick={handleClose}
          whileHover={{ scale: 1.1, backgroundColor: 'rgba(239, 68, 68, 0.25)' }}
          whileTap={{ scale: 0.95 }}
          className="w-8 h-8 flex items-center justify-center rounded-md theme-text-secondary transition-all duration-200 group"
          title="Close"
        >
          <X size={13} className="group-hover:scale-110 transition-transform" />
        </motion.button>
      </div>
    </div>
  );
}
