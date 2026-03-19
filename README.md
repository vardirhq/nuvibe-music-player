# Nuvibe Music Player

Nuvibe is a desktop music player built with Electron, Vite, React, and SQLite.

It is structured as a local library app with a custom desktop shell, library scanning, metadata handling, queue and playlist views, and a dedicated now-playing experience.

## Current Scope

- local music library scanning from the Electron process
- SQLite-backed catalog and artwork lookup
- now playing, queue, albums, playlists, and settings views
- playback controls exposed through IPC
- metadata editing support
- file-open handling for audio files launched from the OS
- custom frameless window with preload bridge

## Development

```bash
npm install
npm run electron:dev
```

Other useful commands:

```bash
npm run dev
npm run build
npm run electron:pack
```

## Stack

- Electron
- React
- Vite
- TypeScript
- `better-sqlite3`
- `music-metadata`
- Zustand
- Framer Motion

## Project Layout

- `src/`: renderer app and music-player UI
- `electron/`: main process, preload bridge, scanning, playback, metadata editing, and database code
- `public/`: app assets

## Notes

- `npm install` runs `electron-rebuild` for `better-sqlite3`.
- The Electron process is the source of truth for scanning, playback, and local library operations.
