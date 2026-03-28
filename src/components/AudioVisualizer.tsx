import { useEffect, useRef } from 'react';
import { audioPlayer } from '../services/audioPlayer';
import { visualizerService } from '../services/visualizerService';
import { usePlayerStore } from '../store/playerStore';
import { useAppSettingsStore } from '../store/appSettingsStore';

type VisualizerMode = 'bars' | 'waveform' | 'circle';

interface AudioVisualizerProps {
  mode?: VisualizerMode;
  height?: number;
}

export default function AudioVisualizer({ mode = 'bars', height }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const playbackState = usePlayerStore((state) => state.playbackState);
  const performanceMode = useAppSettingsStore((state) => state.settings?.advanced.performance_mode ?? 'auto');
  const playbackStateRef = useRef(playbackState);

  playbackStateRef.current = playbackState;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const updateCanvasSize = () => {
      canvas.width = canvas.offsetWidth || window.innerWidth;
      canvas.height = height ?? (canvas.offsetHeight || 200);
    };
    updateCanvasSize();

    // Initialize visualizer service
    const initVisualizer = () => {
      const audioElement = audioPlayer.getAudioElement();
      if (!audioElement) {
        return false;
      }

      if (visualizerService.isReady()) {
        // Resume audio context if suspended
        visualizerService.resume();
        return true;
      }

      if (visualizerService.initialize(audioElement)) {
        visualizerService.resume();
        return true;
      }

      return false;
    };

    // Try to initialize, retry if audio not ready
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

    const drawIdleState = () => {
      if (!canvas || !ctx) return;

      ctx.fillStyle = 'rgba(10, 10, 15, 0.5)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.1)';

      if (mode === 'bars') {
        const barCount = 64;
        const barWidth = canvas.width / barCount;
        for (let i = 0; i < barCount; i++) {
          const barHeight = 2;
          const x = i * barWidth;
          ctx.fillRect(x, canvas.height / 2 - barHeight / 2, barWidth - 1, barHeight);
        }
      }
    };

    const draw = () => {
      if (!canvas || !ctx) return;

      const dataArray = visualizerService.getFrequencyData();

      if (!dataArray) {
        drawIdleState();
        animationFrameRef.current = requestAnimationFrame(draw);
        return;
      }

      const analyser = visualizerService.getAnalyser();
      const bufferLength = analyser ? analyser.frequencyBinCount : dataArray.length;

      // Clear canvas with dark background
      ctx.fillStyle = 'rgba(10, 10, 15, 0.5)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (playbackStateRef.current !== 'playing') {
        drawIdleState();
        return;
      }

      if (mode === 'bars') {
        drawBars(ctx, canvas, dataArray, bufferLength, performanceMode);
      } else if (mode === 'waveform') {
        drawWaveform(ctx, canvas, dataArray, bufferLength);
      } else if (mode === 'circle') {
        drawCircle(ctx, canvas, dataArray, bufferLength);
      }

      animationFrameRef.current = requestAnimationFrame(draw);
    };

    // Start drawing loop
    draw();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [mode, height, playbackState, performanceMode]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = canvas.offsetWidth;
        canvas.height = height ?? (canvas.offsetHeight || 200);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [height]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full"
      style={height ? { height: `${height}px` } : undefined}
    />
  );
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  dataArray: Uint8Array,
  bufferLength: number,
  performanceMode: 'auto' | 'quality' | 'efficiency'
) {
  const barCount = performanceMode === 'efficiency' ? 36 : performanceMode === 'quality' ? 80 : 64;
  const barWidth = canvas.width / barCount;
  const centerY = canvas.height / 2;

  for (let i = 0; i < barCount; i++) {
    const dataIndex = Math.floor((i / barCount) * bufferLength);
    const normalizedValue = dataArray[dataIndex] / 255;
    const barHeight = normalizedValue * canvas.height * 0.4;

    // Create gradient based on height
    const gradient = ctx.createLinearGradient(0, centerY, 0, centerY - barHeight);
    const intensity = normalizedValue;
    gradient.addColorStop(0, `rgba(99, 102, 241, ${0.3 + intensity * 0.7})`);
    gradient.addColorStop(0.5, `rgba(139, 92, 246, ${0.4 + intensity * 0.6})`);
    gradient.addColorStop(1, `rgba(236, 72, 153, ${0.5 + intensity * 0.5})`);

    const x = i * barWidth;
    const width = barWidth - 1;

    // Bottom bar
    ctx.fillStyle = gradient;
    ctx.fillRect(x, centerY, width, barHeight);

    // Top bar (mirror)
    ctx.fillRect(x, centerY - barHeight, width, barHeight);

    // Add glow effect for higher bars
    if (normalizedValue > 0.7) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#6366f1';
      ctx.fillRect(x, centerY, width, barHeight);
      ctx.fillRect(x, centerY - barHeight, width, barHeight);
      ctx.shadowBlur = 0;
    }
  }
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  dataArray: Uint8Array,
  bufferLength: number
) {
  ctx.lineWidth = 2;
  const centerY = canvas.height / 2;
  const sliceWidth = canvas.width / bufferLength;

  // Top waveform
  const gradient1 = ctx.createLinearGradient(0, 0, 0, centerY);
  gradient1.addColorStop(0, '#ec4899');
  gradient1.addColorStop(1, '#6366f1');
  ctx.strokeStyle = gradient1;

  ctx.beginPath();
  let x = 0;
  for (let i = 0; i < bufferLength; i++) {
    const v = dataArray[i] / 255.0;
    const y = centerY - (v * centerY * 0.8);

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
    const v = dataArray[i] / 255.0;
    const y = centerY + (v * centerY * 0.8);

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    x += sliceWidth;
  }
  ctx.stroke();
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  dataArray: Uint8Array,
  bufferLength: number
) {
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const radius = Math.min(canvas.width, canvas.height) / 3;

  ctx.lineWidth = 2;

  for (let i = 0; i < bufferLength; i += 2) {
    const angle = (i / bufferLength) * Math.PI * 2;
    const dataValue = dataArray[i] / 255.0;
    const barLength = dataValue * radius * 0.6;

    const x1 = centerX + Math.cos(angle) * radius;
    const y1 = centerY + Math.sin(angle) * radius;
    const x2 = centerX + Math.cos(angle) * (radius + barLength);
    const y2 = centerY + Math.sin(angle) * (radius + barLength);

    // Create gradient based on intensity
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
    gradient.addColorStop(0, `rgba(99, 102, 241, ${0.5 + dataValue * 0.5})`);
    gradient.addColorStop(1, `rgba(236, 72, 153, ${0.6 + dataValue * 0.4})`);

    ctx.strokeStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}
