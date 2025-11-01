# Vibba Installation & Troubleshooting Guide

Thank you for purchasing Vibba! This guide will help you install and get started with your new music player.

## System Requirements

- macOS 10.13 (High Sierra) or later
- 200 MB of free disk space
- Your music files stored locally on your Mac

## Installation

### Step 1: Choose the Right Version

Vibba comes in two versions. Choose based on your Mac type:

**Apple Silicon (M1, M2, M3, M4):**
- Download: `Vibba-0.1.0-arm64.dmg`

**Intel Mac:**
- Download: `Vibba-0.1.0.dmg`

**Not sure which Mac you have?**
1. Click the Apple menu () in the top-left corner
2. Select "About This Mac"
3. Look at the "Chip" or "Processor" line:
   - If it says "Apple M1/M2/M3" → Use ARM64 version
   - If it says "Intel" → Use Intel version

### Step 2: Install Vibba

1. **Download** the correct DMG file from your purchase confirmation email
2. **Open** the DMG file by double-clicking it
3. **Drag** the Vibba app icon to your Applications folder
4. **Eject** the DMG disk image from your desktop
5. **Open** Vibba from your Applications folder

### Step 3: First Launch

**Important:** On first launch, macOS may show a security warning because Vibba is not code-signed through the App Store.

**If you see "Vibba cannot be opened because it is from an unidentified developer":**

1. **Do NOT** click "Move to Trash"
2. Close the warning dialog
3. Open **Finder** → **Applications**
4. **Right-click** (or Control-click) on Vibba
5. Select **"Open"** from the menu
6. Click **"Open"** in the confirmation dialog
7. Vibba will now launch (you only need to do this once!)

### Step 4: Set Up Your Music Library

1. Click **"Select Music Directory"**
2. Choose the folder where your music is stored (usually `~/Music`)
3. Click **"Scan Library"** to index your music files
4. Wait for the scan to complete
5. Start enjoying your music!

## Supported File Formats

- MP3 (.mp3)
- FLAC (.flac)
- WAV (.wav)
- AAC (.m4a)
- OGG (.ogg)

## Features Overview

### Playing Music
- Click any song to play it
- Use the playback controls at the bottom
- Drag the progress bar to seek within a song

### Creating Playlists
1. Click **"Playlists"** in the top navigation
2. Click **"Create Playlist"**
3. Enter a name and optionally upload album art
4. Add songs by playing them and clicking "Add to Playlist"

### Editing Playlists
1. Navigate to a playlist
2. Click the **"Edit"** button in the playlist header
3. Update the playlist name or change the cover art
4. Click **"Save"** to apply your changes

### Adding Music via Drag & Drop
- Simply **drag and drop** audio files (MP3, FLAC, WAV, M4A, OGG) directly into the Vibba window
- Files will be automatically imported to your music library
- A visual indicator appears when dragging files over the window
- Imported files are copied to your music directory

### Favorites
- Click the heart icon on any song to add to favorites
- Access your favorites by clicking **"Favorites"** in the top navigation

### More Options
- Click the **three-dot menu** next to any song to reveal more options:
  - **Reveal in Finder**: Opens the song's location in Finder for easy file management

### Playback Modes
- **Shuffle**: Randomize playback order
- **Repeat**:
  - Click once: Repeat all songs
  - Click twice: Repeat current song
  - Click third time: Turn off repeat

## Troubleshooting

### "The application cannot be opened"

**Problem:** macOS Gatekeeper is blocking the app.

**Solution:**
1. Go to System Settings → Privacy & Security
2. Scroll down to see "Vibba was blocked..."
3. Click "Open Anyway"
4. Confirm by clicking "Open"

### Songs Not Showing Up After Scan

**Problem:** Music files aren't being detected.

**Solutions:**
- Ensure your music files are in a supported format (MP3, FLAC, WAV, M4A, OGG)
- Check that the music directory path is correct
- Try clicking "Scan Library" again
- Make sure you have read permissions for the music folder

### App Crashes on Startup

**Problem:** App won't launch or crashes immediately.

**Solutions:**
1. **Reset app data:**
   - Open Finder
   - Press `Cmd + Shift + G`
   - Type: `~/.vibba`
   - Delete the `.vibba` folder
   - Restart Vibba

2. **Check macOS version:**
   - Vibba requires macOS 10.13 or later
   - Update macOS if needed

3. **Reinstall:**
   - Delete Vibba from Applications
   - Empty Trash
   - Download fresh DMG and reinstall

### "Audio file could not be played"

**Problem:** Specific songs won't play.

**Solutions:**
- Check if the file still exists at its original location
- Try playing the file in QuickTime to verify it's not corrupted
- Re-scan your library after moving files
- Ensure file permissions allow reading

### Slow Performance During Scanning

**Problem:** Library scan takes very long.

**Expected Behavior:**
- Small libraries (< 1,000 songs): 1-2 minutes
- Medium libraries (1,000-5,000 songs): 3-10 minutes
- Large libraries (> 5,000 songs): 10-30 minutes

**Tips:**
- Initial scan is always slower than incremental scans
- Close other apps to free up system resources
- Scanning happens in the background - you can use the app while it scans

### Data Location

All Vibba data is stored locally in: `~/.vibba/`

This includes:
- Database: `vibba.db`
- Configuration: `config.json`
- Sync metadata: `metadata/` (if using sync features)

**To completely reset Vibba:**
Delete the `~/.vibba` folder and restart the app.

## Uninstalling Vibba

1. **Quit Vibba** if it's running
2. **Open Finder** → Applications
3. **Drag Vibba** to the Trash
4. **Empty Trash**
5. **Optional:** Delete app data by removing `~/.vibba` folder

## Updates

Vibba currently does not have automatic updates. To update:

1. Check your email for update announcements
2. Download the latest version
3. Replace the old app in Applications with the new one
4. Your settings and library data will be preserved

## Getting Help

If you're still having issues:

- **Email support:** support@bigtrouper.com
- **Response time:** Within 24-48 hours
- **Include:**
  - macOS version
  - Vibba version (0.1.0)
  - Mac type (Intel or Apple Silicon)
  - Detailed description of the issue
  - Screenshots if applicable

## Privacy & Data

- Vibba stores all data **locally on your Mac**
- No data is sent to external servers
- Your music files are never modified or moved
- No analytics or tracking

## Thank You!

Thank you for supporting independent software! Enjoy your music with Vibba.

---

**Version:** 0.1.0
**Last Updated:** October 2025
**© 2025 BigTrouper**
