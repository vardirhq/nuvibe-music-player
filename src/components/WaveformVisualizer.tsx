import { useEffect, useRef, useState } from 'react';
import { audioPlayer } from '../services/audioPlayer';
import { visualizerService } from '../services/visualizerService';
import { usePlayerStore } from '../store/playerStore';
import { useAppSettingsStore } from '../store/appSettingsStore';

interface WaveformVisualizerProps {
  height?: number;
}

export default function WaveformVisualizer({ height }: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const drawFrameRef = useRef<(() => void) | null>(null);
  const playbackState = usePlayerStore((state) => state.playbackState);
  const currentTime = usePlayerStore((state) => state.currentTime);
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const performanceMode = useAppSettingsStore((state) => state.settings?.advanced.performance_mode ?? 'auto');
  const [isHovering, setIsHovering] = useState(false);
  const [hoverPosition, setHoverPosition] = useState<number | null>(null);
  const playbackStateRef = useRef(playbackState);
  const currentTimeRef = useRef(currentTime);
  const currentTrackRef = useRef(currentTrack);
  const isHoveringRef = useRef(isHovering);
  const hoverPositionRef = useRef(hoverPosition);

  playbackStateRef.current = playbackState;
  currentTimeRef.current = currentTime;
  currentTrackRef.current = currentTrack;
  isHoveringRef.current = isHovering;
  hoverPositionRef.current = hoverPosition;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const updateCanvasSize = () => {
      canvas.width = canvas.offsetWidth || window.innerWidth;
      canvas.height = height ?? (canvas.offsetHeight || 120);
    };
    updateCanvasSize();

    // Initialize visualizer service
    const initVisualizer = () => {
      const audioElement = audioPlayer.getAudioElement();
      if (!audioElement) {
        return false;
      }

      if (visualizerService.isReady()) {
        visualizerService.resume();
        return true;
      }

      if (visualizerService.initialize(audioElement)) {
        visualizerService.resume();
        return true;
      }

      return false;
    };

    if (!initVisualizer()) {
      const retryInterval = setInterval(() => {
        if (initVisualizer()) {
          clearInterval(retryInterval);
        }
      }, 500);

      return () => {
        clearInterval(retryInterval);
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
      };
    }

    const draw = () => {
      if (!canvas || !ctx) return;

      const dataArray = visualizerService.getFrequencyData();
      const analyser = visualizerService.getAnalyser();
      
      if (!dataArray || !analyser) {
        ctx.fillStyle = 'rgba(10, 10, 15, 0.3)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        animationFrameRef.current = requestAnimationFrame(draw);
        return;
      }

      const stride = performanceMode === 'efficiency' ? 4 : performanceMode === 'quality' ? 1 : 2;
      const bufferLength = Math.floor(analyser.frequencyBinCount / stride);
      const centerY = canvas.height / 2;
      const sliceWidth = canvas.width / bufferLength;

      // Clear canvas
      ctx.fillStyle = 'rgba(10, 10, 15, 0.3)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw waveform
      if (playbackStateRef.current === 'playing') {
        // Top waveform
        const gradient1 = ctx.createLinearGradient(0, 0, 0, centerY);
        gradient1.addColorStop(0, '#ec4899');
        gradient1.addColorStop(1, '#6366f1');
        ctx.strokeStyle = gradient1;
        ctx.lineWidth = 2;

        ctx.beginPath();
        let x = 0;
        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i * stride] / 255.0;
          const y = centerY - (v * centerY * 0.7);

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }
        ctx.stroke();

        // Bottom waveform
        const gradient2 = ctx.createLinearGradient(0, centerY, 0, canvas.height);
        gradient2.addColorStop(0, '#6366f1');
        gradient2.addColorStop(1, '#8b5cf6');
        ctx.strokeStyle = gradient2;

        ctx.beginPath();
        x = 0;
        for (let i = 0; i < bufferLength; i++) {
          const v = dataArray[i * stride] / 255.0;
          const y = centerY + (v * centerY * 0.7);

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }
        ctx.stroke();
      } else {
        // Draw idle waveform
        ctx.strokeStyle = 'rgba(99, 102, 241, 0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(canvas.width, centerY);
        ctx.stroke();
      }

      // Draw progress indicator
      if (currentTrackRef.current) {
        const duration = audioPlayer.getDuration() || currentTrackRef.current.duration_ms || 0;
        if (duration > 0) {
          const progress = currentTimeRef.current / duration;
          const progressX = progress * canvas.width;

          // Draw progress line
          ctx.strokeStyle = '#6366f1';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(progressX, 0);
          ctx.lineTo(progressX, canvas.height);
          ctx.stroke();

          // Draw progress glow
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#6366f1';
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      // Draw hover indicator
      if (isHoveringRef.current && hoverPositionRef.current !== null) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(hoverPositionRef.current, 0);
        ctx.lineTo(hoverPositionRef.current, canvas.height);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (playbackStateRef.current === 'playing') {
        animationFrameRef.current = requestAnimationFrame(draw);
      }
    };

    drawFrameRef.current = draw;
    draw();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [height, performanceMode]);

  useEffect(() => {
    if (playbackState === 'playing') {
      if (animationFrameRef.current === null && drawFrameRef.current) {
        animationFrameRef.current = requestAnimationFrame(drawFrameRef.current);
      }
      return;
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    drawFrameRef.current?.();
  }, [playbackState]);

  useEffect(() => {
    if (playbackState !== 'playing') {
      drawFrameRef.current?.();
    }
  }, [currentTime, currentTrack, isHovering, hoverPosition, playbackState]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    setHoverPosition(x);
  };

  const handleMouseLeave = () => {
    setIsHovering(false);
    setHoverPosition(null);
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!currentTrack) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const progress = x / canvas.width;

    const duration = audioPlayer.getDuration() || currentTrack.duration_ms || 0;
    if (duration > 0) {
      const seekTime = progress * duration;
      usePlayerStore.getState().setCurrentTime(seekTime);
      audioPlayer.seek(seekTime);
      drawFrameRef.current?.();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-pointer"
      style={height ? { height: `${height}px` } : undefined}
      onMouseEnter={() => setIsHovering(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    />
  );
}
