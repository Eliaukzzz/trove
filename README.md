# Trove

**English** · [Chinese](README.zh-CN.md)

Trove is a Windows desktop library for the games and tools you already have. Browse by cover, find the right edition, and launch it from one place.

[Quick start](#quick-start) · [Using Trove](#using-trove) · [Data and backups](#data-and-backups) · [Preview credits](docs/showcase.md)

![Trove in dark mode, featuring CLANNAD and five other Key visual novels](docs/library-dark.jpg)

[View the light theme](docs/library-light.jpg). Both screenshots show the English interface and use official Steam covers in a demo library.

## Features

| Feature | What you can do |
| --- | --- |
| **Quick import** | Drop folders or files, select several in the file picker, or paste a path. Review the proposed entries before importing. |
| **Search and organize** | Group entries by category, favorite games, and filter by developer, tag source, or multiple tags. Click a tag in an entry’s details to filter the library. |
| **Browse your way** | Switch between grid and list views. Sort by title, date added, last launch, or release date. |
| **Fill in metadata** | Look up a title or edition on Steam, DLsite, or VNDB. The tag updater also collects tags from 2DFan and GGBases. |
| **Launch games and tools** | Launch from a card or its details, or edit the executable, arguments, and working directory. |
| **Language and appearance** | Use English or Simplified Chinese, or follow Windows. Choose light, dark, or system appearance independently. |

## Quick start

On Windows, install the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), Node.js 22.13 or later, and the [Go version in `go.mod`](go.mod). Then run these commands in PowerShell.

```powershell
git clone https://github.com/Eliaukzzz/trove.git
cd trove
npm.cmd ci
go build -tags desktop,production -ldflags '-H windowsgui' -o Trove.exe ./cmd/trove
.\Trove.exe
```

Keep `Trove.exe` in the project root, alongside `backend/` and `node_modules/`. On first launch, press **Ctrl+I** and select an installed game’s folder or launch file.

## Using Trove

1. **Import and check the launch file.** Drag in a game folder or press **Ctrl+I**. Trove moves it into `Games/<category>/` by default and suggests a launch file. Clear **Move files into the library** to keep an entry at its original location. When a title or catalog ID matches, choose which version to keep in the preview. Replaced game folders managed by Trove are backed up in `.trove-replaced/` under the library root. Windows shortcuts use their own arguments and working directory.
2. **Look up an edition.** Open **Look up metadata** in the entry’s details. Search by title, source link, or ID, then check the edition before applying it. Use **Missing metadata** for batch lookup and **Update tags** in Settings to refresh tags.
3. **Find and launch a game.** Press **Ctrl+K** to search by title, developer, or version. An entry must match every selected tag when you select more than one. Launching from a card updates its last-launch time.
4. **Change the interface language.** In **Settings → Language**, choose **English**, **Simplified Chinese**, or **Follow system**. The default follows Windows. Changes apply immediately and are saved for the next launch.

Game titles use the interface language when a matching title is available. Simplified Chinese can also use a published Traditional Chinese title. Trove falls back to the original title, while imported names and romanized aliases remain searchable. **Settings → Game titles → Update game titles** fills in titles for games already in the library.

For DLsite, you can paste the product link or its RJ or VJ code into **Look up metadata**. Trove detects the source and reads the public product information, including for the AI sections.

Known tag aliases share a filter. Trove displays the best available label in the interface language and keeps the source wording when no translation is available. It checks for newer dictionaries every seven days when you open it. Use **Settings → Tag translations → Update translations** to check immediately. [Tag sources and translation rules](docs/tag-sources.md)

## Library folders

Trove can also scan an existing collection with this directory layout. The library root defaults to the parent of the application folder. Set `TROVE_LIBRARY_ROOT` before launching to use a different root.

```text
Library/
├── Games/
│   └── Visual Novels/
│       └── A Game/
└── Tools/
    └── A Utility/
```

## Data and backups

By default, Trove writes to `data/` next to the executable. `library.sqlite` stores entries, favorites, launch history, and preferences. `covers/` stores cached artwork. Close Trove before backing up the data directory. Set `TROVE_DATA_DIR` to choose another location. Entries kept outside the library root are stored with absolute paths.

Metadata lookup requires a network connection. Cached metadata and covers are available offline.

## Project layout

| Directory | Contents |
| --- | --- |
| [`cmd/trove/`](cmd/trove/) | Wails desktop entry point, native file dialogs, and the bridge to the Node.js worker. |
| [`frontend/`](frontend/) | HTML, styles, translations, and JavaScript embedded in the desktop executable. |
| [`backend/`](backend/) | Node.js worker, SQLite library, game launching, and metadata and tag providers. |
| [`scripts/`](scripts/) | Maintenance commands for `npm run scrape` and `npm run catalog`. |
| [`docs/`](docs/) | Screenshots and cover credits. |

Report bugs or suggest improvements in [GitHub Issues](https://github.com/Eliaukzzz/trove/issues).
