# Vibba Mac Player - Production Deployment Guide

This guide will help you build and deploy the Vibba Mac Player as a production application on macOS.

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- macOS for building the Mac application
- Xcode Command Line Tools installed

## Step 1: Install Dependencies

First, make sure all dependencies are installed in the monorepo:

```bash
# From the root of the vibba directory
npm install
```

## Step 2: Set Up Electron Builder

Install electron-builder for packaging the application:

```bash
cd apps/mac-player
npm install --save-dev electron-builder
```

## Step 3: Update package.json

Add the following configurations to `apps/mac-player/package.json`:

```json
{
  "name": "vibba-mac",
  "version": "0.1.0",
  "description": "Vibba music player for macOS",
  "main": "dist/main.js",
  "author": "Your Name",
  "scripts": {
    "dev": "concurrently \"npm run dev:main\" \"npm run dev:renderer\"",
    "dev:main": "tsc && electron .",
    "dev:renderer": "vite",
    "build": "tsc && vite build",
    "build:electron": "npm run build && electron-builder --mac",
    "dist": "npm run build && electron-builder --mac --publish never"
  },
  "build": {
    "appId": "com.vibba.mac",
    "productName": "Vibba",
    "files": [
      "dist/**/*",
      "assets/**/*",
      "node_modules/**/*",
      "package.json"
    ],
    "directories": {
      "output": "release"
    },
    "mac": {
      "category": "public.app-category.music",
      "icon": "assets/icon.icns",
      "target": [
        {
          "target": "dmg",
          "arch": ["x64", "arm64"]
        },
        {
          "target": "zip",
          "arch": ["x64", "arm64"]
        }
      ],
      "hardenedRuntime": true,
      "gatekeeperAssess": false,
      "entitlements": "build/entitlements.mac.plist",
      "entitlementsInherit": "build/entitlements.mac.plist"
    },
    "dmg": {
      "contents": [
        {
          "x": 130,
          "y": 220
        },
        {
          "x": 410,
          "y": 220,
          "type": "link",
          "path": "/Applications"
        }
      ],
      "title": "Vibba ${version}",
      "window": {
        "width": 540,
        "height": 380
      }
    }
  }
}
```

## Step 4: Create App Icon (Optional)

1. Create a 1024x1024 PNG icon for your app
2. Convert it to ICNS format:

```bash
# Create iconset directory
mkdir -p assets/icon.iconset

# Generate different sizes (you'll need to create these from your source PNG)
sips -z 16 16     icon-1024.png --out assets/icon.iconset/icon_16x16.png
sips -z 32 32     icon-1024.png --out assets/icon.iconset/icon_16x16@2x.png
sips -z 32 32     icon-1024.png --out assets/icon.iconset/icon_32x32.png
sips -z 64 64     icon-1024.png --out assets/icon.iconset/icon_32x32@2x.png
sips -z 128 128   icon-1024.png --out assets/icon.iconset/icon_128x128.png
sips -z 256 256   icon-1024.png --out assets/icon.iconset/icon_128x128@2x.png
sips -z 256 256   icon-1024.png --out assets/icon.iconset/icon_256x256.png
sips -z 512 512   icon-1024.png --out assets/icon.iconset/icon_256x256@2x.png
sips -z 512 512   icon-1024.png --out assets/icon.iconset/icon_512x512.png
sips -z 1024 1024 icon-1024.png --out assets/icon.iconset/icon_512x512@2x.png

# Convert to ICNS
iconutil -c icns assets/icon.iconset -o assets/icon.icns
```

If you skip this step, electron-builder will use a default icon.

## Step 5: Create Entitlements File (Optional for Code Signing)

Create `build/entitlements.mac.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>com.apple.security.cs.allow-unsigned-executable-memory</key>
    <true/>
    <key>com.apple.security.cs.allow-jit</key>
    <true/>
    <key>com.apple.security.files.user-selected.read-write</key>
    <true/>
</dict>
</plist>
```

## Step 6: Build the Production App

Run the build command:

```bash
cd apps/mac-player
npm run dist
```

This will:
1. Compile TypeScript files
2. Build the Vite/React frontend
3. Package everything with Electron
4. Create a DMG installer and ZIP archive in `release/` directory

