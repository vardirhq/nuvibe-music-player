import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePlayerStore } from '../store/playerStore';
import { getArtwork } from '../api/tauriCommands';
import { useThemeStore } from '../store/themeStore';

export default function DynamicBackground() {
  const { currentTrack } = usePlayerStore();
  const mode = useThemeStore((state) => state.mode);
  const [artwork, setArtwork] = useState<string | null>(null);
  const [dominantColor, setDominantColor] = useState<string>(mode === 'light' ? '#f4efe7' : '#0a0a0f');

  useEffect(() => {
    if (currentTrack?.artwork_hash) {
      loadArtwork(currentTrack.artwork_hash);
    } else {
      setArtwork(null);
      setDominantColor(mode === 'light' ? '#f4efe7' : '#0a0a0f');
    }
  }, [currentTrack, mode]);

  async function loadArtwork(hash: string) {
    try {
      const data = await getArtwork(hash);
      setArtwork(data);
      if (data) {
        extractDominantColor(data);
      }
    } catch (error) {
      console.error('Failed to load artwork:', error);
    }
  }

  function extractDominantColor(base64Data: string) {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 100;
        canvas.height = 100;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(img, 0, 0, 100, 100);
        const imageData = ctx.getImageData(0, 0, 100, 100);
        const data = imageData.data;

        // Simple color extraction - get average of all pixels
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
        const pixelCount = data.length / 4;
        r = Math.floor(r / pixelCount);
        g = Math.floor(g / pixelCount);
        b = Math.floor(b / pixelCount);

        if (mode === 'light') {
          r = Math.min(255, Math.floor(r * 0.35 + 166));
          g = Math.min(255, Math.floor(g * 0.35 + 166));
          b = Math.min(255, Math.floor(b * 0.35 + 166));
        } else {
          r = Math.floor(r * 0.3);
          g = Math.floor(g * 0.3);
          b = Math.floor(b * 0.3);
        }

        const color = `rgb(${r}, ${g}, ${b})`;
        setDominantColor(color);
      } catch (error) {
        console.error('Failed to extract color:', error);
      }
    };
    img.src = `data:image/jpeg;base64,${base64Data}`;
  }

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      <AnimatePresence mode="wait">
        {artwork && (
          <motion.div
            key={currentTrack?.id || 'no-track'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
            className="absolute inset-0"
            style={{
              backgroundImage: `url(data:image/jpeg;base64,${artwork})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: mode === 'light' ? 'blur(80px) brightness(1.15) saturate(0.8)' : 'blur(80px) brightness(0.3)',
              transform: 'scale(1.2)',
            }}
          />
        )}
      </AnimatePresence>
      <motion.div
        key={`color-${currentTrack?.id || 'none'}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1 }}
        className="absolute inset-0"
        style={{
          backgroundColor: dominantColor,
        }}
      />
    </div>
  );
}
