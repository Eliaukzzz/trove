package main

import (
	"bufio"
	"context"
	"crypto/sha256"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"syscall"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed index.html style.css locale.js renderer.js wails-bridge.js
var assets embed.FS

var coverName = regexp.MustCompile(`^[a-f0-9]{32}\.(jpg|png|webp|avif)$`)

const createNoWindow = 0x08000000

type request struct {
	ID     uint64            `json:"id"`
	Action string            `json:"action"`
	Args   []json.RawMessage `json:"args"`
}

type response struct {
	ID      uint64          `json:"id"`
	Result  json.RawMessage `json:"result"`
	Error   string          `json:"error"`
	Event   string          `json:"event"`
	Payload json.RawMessage `json:"payload"`
}

type App struct {
	ctx     context.Context
	dir     string
	library string
	data    string
	cmd     *exec.Cmd
	input   io.WriteCloser
	mu      sync.Mutex
	next    uint64
	pending map[uint64]chan response
	failure string
}

func (a *App) fail(detail string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.failure == "" {
		a.failure = detail
	}
	for id, result := range a.pending {
		result <- response{Error: a.failure}
		delete(a.pending, id)
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	node, err := exec.LookPath("node.exe")
	if err != nil {
		node = filepath.Join(os.Getenv("ProgramFiles"), "nodejs", "node.exe")
		if _, err := os.Stat(node); err != nil {
			a.fail("找不到 Node.js。Trove 需要 Node.js 22.13 或更高版本。")
			return
		}
	}
	cmd := exec.Command(node, "--disable-warning=ExperimentalWarning", filepath.Join(a.dir, "worker.cjs"))
	cmd.Dir = a.dir
	cmd.Env = append(os.Environ(), "TROVE_LIBRARY_ROOT="+a.library, "TROVE_DATA_DIR="+a.data,
		"BUTTER_LIBRARY_ROOT="+a.library, "BUTTER_DATA_DIR="+a.data)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: createNoWindow}
	input, err := cmd.StdinPipe()
	if err != nil {
		a.fail(err.Error())
		return
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		input.Close()
		a.fail(err.Error())
		return
	}
	if err := cmd.Start(); err != nil {
		input.Close()
		output.Close()
		a.fail("无法启动游戏库服务。 " + err.Error())
		return
	}
	a.mu.Lock()
	a.cmd, a.input = cmd, input
	a.mu.Unlock()
	go a.readResponses(output)
}

func (a *App) readResponses(output io.Reader) {
	scan := bufio.NewScanner(output)
	scan.Buffer(make([]byte, 64*1024), 32*1024*1024)
	for scan.Scan() {
		var reply response
		if err := json.Unmarshal(scan.Bytes(), &reply); err != nil {
			continue
		}
		switch reply.Event {
		case "worker-error":
			var detail string
			json.Unmarshal(reply.Payload, &detail)
			a.fail(detail)
		case "metadata-progress", "catalog-progress":
			runtime.EventsEmit(a.ctx, reply.Event, reply.Payload)
		}
		if reply.ID != 0 {
			a.mu.Lock()
			if result := a.pending[reply.ID]; result != nil {
				result <- reply
				delete(a.pending, reply.ID)
			}
			a.mu.Unlock()
		}
	}
	a.fail("游戏库服务已退出。请重新打开 Trove。")
	if scan.Err() != nil && a.cmd.Process != nil {
		a.cmd.Process.Kill()
	}
	a.cmd.Wait()
}

func (a *App) Call(action string, args []json.RawMessage) (json.RawMessage, error) {
	a.mu.Lock()
	if a.failure != "" || a.input == nil {
		reason := a.failure
		a.mu.Unlock()
		if reason == "" {
			reason = "游戏库服务正在启动。"
		}
		return nil, errors.New(reason)
	}
	a.next++
	id := a.next
	result := make(chan response, 1)
	a.pending[id] = result
	err := json.NewEncoder(a.input).Encode(request{ID: id, Action: action, Args: args})
	if err != nil {
		delete(a.pending, id)
	}
	a.mu.Unlock()
	if err != nil {
		return nil, err
	}
	reply := <-result
	if reply.Error != "" {
		return nil, errors.New(reply.Error)
	}
	return reply.Result, nil
}

func (a *App) Pick(kind, start, language string) ([]string, error) {
	dir := a.library
	if start != "" {
		if !filepath.IsAbs(start) {
			start = filepath.Join(a.library, start)
		}
		if info, err := os.Stat(start); err == nil {
			dir = start
			if !info.IsDir() {
				dir = filepath.Dir(start)
			}
		}
	}
	fileTitle, folderTitle, supported, allFiles := "Select launch files or shortcuts", "Select folder", "Launch files and shortcuts", "All files"
	if language == "zh-CN" {
		fileTitle, folderTitle, supported, allFiles = "选取启动文件或快捷方式", "选取文件夹", "游戏与工具入口", "所有文件"
	}
	dialog := runtime.OpenDialogOptions{DefaultDirectory: dir, Title: fileTitle}
	var selected string
	var err error
	switch kind {
	case "folder":
		dialog.Title = folderTitle
		selected, err = runtime.OpenDirectoryDialog(a.ctx, dialog)
	case "file", "bulk", "save":
		if kind != "save" {
			dialog.Filters = []runtime.FileFilter{
				{DisplayName: supported, Pattern: "*.exe;*.lnk;*.bat;*.cmd;*.url;*.html;*.htm;*.apk;*.zip;*.7z;*.rar;*.iso"},
				{DisplayName: allFiles, Pattern: "*.*"},
			}
		}
		if kind == "bulk" {
			return runtime.OpenMultipleFilesDialog(a.ctx, dialog)
		}
		selected, err = runtime.OpenFileDialog(a.ctx, dialog)
	default:
		return nil, errors.New("未知的文件选择类型。")
	}
	if selected == "" {
		return []string{}, err
	}
	return []string{selected}, err
}

func (a *App) NativeTheme(mode string) {
	switch mode {
	case "light":
		runtime.WindowSetLightTheme(a.ctx)
	case "dark":
		runtime.WindowSetDarkTheme(a.ctx)
	default:
		runtime.WindowSetSystemDefaultTheme(a.ctx)
	}
}

func (a *App) shutdown(context.Context) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.input != nil {
		a.input.Close()
	}
	if a.cmd != nil && a.cmd.Process != nil {
		a.cmd.Process.Kill()
	}
}