The build output will be in `apps/mac-player/release/`:
- `Vibba-0.1.0-arm64.dmg` (for Apple Silicon Macs)
- `Vibba-0.1.0-x64.dmg` (for Intel Macs)
- `Vibba-0.1.0-arm64-mac.zip`
- `Vibba-0.1.0-mac.zip`

## Step 7: Installing on Your Mac

### Option 1: Using DMG (Recommended)

1. Open the generated DMG file: `Vibba-0.1.0-arm64.dmg` (or x64 for Intel)
2. Drag the Vibba app to the Applications folder
3. Open Applications folder
4. Right-click on Vibba and select "Open" (first time only, to bypass Gatekeeper)
5. Click "Open" in the security dialog

### Option 2: Using ZIP

1. Extract the ZIP file
2. Move `Vibba.app` to `/Applications`
3. Right-click and open as described above

## Step 8: First Run Setup

When you first launch Vibba:

1. Click "Select Music Directory" to choose your music folder
2. Click "Scan Library" to index your music files
3. The app will scan your directory and add all supported audio files
4. Start playing music!

## Troubleshooting

### "Vibba is damaged and can't be opened"

This happens because the app is not code-signed. Run this command:

```bash
xattr -cr /Applications/Vibba.app
```

### App won't open / Security warning

1. Go to System Preferences > Security & Privacy
2. Click "Open Anyway" next to the Vibba warning
3. Or right-click the app and select "Open"

### Library not scanning

- Make sure you have read permissions for the music directory
- Check that your audio files are in supported formats (MP3, M4A, FLAC, WAV, etc.)
- Look for errors in the app's dev tools (Help > Toggle Developer Tools)

## Code Signing (Optional, for Distribution)

To properly sign your app for distribution:

1. Get an Apple Developer account ($99/year)
2. Create a Developer ID Application certificate
3. Add to package.json build config:

```json
"mac": {
  "identity": "Developer ID Application: Your Name (TEAM_ID)",
  "hardenedRuntime": true,
  "gatekeeperAssess": false
}
```

4. Build with signing:

```bash
npm run dist
```

5. Notarize with Apple (required for macOS 10.15+):

```bash
npx electron-notarize --bundle-id com.vibba.mac --apple-id your@email.com --password @keychain:AC_PASSWORD --asc-provider TEAM_ID
```

## Environment Variables

For development, you can set:

- `NODE_ENV=development` - Enables dev tools and Vite dev server
- `NODE_ENV=production` - Production mode (default for builds)

## Build Configuration

### Building for Specific Architecture

```bash
# Apple Silicon only
electron-builder --mac --arm64

# Intel only
electron-builder --mac --x64

# Universal binary (larger file size)
electron-builder --mac --universal
```

### Creating Auto-Updates

To add auto-update functionality:

1. Set up a release server (GitHub Releases, S3, etc.)
2. Add electron-updater:

```bash
npm install --save electron-updater
```

3. Update main.ts to check for updates
4. Configure publish settings in package.json

## Performance Optimization

For production builds:

1. The app is already optimized with Vite's production build
2. React is built in production mode
3. Source maps are generated for debugging if needed
4. Assets are minified and bundled

## File Locations

The app stores data in:
- **Database**: `~/.vibba/vibba.db`
- **Config**: `~/.vibba/config.json`
- **Metadata**: `~/.vibba/metadata/`

To reset the app, delete the `~/.vibba` directory.

## Updating the App

To release a new version:

1. Update version in `package.json`
2. Run `npm run dist`
3. Distribute the new DMG/ZIP files
4. Users install by replacing the old app

## Advanced: Continuous Integration

For automated builds, you can use GitHub Actions:

```yaml
# .github/workflows/build.yml
name: Build Vibba

on:
  push:
    tags:
      - 'v*'

jobs:
  build:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm install
      - run: cd apps/mac-player && npm run dist
      - uses: actions/upload-artifact@v3
        with:
          name: Vibba-macOS
          path: apps/mac-player/release/*.dmg
```

## Support

For issues or questions:
- Check the error logs in Console.app (search for "Vibba")
- Open Developer Tools in the app (View > Toggle Developer Tools)
- Review the troubleshooting section above

---

**Happy music listening with Vibba!** 🎵
