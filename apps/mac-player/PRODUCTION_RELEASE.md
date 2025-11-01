# Vibba Music Player - Production Release Guide

This guide walks you through the complete process of building and releasing Vibba Music Player for production.

## Prerequisites

Before building for production, ensure you have:

1. **Node.js** (v18 or higher)
2. **npm** (comes with Node.js)
3. **macOS** (for building macOS releases)
4. **Xcode Command Line Tools** (for code signing)
5. **Apple Developer Account** (optional, for code signing and notarization)

## Pre-Release Checklist

- [ ] All features tested in development mode
- [ ] Version number updated in `package.json`
- [ ] CHANGELOG.md updated with new features
- [ ] Icons updated (if needed)
- [ ] All dependencies up to date
- [ ] Database migrations tested
- [ ] No console errors in production build

## Icon Updates

If you need to update the app icon:

### 1. Update Source Icon

Replace the source icon file:

```bash
# Place your new 1024x1024 PNG icon at:
apps/mac-player/assets/icon.png
```

### 2. Generate Icon Sizes

Generate all required icon sizes for the iconset:

```bash
cd apps/mac-player/assets

# Create iconset directory if needed
mkdir -p icon.iconset

# Generate all sizes
sips -z 16 16 icon.png --out icon.iconset/icon_16x16.png
sips -z 32 32 icon.png --out icon.iconset/icon_16x16@2x.png
sips -z 32 32 icon.png --out icon.iconset/icon_32x32.png
sips -z 64 64 icon.png --out icon.iconset/icon_32x32@2x.png
sips -z 128 128 icon.png --out icon.iconset/icon_128x128.png
sips -z 256 256 icon.png --out icon.iconset/icon_128x128@2x.png
sips -z 256 256 icon.png --out icon.iconset/icon_256x256.png
sips -z 512 512 icon.png --out icon.iconset/icon_256x256@2x.png
sips -z 512 512 icon.png --out icon.iconset/icon_512x512.png
sips -z 1024 1024 icon.png --out icon.iconset/icon_512x512@2x.png
```

### 3. Generate .icns File

Create the macOS icon file:

```bash
iconutil -c icns icon.iconset
```

This generates `icon.icns` which is used by the macOS app.

## Building for Production

### 1. Clean Previous Builds

