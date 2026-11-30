# Trove

Trove is a Windows desktop library for organizing and launching local games and utilities. It uses Wails, WebView2, and SQLite.

![Trove in dark mode with six fictional games](docs/library-dark.jpg)

[Light-mode preview](docs/library-light.jpg) · [Original demo cover art](docs/cover-art.jpg)

## Features

- Import folders, executables, and shortcuts by file picker, drag and drop, or pasted path.
- Organize entries with categories and favorites. Switch between grid and list views.
- Search the library and filter by developer, tags, and tag source. Sort by title, date added, last played, or release date.
- Fetch metadata on demand. Compatible sources include Steam, DLsite, VNDB, 2DFan, and GGBases.
- Choose light, dark, or system appearance. The library and cached covers work offline.

## Build and run

Use Windows 10 or 11 with [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), [Go](https://go.dev/dl/) as specified in [go.mod](go.mod), and [Node.js](https://nodejs.org/) 22.13 or later.

```powershell
npm.cmd ci
go build -tags desktop,production -ldflags '-H windowsgui' -o Trove.exe .
.\Trove.exe
```

Keep the built executable alongside the Node.js source and installed dependencies. Use **Ctrl+I** to import and **Ctrl+K** to search. Trove can also scan a collection organized as `01-游戏/<category>/<game>` and `04-工具/<tool>` under the library root.

By default the library root is the parent of the application folder. Use `TROVE_LIBRARY_ROOT` to choose another root. Use `TROVE_DATA_DIR` to choose a data directory. The default is `data` next to the executable.

## Data and previews

The screenshots show a separate demo library with fictional titles, studios, and original AI-generated cover illustrations. See [the showcase notes](docs/showcase.md).

Commits contain source code and demo images. SQLite databases, scraped covers, Windows shortcuts, and machine-specific settings live locally.
