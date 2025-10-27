# Vibba

A cross-platform local music player with P2P sync between Mac and Android.

## Features

- 🎵 Play locally stored music files (MP3, FLAC, etc.)
- 📱 Cross-platform: macOS (Electron) and Android (React Native)
- 🔄 Automatically sync music, playlists, and playback history via Syncthing
- ❤️ Favorites and custom playlists with album art
- 🎨 List and grid view modes for playlist organization
- 📊 Playback history tracking across devices
- 🎯 Offline-first architecture with instant sync when on the same network
- 🔁 Repeat (off/all/one) and shuffle modes
- ⏯️ Spotify-like scrubber with smooth progress tracking
- 🎭 Dark theme with beautiful, minimal UI

## Architecture

```
vibba/
├── apps/
│   ├── mac-player/      # Electron app for macOS
│   └── android-player/  # React Native app for Android
├── packages/
│   ├── core/            # Shared player logic
│   ├── db/              # SQLite + Drizzle ORM
│   ├── sync/            # Syncthing integration
│   └── ui/              # Shared UI components
```

## Tech Stack

- **UI Framework**: React Native (Android) + Electron (Mac)
- **Database**: SQLite with Drizzle ORM
- **Sync**: Syncthing
- **Audio**: react-native-track-player (Android) + Howler.js (Mac)
- **Monorepo**: Turborepo

## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- Syncthing installed on both devices

### Installation

```bash
npm install
```

### Development

**Run Mac Player:**
```bash
cd apps/mac-player
NODE_ENV=development npm run dev
```

**Run All Apps (from root):**
```bash
npm run dev
```

**Build Mac App for Production:**
```bash
cd apps/mac-player
npm run dist
```

This will create a DMG installer in `apps/mac-player/release/`

### First Time Setup

1. Launch the app
2. Click "Select Music Directory" to choose your music folder
3. Click "Scan Library" to index your music files
4. Start playing!

### Data Storage

All app data is stored locally in `~/.vibba/`:
- `vibba.db` - SQLite database with songs, playlists, favorites, and history
- `metadata/` - Syncthing metadata for P2P sync
- `config.json` - App configuration

## Roadmap

### MVP (Complete!)
- [x] Project setup with monorepo (Turborepo)
- [x] Local music scanning and playback
- [x] Playlists with custom album art
- [x] List and grid view modes
- [x] Favorites system
- [x] Playback history tracking across devices
- [x] Syncthing integration for P2P sync
- [x] Mac Electron app with dark theme UI
- [x] Repeat and shuffle modes
- [x] Spotify-like progress scrubber

### Phase 2 (Coming Soon)
- [ ] React Native Android app
- [ ] Real-time sync notifications
- [ ] Mood-based playlist suggestions
- [ ] Desktop notifications + lock-screen controls
- [ ] Advanced audio visualizations with progress wave
- [ ] Shared UI component library

## License

MIT
