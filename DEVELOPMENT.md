# Vibba Development Guide

## Architecture Overview

Vibba is built as a monorepo using Turborepo, with shared packages for core functionality and separate apps for each platform.

### Key Design Decisions

1. **Offline-First**: All data stored locally in SQLite, sync is optional
2. **Simple Sync**: Using Syncthing instead of building custom P2P (MVP simplicity)
3. **Metadata as JSON**: Export metadata to files for easy syncing
4. **Separation of Concerns**: Core logic separated from platform-specific code

## Package Architecture

### @vibba/db

Database layer using Drizzle ORM with SQLite.

**Key Files:**
- `schema.ts` - Database schema with all tables
- `client.ts` - Database client initialization
- `index.ts` - Exports for other packages

**Tables:**
- `songs` - Music file metadata
- `playlists` - User-created playlists
- `playlistItems` - Many-to-many relationship
- `playbackHistory` - What was played when
- `favorites` - Favorited songs
- `syncMetadata` - Sync tracking
- `devices` - Connected devices

### @vibba/core

Core business logic - platform agnostic.

**Key Files:**
- `scanner.ts` - Scans directories and extracts metadata using music-metadata
- `library.ts` - Library management (scanning, searching, querying)
- `playlist.ts` - Playlist CRUD operations
- `favorites.ts` - Favorites management
- `history.ts` - Playback history tracking

**Design Patterns:**
- Manager classes for each feature area
- Async/await throughout
- Database passed as dependency injection

### @vibba/sync

Syncthing integration layer.

**Key Files:**
- `syncthing.ts` - Export/import metadata to/from sync folder

**How Sync Works:**
1. Local changes → SQLite database
2. Export → JSON files in `~/.vibba/metadata/`
3. Syncthing syncs the metadata folder
4. Import → Other devices read JSON and update their database

**Conflict Resolution:**
- Last-write-wins based on timestamps
- Each device maintains its own playback history
- Playlists and favorites merge based on most recent update

### @vibba/ui (Coming Soon)

Shared React components for both platforms.

**Planned Components:**
- `<Player>` - Audio player controls
- `<SongList>` - Song list with virtual scrolling
- `<ProgressWave>` - Animated progress visualization
- `<PlaylistView>` - Playlist display
- `<NowPlaying>` - Now playing bar

## Mac Electron App

### Structure

```
apps/mac-player/
├── src/
│   ├── main.ts           # Electron main process
│   ├── preload.ts        # IPC bridge (contextBridge)
│   └── renderer/
│       ├── App.tsx       # Main React app
│       ├── main.tsx      # React entry point
│       └── index.css     # Global styles
├── index.html            # HTML shell
├── vite.config.ts        # Vite configuration
└── package.json
```

### Main Process (main.ts)

- Initializes SQLite database
- Creates manager instances (Library, Playlist, etc.)
- Handles IPC communication with renderer
- Manages Syncthing integration
- File system operations

### Renderer Process (App.tsx)

- React UI
- Calls Electron APIs via `window.vibba` (defined in preload.ts)
- Uses Howler.js for audio playback
- Manages player state

### IPC Communication

**Pattern:**
```typescript
// Main process
ipcMain.handle('get-songs', async () => {
  return await library.getAllSongs();
});

// Preload
contextBridge.exposeInMainWorld('vibba', {
  getSongs: () => ipcRenderer.invoke('get-songs'),
});

// Renderer
const songs = await window.vibba.getSongs();
```

## Adding New Features

### Example: Adding a "Recently Added" View

#### 1. Database (if needed)

No schema changes needed - we already have `createdAt` on songs.

#### 2. Core Logic

Add to `packages/core/src/library.ts`:

```typescript
async getRecentlyAdded(limit: number = 20) {
  return await this.db
    .select()
    .from(songs)
    .orderBy(desc(songs.createdAt))
    .limit(limit)
    .all();
}
```

#### 3. IPC Handler

Add to `apps/mac-player/src/main.ts`:

```typescript
ipcMain.handle('get-recently-added', async (_, limit?: number) => {
  if (!library) return [];
  return await library.getRecentlyAdded(limit);
});
```

#### 4. Preload Bridge

Add to `apps/mac-player/src/preload.ts`:

```typescript
export interface VibbaAPI {
  // ... existing methods
  getRecentlyAdded: (limit?: number) => Promise<any[]>;
}

contextBridge.exposeInMainWorld('vibba', {
  // ... existing methods
  getRecentlyAdded: (limit?: number) =>
    ipcRenderer.invoke('get-recently-added', limit),
});
```

#### 5. UI

Add to `apps/mac-player/src/renderer/App.tsx`:

```typescript
const [recentSongs, setRecentSongs] = useState<Song[]>([]);

useEffect(() => {
  loadRecentSongs();
}, []);

const loadRecentSongs = async () => {
  const recent = await window.vibba.getRecentlyAdded(20);
  setRecentSongs(recent);
};

// Then render in UI
<div>
  <h2>Recently Added</h2>
  {recentSongs.map(song => (
    <SongItem key={song.id} song={song} />
  ))}
</div>
```

## Testing Strategy

### Unit Tests (To Be Added)

- Test core logic in isolation
- Mock database calls
- Test scanner with sample files
- Test sync export/import

### Integration Tests (To Be Added)

- Test full scan → database → query flow
- Test sync export → import cycle
- Test playlist operations

### Manual Testing

Current approach for MVP:

1. Run app in dev mode
2. Select music directory
3. Scan library
4. Test playback
5. Test sync
6. Check SQLite database directly with DB Browser

## Performance Considerations

### Database

- SQLite with WAL mode for better concurrency
- Indexes on frequently queried fields (to be added)
- Batch inserts for scanning

### Scanning

- Process files in parallel (could be optimized)
- Skip unchanged files in incremental scan
- Extract only necessary metadata

### Sync

- Export only changed items (to be implemented)
- Use file watching instead of manual sync (to be implemented)
- Compress large metadata files (to be considered)

## Future Enhancements

### Phase 2: Android App

```
apps/android-player/
├── android/              # Native Android project
├── ios/                  # Not needed, but RN includes it
├── src/
│   ├── App.tsx          # Main RN app
│   ├── screens/         # Screen components
│   ├── components/      # RN components
│   └── services/        # Platform-specific services
└── package.json
```

**Challenges:**
- File system access on Android
- Background playback
- Syncthing integration on Android

### Phase 3: Advanced Features

- **Smart Playlists**: Auto-generated based on criteria
- **Lyrics**: Fetch and display synchronized lyrics
- **Visualizations**: Real-time audio visualizations
- **Social**: Share playlists with friends
- **Cloud Backup**: Optional S3/IPFS backup
- **Transcoding**: Convert formats on-the-fly

## Code Style

- **TypeScript**: Strict mode enabled
- **Async/Await**: Preferred over callbacks
- **Error Handling**: Try-catch blocks for async operations
- **Comments**: Document complex logic
- **Naming**: Descriptive names, camelCase for functions/variables

## Debugging

### Electron Main Process

```bash
# In main.ts, add:
console.log('Debug info:', variable);

# Or use Chrome DevTools
# Add --inspect flag when launching electron
```

### Electron Renderer

- Open DevTools in app (automatically in dev mode)
- Use React DevTools
- Console.log statements

### Database

```bash
# Use sqlite3 CLI
sqlite3 ~/.vibba/vibba.db

# Or use DB Browser for SQLite (GUI)
brew install --cask db-browser-for-sqlite
```

## Contributing

When contributing:

1. Create feature branch
2. Make changes
3. Test thoroughly
4. Update documentation
5. Submit PR with clear description

## Resources

- [Electron Docs](https://www.electronjs.org/docs)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Syncthing](https://docs.syncthing.net/)
- [music-metadata](https://github.com/Borewit/music-metadata)
- [Howler.js](https://howlerjs.com/)
- [React Native](https://reactnative.dev/) (for Phase 2)

## License

MIT - See LICENSE file
