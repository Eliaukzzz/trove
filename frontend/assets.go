package frontend

import "embed"

//go:embed index.html style.css locale.js tags.js renderer.js wails-bridge.js
var Assets embed.FS
