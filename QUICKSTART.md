# Vibba Quick Start

Get up and running with Vibba in 5 minutes!

## 1. Install Dependencies

```bash
npm install
```

## 2. Start the Mac App

```bash
cd apps/mac-player
npm run dev
```

## 3. First Launch

1. Click **"Select Music Directory"**
2. Choose your music folder (e.g., `/Users/yourname/Music`)
3. Click **"Scan Library"** to index your music
4. Wait for the scan to complete

## 4. Start Playing!

- Click any song to play it
- Use the play/pause button in the now-playing bar
- Click the heart icon to favorite songs

## 5. Set Up Sync (Optional)

### Install Syncthing

```bash
brew install syncthing
syncthing
```

### Configure Sync

1. Open http://localhost:8384
2. Add folder: `~/.vibba/metadata`
3. Share with your Android device
4. Click **"Sync"** in Vibba to export metadata

## That's It!

You're now ready to enjoy your music with Vibba. Check out [SETUP.md](./SETUP.md) for more detailed instructions.

## Common Issues

**No songs appearing?**
- Make sure you selected the right directory
- Check that it contains supported audio files (.mp3, .flac, etc.)
- Try clicking "Scan Library" again

**Audio not playing?**
- Check system volume
- Ensure file paths are correct
- Try a different song

**Want to sync to Android?**
- Android app coming in Phase 2!
- For now, use Syncthing to sync metadata
- Your favorite music player on Android will work with synced files