func (a *App) serveCover(w http.ResponseWriter, r *http.Request) {
	name, valid := strings.CutPrefix(r.URL.Path, "/covers/")
	if !valid || !coverName.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=86400")
	if strings.HasSuffix(name, ".avif") {
		w.Header().Set("Content-Type", "image/avif")
	}
	http.ServeFile(w, r, filepath.Join(a.data, "covers", name))
}

func location(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		if absolute, err := filepath.Abs(value); err == nil {
			return absolute
		}
	}
	return fallback
}

func main() {
	exe, err := os.Executable()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return
	}
	dir := filepath.Dir(exe)
	a := &App{dir: dir, library: location("TROVE_LIBRARY_ROOT", location("BUTTER_LIBRARY_ROOT", filepath.Dir(dir))),
		data: location("TROVE_DATA_DIR", location("BUTTER_DATA_DIR", filepath.Join(dir, "data"))), pending: make(map[uint64]chan response)}
	fingerprint := sha256.Sum256([]byte(strings.ToLower(a.data)))
	err = wails.Run(&options.App{
		Title: "Trove", Width: 1380, Height: 900, MinWidth: 780, MinHeight: 620,
		BackgroundColour: options.NewRGB(245, 249, 255),
		AssetServer:      &assetserver.Options{Assets: assets, Handler: http.HandlerFunc(a.serveCover)},
		DragAndDrop:      &options.DragAndDrop{EnableFileDrop: true},
		Windows:          &windows.Options{Theme: windows.SystemDefault, WebviewUserDataPath: filepath.Join(a.data, "webview")},
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId: fmt.Sprintf("Trove.DesktopLibrary.%x", fingerprint[:12]),
			OnSecondInstanceLaunch: func(second options.SecondInstanceData) {
				runtime.WindowUnminimise(a.ctx)
				runtime.WindowShow(a.ctx)
				if !strings.EqualFold(second.WorkingDirectory, a.dir) {
					runtime.EventsEmit(a.ctx, "workspace-busy", "请先关闭当前窗口，再打开另一个使用同一游戏库的工具。")
				}
			},
		},
		OnStartup: a.startup, OnShutdown: a.shutdown, Bind: []interface{}{a},
	})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
	}
}
