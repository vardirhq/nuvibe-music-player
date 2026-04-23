# Nuvibe Music Player

Nuvibe is a desktop music player built with Electron, Vite, React, and SQLite.

It is structured as a local library app rather than a streaming client. The Electron side handles scanning, playback, metadata, and persistence, while the renderer focuses on library browsing, playlists, queue management, and the now-playing experience.

## Current scope

- local music library scanning from the Electron process
- SQLite-backed catalog and artwork lookup
- album, collection, playlist, queue, and now-playing views
- playback controls exposed through IPC
- metadata editing support
- file-open handling for audio files launched from the OS
- custom frameless desktop shell
- visualizer and dynamic background components

## Tech stack

- Electron
- React
- Vite
- TypeScript
- `better-sqlite3`
- `music-metadata`
- Zustand
- Framer Motion

## Development

```bash
npm install
npm run electron:dev
```

Useful commands:

```bash
npm run dev
npm run build
npm run electron:pack
```

Notes:

- `npm install` runs `electron-rebuild` for `better-sqlite3`.
- The Electron process is the source of truth for scanning, playback, and local library operations.

## Project structure

- `src/`: renderer app and music-player UI
- `src/components/`: albums, playlists, queue, now-playing, metadata editing, and visualization UI
- `src/store/`: renderer state for library, player, settings, and theme
- `src/services/`: audio playback and visualizer logic
- `src/db/schema.ts`: shared database schema definitions
- `electron/`: main process, preload bridge, scanning, playback, metadata editing, and database code

## Product direction

Nuvibe is currently optimized for local-library listening with a custom desktop-first experience, not for cloud sync or streaming integrations.
