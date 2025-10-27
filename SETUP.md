# Vibba Setup Guide

Welcome to Vibba! This guide will help you get your cross-platform music player up and running.

## Prerequisites

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0
- **Syncthing** (for device sync)

## Installation

### 1. Install Dependencies

From the root directory:

```bash
npm install
```

This will install all dependencies for the monorepo, including all packages and apps.

### 2. Install Syncthing

#### macOS
```bash
brew install syncthing
```

#### Android
Download Syncthing from:
- [Google Play Store](https://play.google.com/store/apps/details?id=com.nutomic.syncthingandroid)
- [F-Droid](https://f-droid.org/packages/com.nutomic.syncthingandroid/)

## Running the Mac App

### Development Mode

```bash
# From root
npm run dev

# Or from the mac-player directory
cd apps/mac-player
npm run dev
```

This will:
1. Start the Electron main process
2. Launch a Vite dev server for hot reloading
3. Open the Vibba window

### First-Time Setup

When you first launch Vibba:

1. **Select Music Directory**
   - Click "Select Music Directory" button
   - Choose your main music folder (e.g., `~/Music`)

2. **Scan Your Library**
   - Click "Scan Library" to index all your music files
   - This may take a few minutes depending on library size
   - Progress will be shown at the top

3. **Set Up Syncthing**
   - Open Syncthing web UI (usually http://localhost:8384)
   - Add a new folder pointing to `~/.vibba/metadata`
   - Share this folder with your Android device
   - Also share your music folder if you want to sync actual files

## Setting Up Android (Coming Soon)

The React Native Android app is planned for Phase 2. For now, you can:

1. Install Syncthing on Android
2. Connect to the same folders as your Mac
3. Use any music player on Android - the metadata will sync!

## Project Structure

```
vibba/
├── apps/
│   ├── mac-player/          # Electron macOS app
│   │   ├── src/
│   │   │   ├── main.ts      # Electron main process
│   │   │   ├── preload.ts   # IPC bridge
│   │   │   └── renderer/    # React UI
│   │   └── package.json
│   └── android-player/      # React Native (coming soon)
│
├── packages/
│   ├── core/                # Shared music player logic
│   │   ├── scanner.ts       # Music file scanner
│   │   ├── library.ts       # Library management
│   │   ├── playlist.ts      # Playlist management
│   │   ├── favorites.ts     # Favorites management
│   │   └── history.ts       # Playback history
│   │
│   ├── db/                  # SQLite database layer
│   │   ├── schema.ts        # Drizzle ORM schema
│   │   └── client.ts        # Database client
│   │
│   ├── sync/                # Syncthing integration
│   │   └── syncthing.ts     # Sync manager
│   │
│   └── ui/                  # Shared UI components (coming soon)
│
├── package.json             # Root package.json with workspaces
└── turbo.json              # Turborepo configuration
```

## Data Storage

Vibba stores all data in `~/.vibba/`:

- `vibba.db` - SQLite database with all metadata
- `metadata/` - Syncthing-synced metadata folder
  - `playlists/` - Playlist JSON files
  - `favorites/` - Favorites list
  - `history/` - Playback history per device
  - `devices/` - Connected devices info
- `config.json` - App configuration

## Syncing Between Devices

### How It Works

1. **Local Changes**: When you create a playlist, favorite a song, or play music, Vibba updates the local database
2. **Export**: Click "Sync" to export metadata to `~/.vibba/metadata/`
3. **Syncthing**: Syncthing automatically syncs the metadata folder to your other devices
4. **Import**: Other devices detect changes and import the new metadata

### Sync Strategy

- **Music Files**: Synced via Syncthing (one-way or two-way)
- **Metadata**: Exported as JSON, synced bidirectionally
- **Conflict Resolution**: Most recent update wins (timestamp-based)

### What Gets Synced

- ✅ Playlists
- ✅ Favorites
- ✅ Playback history
- ✅ Device information
- ❌ Song files (handled by Syncthing directly)
- ❌ Cover art (embedded in song files or separate sync)

## Development

### Adding New Features

1. **Database Changes**: Update `packages/db/src/schema.ts`
2. **Core Logic**: Add to appropriate file in `packages/core/src/`
3. **Sync Logic**: Update `packages/sync/src/syncthing.ts` if needed
4. **UI**: Update `apps/mac-player/src/renderer/App.tsx`
5. **IPC**: Add handlers in `apps/mac-player/src/main.ts`

### Building for Production

```bash
npm run build
```

This will compile all packages and create a production build.

## Troubleshooting

### Music files not found

- Make sure your music directory is set correctly
- Check that files have supported extensions: `.mp3`, `.flac`, `.m4a`, `.wav`, `.ogg`, `.opus`, `.aac`
- Re-scan your library if you've moved files

### Sync not working

- Ensure Syncthing is running on both devices
- Check that folders are properly shared
- Verify both devices are on the same network
- Check Syncthing logs for errors

### Database issues

If you encounter database corruption:

```bash
# Backup first!
cp ~/.vibba/vibba.db ~/.vibba/vibba.db.backup

# Delete and rescan
rm ~/.vibba/vibba.db
# Then relaunch Vibba and scan library
```

## Next Steps

Now that Vibba is set up:

1. **Scan your library** to index all your music
2. **Create playlists** for different moods or occasions
3. **Favorite songs** you love
4. **Set up sync** to keep everything in sync across devices
5. **Enjoy your music!**

## Support

For issues, feature requests, or questions:
- Check the README.md for project overview
- Review the code comments for implementation details
- The architecture supports extending with new features

Happy listening!