```bash
cd apps/mac-player
rm -rf dist out
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Build the Application

Build for both Intel and Apple Silicon:

```bash
npm run dist
```

This command will:

- Compile TypeScript to JavaScript
- Bundle the renderer process with Vite
- Package the app with electron-builder
- Create installers for both architectures

### Build Outputs

The build process creates several files in `apps/mac-player/dist/`:

1. **DMG Installers** (drag-and-drop installers):

   - `Vibba-{version}-arm64.dmg` - Apple Silicon (M1/M2/M3)
   - `Vibba-{version}-x64.dmg` - Intel Macs

2. **ZIP Archives** (portable versions):

   - `Vibba-{version}-arm64-mac.zip` - Apple Silicon
   - `Vibba-{version}-x64-mac.zip` - Intel Macs

3. **Build Metadata**:
   - `latest-mac.yml` - Update metadata for auto-updater
   - `builder-debug.yml` - Build configuration details

## Testing the Production Build

Before releasing, test the production build:

### 1. Test DMG Installation

```bash
# Open the DMG
open dist/Vibba-*-arm64.dmg
# Or for Intel:
open dist/Vibba-*-x64.dmg
```

- Drag the app to Applications
- Launch from Applications folder
- Test all major features:
  - Library scanning
  - Music playback
  - Playlist creation/editing
  - Favorites
  - Drag & drop import
  - Reveal in Finder

### 2. Test ZIP Archive

```bash
# Extract ZIP
unzip dist/Vibba-*-arm64-mac.zip -d test-zip
# Launch directly
open test-zip/Vibba.app
```

### 3. Verify App Bundle

Check the app bundle structure:

```bash
ls -la dist/mac-arm64/Vibba.app/Contents/
ls -la dist/mac-arm64/Vibba.app/Contents/Resources/
```

Verify:

- `icon.icns` is present in Resources
- All necessary files are included
- App version is correct in Info.plist

## Code Signing (Optional but Recommended)

For distribution outside the Mac App Store, you should code sign your app.

### 1. Get Developer Certificate

You need an Apple Developer account and a "Developer ID Application" certificate.

### 2. Configure electron-builder

Update `electron-builder.json5`:

```json
{
  "mac": {
    "identity": "Developer ID Application: Your Name (TEAM_ID)",
    "hardenedRuntime": true,
    "gatekeeperAssess": false,
    "entitlements": "build/entitlements.mac.plist",
    "entitlementsInherit": "build/entitlements.mac.plist"
  }
}
```

### 3. Build with Signing

```bash
npm run dist
```

electron-builder will automatically sign if a valid certificate is found.

## Notarization (Optional)

For macOS 10.15+ compatibility, notarize your app with Apple.

### 1. Set Environment Variables

```bash
export APPLE_ID="your-apple-id@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="TEAM_ID"
```

### 2. Update electron-builder Config

```json
{
  "mac": {
    "notarize": {
      "teamId": "TEAM_ID"
    }
  }
}
```

### 3. Build with Notarization

```bash
npm run dist
```

Notarization can take 5-15 minutes.

## Distribution

### GitHub Releases

1. Create a new release on GitHub:

   ```bash
   git tag -a v1.0.0 -m "Release v1.0.0"
   git push origin v1.0.0
   ```

2. Upload the DMG and ZIP files to the release

3. Include release notes with:
   - New features
   - Bug fixes
   - Known issues
   - System requirements

### Direct Distribution

If distributing directly:

1. Upload DMG files to your hosting service
2. Provide SHA256 checksums:
   ```bash
   shasum -a 256 dist/Vibba-*.dmg > checksums.txt
   ```
3. Update your website/download page

## Version Management

Update version number before each release:

```bash
# In apps/mac-player/package.json
{
  "version": "1.0.0"
}
```

Follow semantic versioning:

- Major: Breaking changes
- Minor: New features
- Patch: Bug fixes

## Troubleshooting

### Build Fails with Native Module Errors

Rebuild native modules for Electron:

```bash
npm install @electron/rebuild --save-dev
npx @electron/rebuild
```

### App Won't Open (macOS Gatekeeper)

If users see "App is damaged":

1. Code sign the app
2. Notarize with Apple
3. Or users can run: `xattr -cr /Applications/Vibba.app`

### Icon Not Showing

Verify:

- `icon.icns` exists in `assets/`
- `icon.icns` is referenced in `electron-builder.json5`
- Rebuild iconset from updated icon.png

### App Size Too Large

Optimize build:

- Remove unnecessary dependencies
- Use `asar` packaging (enabled by default)
- Exclude development files in `electron-builder.json5`

## Build Configuration Reference

### electron-builder.json5

```json
{
  "appId": "com.vibba.musicplayer",
  "productName": "Vibba",
  "directories": {
    "output": "dist"
  },
  "files": ["out/**/*", "package.json"],
  "mac": {
    "category": "public.app-category.music",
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
    "icon": "assets/icon.icns"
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
    ]
  }
}
```

### package.json Scripts

```json
{
  "scripts": {
    "dev": "concurrently \"npm run dev:main\" \"npm run dev:renderer\"",
    "dev:main": "NODE_ENV=development tsc -p tsconfig.main.json && electron .",
    "dev:renderer": "vite",
    "build": "npm run build:main && npm run build:renderer",
    "build:main": "tsc -p tsconfig.main.json",
    "build:renderer": "vite build",
    "dist": "npm run build && electron-builder"
  }
}
```

## Post-Release

After releasing:

1. Monitor for crash reports
2. Check user feedback
3. Plan next release cycle
4. Update documentation
5. Archive release builds

## Support

For issues:

- Check GitHub Issues
- Review electron-builder docs
- Check Electron packaging guide
- Test in fresh macOS environment

---

Last updated: October 31, 2025

Perfect! Now let me generate SHA256 checksums for verification and update the installation guide:

⏺ Bash(cd release && shasum -a 256 _.dmg _.zip > checksums.txt && cat checksums.txt)
⎿ Running…

─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
Bash command

cd release && shasum -a 256 _.dmg _.zip > checksums.txt && cat checksums.txt
Generate SHA256 checksums
