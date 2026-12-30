# Vibba Internal Release Procedure

This document outlines the requirements and procedures for pushing new versions of the Vibba macOS application.

## Prerequisites
- **GitHub Access**: You must have push access to the `BIGTROUPER/vibba` repository.
- **Node.js**: Ensure `pnpm` is installed globally.
- **Authentication**: A `GH_TOKEN` (GitHub Personal Access Token) must be set in your environment variables to publish releases.

## Release Checklist

### 1. Version Bumping
Before releasing, update the version in `apps/mac-player/package.json`. 
- Follow Semantic Versioning (e.g., `0.1.0` -> `0.1.1`).
- Ensure the version matches the one intended for the GitHub release tag.

### 2. Branching Strategy
- Create a new branch for each major release or grouping of changes (e.g., `release/v0.1.1`).
- All release-related changes should be merged into `main` after a successful distribution.

### 3. Build Verification
Always run a full build before packaging to catch any TypeScript or compilation errors:
```bash
# From workspace root
pnpm -r build
```

### 4. Packaging and Publishing
To package the app and prepare a draft release on GitHub:
```bash
# Navigate to the mac-player app
cd apps/mac-player

# Build and distribute
npm run dist
```
*Note: `electron-builder` will create a draft release on GitHub with the packaged files (.dmg, .zip, latest-mac.yml).*

## Post-Release
1. Go to the [GitHub Releases](https://github.com/BIGTROUPER/vibba/releases) page.
2. Find the draft release created by the build process.
3. Edit the release, add release notes, and click **Publish release**.
4. The auto-updater in existing app installs will detect the new version within minutes of publishing.

## Auto-Update Verification
Once published, the app will:
1. Check for updates on startup.
2. Show a subtle banner: "Downloading update...".
3. Once downloaded, show: "Update ready to install [Restart & Update]".

## Offline Considerations
- **Build Requirements**: Packaging (`npm run dist`) requires an active internet connection to download Electron binaries and verify dependencies.
- **Update Checks**: The app is configured to handle offline states gracefully. If no connection is found, it will simply skip the update check until next launch or manual trigger.
- **GitHub Release**: Publishing can only happen when online. If your build fails with `ERR_ELECTRON_BUILDER_CANNOT_EXECUTE`, check your connectivity first.
