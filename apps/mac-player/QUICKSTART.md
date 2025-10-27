# Vibba Mac Player - Quick Start Guide

## Building for Production (TL;DR)

```bash
# 1. Navigate to the mac-player directory
cd /Users/bigtrouper/dev/vibba/apps/mac-player

# 2. Install electron-builder (first time only)
npm install

# 3. Build the production app
npm run dist

# 4. Find your app in the release/ directory
# - Vibba-0.1.0-arm64.dmg (for Apple Silicon)
# - Vibba-0.1.0-x64.dmg (for Intel Macs)
```

## Installing on Your Mac

1. Open the DMG file that matches your Mac's architecture
2. Drag Vibba to Applications folder
3. Right-click Vibba in Applications and select "Open"
4. Click "Open" in the security dialog

If you get a "damaged" error, run:
```bash
xattr -cr /Applications/Vibba.app
```

## First Launch

1. Click "Select Music Directory"
2. Choose your music folder
3. Click "Scan Library"
4. Wait for the scan to complete
5. Start playing!

## Features

- **Songs View**: Browse all your music
- **Favorites**: Heart songs to add them to favorites
- **Playlists**: Create and manage playlists
- **Playback Controls**: Play, pause, skip, shuffle, repeat
- **Search**: Quick search across titles, artists, and albums
- **Sync**: Sync your library across devices (coming soon)

## Keyboard Shortcuts

- **Space**: Play/Pause
- **←/→**: Skip forward/backward
- **Cmd+F**: Focus search

## Troubleshooting

### App won't scan library
- Check folder permissions
- Make sure you have supported audio files (MP3, M4A, FLAC, WAV)

### App won't open
- Right-click and select "Open" instead of double-clicking
- Check System Preferences > Security & Privacy

### Reset the app
Delete the data folder:
```bash
rm -rf ~/.vibba
```

---

For detailed deployment instructions, see [DEPLOYMENT.md](./DEPLOYMENT.md)
