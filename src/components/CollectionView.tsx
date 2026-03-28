import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CollectionActivityEntry,
  CollectionAlbumInsight,
  CollectionDashboard,
  getArtwork,
  getCollectionDashboard,
  getTrackFilePath,
  getTracksByAlbum,
} from '../api/tauriCommands';
import { audioPlayer } from '../services/audioPlayer';
import { usePlayerStore } from '../store/playerStore';
import { useThemeColors } from '../hooks/useThemeColors';
import { ArrowRight, BarChart3, Clock3, Disc3, Music4, Play, Sparkles, TimerReset, Waves } from 'lucide-react';

interface CollectionViewProps {
  onOpenNowPlaying?: () => void;
}

export default function CollectionView({ onOpenNowPlaying }: CollectionViewProps) {
  const [dashboard, setDashboard] = useState<CollectionDashboard | null>(null);
  const [artworkMap, setArtworkMap] = useState<Record<string, string | null>>({});
  const [playingAlbumId, setPlayingAlbumId] = useState<string | null>(null);
  const setCurrentTrack = usePlayerStore((state) => state.setCurrentTrack);
  const setPlaybackSource = usePlayerStore((state) => state.setPlaybackSource);
  const currentTrackId = usePlayerStore((state) => state.currentTrack?.id ?? null);
  const themeColors = useThemeColors();

  useEffect(() => {
    void loadDashboard();
  }, [currentTrackId]);

  useEffect(() => {
    if (!dashboard) {
      return;
    }

    const uniqueArtworkHashes = Array.from(
      new Set(
        [
          ...dashboard.modules.flatMap((module) => module.items),
          ...dashboard.recent_activity,
        ]
          .map((item) => item.artwork_hash)
          .filter((hash): hash is string => Boolean(hash))
      )
    ).filter((hash) => !(hash in artworkMap));

    if (uniqueArtworkHashes.length === 0) {
      return;
    }

    void Promise.all(
      uniqueArtworkHashes.map(async (hash) => {
        const data = await getArtwork(hash);
        return [hash, data] as const;
      })
    ).then((entries) => {
      setArtworkMap((previous) => ({
        ...previous,
        ...Object.fromEntries(entries),
      }));
    });
  }, [dashboard, artworkMap]);

  async function loadDashboard() {
    try {
      const nextDashboard = await getCollectionDashboard();
      setDashboard(nextDashboard);
    } catch (error) {
      console.error('Failed to load collection dashboard:', error);
    }
  }

  async function handlePlayAlbum(item: CollectionAlbumInsight) {
    try {
      setPlayingAlbumId(item.album_id);
      const tracks = await getTracksByAlbum(item.album_id);
      const firstTrack = tracks[0];
      if (!firstTrack) {
        return;
      }

      const filePath = await getTrackFilePath(firstTrack.id);
      if (!filePath) {
        throw new Error('File path not found for album');
      }

      setPlaybackSource('playlist', tracks, 0);
      await audioPlayer.playTrack(firstTrack, filePath);
      setCurrentTrack(firstTrack);
      usePlayerStore.getState().setPlaybackState('playing');
      onOpenNowPlaying?.();
    } catch (error) {
      console.error('Failed to play album from collection view:', error);
    } finally {
      setPlayingAlbumId(null);
    }
  }

  const heroModule = useMemo(
    () => dashboard?.modules.find((module) => module.items.length > 0) ?? null,
    [dashboard]
  );

  if (!dashboard) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center theme-text-secondary">
          <div className="mb-4 inline-flex h-20 w-20 items-center justify-center rounded-full theme-panel">
            <Sparkles size={32} />
          </div>
          <p>Preparing your collection room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="p-8 space-y-10">
        <section className="rounded-[32px] theme-panel-strong p-8 shadow-2xl">
          <div className="grid gap-8 xl:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full theme-pill px-3 py-1 text-[11px] uppercase tracking-[0.24em] theme-text-secondary">
                <Sparkles size={12} />
                Collection Room
              </div>
              <h1 className="mt-5 max-w-3xl text-5xl font-semibold tracking-tight theme-text-primary">
                Your local library now remembers what matters.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 theme-text-secondary">
                Nuvibe is at its best when it feels like a room built around your collection: what you return to, what you forgot, and what is still waiting to be heard.
              </p>
              {heroModule && heroModule.items[0] ? (
                <div className="mt-8 flex flex-wrap items-center gap-4 rounded-3xl theme-panel-overlay p-5">
                  <HeroArtwork
                    artwork={heroModule.items[0].artwork_hash ? artworkMap[heroModule.items[0].artwork_hash] : null}
                    album={heroModule.items[0].album}
                  />
                  <div className="flex-1 min-w-[220px]">
                    <div className="text-xs uppercase tracking-[0.22em] theme-text-tertiary">{heroModule.title}</div>
                    <div className="mt-2 text-2xl font-semibold theme-text-primary">{heroModule.items[0].album}</div>
                    <div className="mt-1 text-sm theme-text-secondary">{heroModule.items[0].album_artist}</div>
                    <div className="mt-3 text-sm theme-text-tertiary">{heroModule.items[0].reason}</div>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void handlePlayAlbum(heroModule.items[0])}
                    className="inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-medium text-white shadow-lg"
                    style={{
                      backgroundColor: themeColors.accent,
                      boxShadow: `0 16px 40px ${themeColors.accentRgba(0.28)}`,
                    }}
                  >
                    <Play size={16} fill="currentColor" />
                    Play This Album
                  </motion.button>
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <SummaryCard
                icon={<Music4 size={18} />}
                label="Tracks"
                value={dashboard.summary.track_count.toLocaleString()}
                description="Pieces currently indexed in your room."
              />
              <SummaryCard
                icon={<Disc3 size={18} />}
                label="Albums"
                value={dashboard.summary.album_count.toLocaleString()}
                description={`${dashboard.summary.listened_album_count} already touched by your listening history.`}
              />
              <SummaryCard
                icon={<Waves size={18} />}
                label="Artists"
                value={dashboard.summary.artist_count.toLocaleString()}
                description="Distinct album artists in your local collection."
              />
              <SummaryCard
                icon={<BarChart3 size={18} />}
                label="Collector Listens"
                value={dashboard.summary.total_play_count.toLocaleString()}
                description={`${formatLongDuration(dashboard.summary.total_duration_ms)} of music currently on hand.`}
              />
            </div>
          </div>
        </section>

        {dashboard.recent_activity.length > 0 ? (
          <section className="rounded-[32px] theme-panel p-6">
            <div className="mb-5 flex items-end justify-between gap-6">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] theme-text-tertiary">Recent Activity</div>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight theme-text-primary">The room has been moving.</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 theme-text-secondary">
                  A direct log of what you have touched lately, so the collection feels lived in rather than static.
                </p>
              </div>
              <div className="hidden items-center gap-2 rounded-full theme-pill px-3 py-1 text-xs theme-text-tertiary md:inline-flex">
                <Clock3 size={13} />
                Local history only
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {dashboard.recent_activity.map((entry) => (
                <RecentActivityCard
                  key={`${entry.track_id}-${entry.started_at}`}
                  entry={entry}
                  artwork={entry.artwork_hash ? artworkMap[entry.artwork_hash] : null}
                  accent={themeColors.accent}
                  onPlayAlbum={() => {
                    const album = dashboard.modules
                      .flatMap((module) => module.items)
                      .find((item) => item.album_id === entry.album_id);
                    if (album) {
                      void handlePlayAlbum(album);
                    }
                  }}
                />
              ))}
            </div>
          </section>
        ) : null}

        {dashboard.modules.map((module, index) => (
          <section key={module.id}>
            <div className="mb-5 flex items-end justify-between gap-6">
              <div>
                <div className="text-[11px] uppercase tracking-[0.24em] theme-text-tertiary">Module {index + 1}</div>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight theme-text-primary">{module.title}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 theme-text-secondary">{module.description}</p>
              </div>
              <div className="hidden items-center gap-2 rounded-full theme-pill px-3 py-1 text-xs theme-text-tertiary md:inline-flex">
                <TimerReset size={13} />
                Guided, not intrusive
              </div>
            </div>

            {module.items.length === 0 ? (
              <div className="rounded-3xl border border-dashed theme-dashed theme-panel px-6 py-10 text-sm theme-text-tertiary">
                {module.empty_message}
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {module.items.map((item) => (
                  <CollectionAlbumCard
                    key={`${module.id}-${item.album_id}`}
                    item={item}
                    artwork={item.artwork_hash ? artworkMap[item.artwork_hash] : null}
                    accent={themeColors.accent}
                    accentShadow={themeColors.accentRgba(0.24)}
                    isPlaying={playingAlbumId === item.album_id}
                    onPlay={() => void handlePlayAlbum(item)}
                  />
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  description,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-3xl theme-panel-overlay p-5">
      <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl theme-panel theme-text-secondary">
        {icon}
      </div>
      <div className="text-xs uppercase tracking-[0.18em] theme-text-tertiary">{label}</div>
      <div className="mt-3 text-3xl font-semibold theme-text-primary">{value}</div>
      <div className="mt-2 text-sm leading-6 theme-text-secondary">{description}</div>
    </div>
  );
}

function CollectionAlbumCard({
  item,
  artwork,
  accent,
  accentShadow,
  isPlaying,
  onPlay,
}: {
  item: CollectionAlbumInsight;
  artwork: string | null;
  accent: string;
  accentShadow: string;
  isPlaying: boolean;
  onPlay: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="group overflow-hidden rounded-[28px] theme-panel"
    >
      <div className="relative aspect-[1.15/1] overflow-hidden">
        {artwork ? (
          <img
            src={`data:image/jpeg;base64,${artwork}`}
            alt={item.album}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" style={{ backgroundColor: 'var(--panel-elevated)' }}>
            <Disc3 size={56} className="theme-text-tertiary" />
          </div>
        )}
        <div className="absolute inset-0 theme-art-overlay" />
        <div className="absolute left-4 top-4 rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.18em] backdrop-blur-sm theme-panel-overlay theme-text-secondary">
          {item.track_count} tracks
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
          onClick={onPlay}
          className="absolute bottom-4 right-4 inline-flex h-12 w-12 items-center justify-center rounded-full text-white"
          style={{
            backgroundColor: accent,
            boxShadow: `0 14px 30px ${accentShadow}`,
          }}
        >
          <Play size={18} fill="currentColor" />
        </motion.button>
      </div>
      <div className="space-y-3 p-5">
        <div>
          <div className="text-xl font-semibold theme-text-primary">{item.album}</div>
          <div className="mt-1 text-sm theme-text-secondary">{item.album_artist}</div>
        </div>
        <p className="text-sm leading-6 theme-text-tertiary">{item.reason}</p>
        <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em] theme-text-tertiary">
          <span>{formatLongDuration(item.total_duration_ms)}</span>
          <span className="inline-flex items-center gap-1">
            {item.play_count > 0 ? `${item.play_count} listens` : 'waiting'}
            <ArrowRight size={12} />
          </span>
        </div>
        {isPlaying ? <div className="text-xs theme-text-secondary">Starting album...</div> : null}
      </div>
    </motion.div>
  );
}

function RecentActivityCard({
  entry,
  artwork,
  accent,
  onPlayAlbum,
}: {
  entry: CollectionActivityEntry;
  artwork: string | null;
  accent: string;
  onPlayAlbum: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      className="overflow-hidden rounded-[26px] theme-panel-overlay"
    >
      <div className="flex items-center gap-4 p-4">
        {artwork ? (
          <img
            src={`data:image/jpeg;base64,${artwork}`}
            alt={entry.album}
            className="h-16 w-16 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl theme-panel">
            <Disc3 size={26} className="theme-text-tertiary" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium theme-text-primary">{entry.title}</div>
          <div className="mt-1 truncate text-xs theme-text-secondary">{entry.artist}</div>
          <div className="mt-1 truncate text-xs theme-text-tertiary">{entry.album}</div>
          <div className="mt-2 text-xs theme-text-tertiary">{formatActivityTime(entry.started_at)}</div>
        </div>
      </div>
      <div className="border-t theme-divider px-4 py-3">
        <button
          onClick={onPlayAlbum}
          className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em]"
          style={{ color: accent }}
        >
          <Play size={12} fill="currentColor" />
          Return to album
        </button>
      </div>
    </motion.div>
  );
}

function HeroArtwork({ artwork, album }: { artwork: string | null; album: string }) {
  if (!artwork) {
    return (
      <div className="flex h-24 w-24 items-center justify-center rounded-[26px] theme-panel">
        <Disc3 size={34} className="theme-text-tertiary" />
      </div>
    );
  }

  return (
    <img
      src={`data:image/jpeg;base64,${artwork}`}
      alt={album}
      className="h-24 w-24 rounded-[26px] object-cover shadow-xl"
    />
  );
}

function formatLongDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

function formatActivityTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  if (diff < hour) {
    return 'Earlier today';
  }
  if (diff < day) {
    return 'Within the last day';
  }
  if (diff < 7 * day) {
    return `${Math.floor(diff / day)} days ago`;
  }

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
