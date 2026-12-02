# Trove

[English](README.md) · **简体中文**

面向 Windows 的本地游戏与工具库。把散落在不同目录里的游戏、启动脚本和快捷方式收进同一个界面，按封面浏览，找到后直接启动。

[快速开始](#快速开始) · [日常使用](#日常使用) · [数据与备份](#数据与备份) · [展示作品与封面来源](docs/showcase.md)

![Trove 深色主题。首页展示 CLANNAD 和另外五部全年龄视觉小说](docs/library-dark.jpg)

[查看浅色主题](docs/library-light.jpg)。两张图都在英文界面中实拍，用了独立展示库和官方 Steam 商店封面。

## Trove 能做什么

| 功能 | 使用方式 |
| --- | --- |
| **快速入库** | 拖入文件或文件夹、从选择器多选，也可以粘贴路径。导入预览可以逐项勾选。 |
| **整理与查找** | 用分类、收藏和搜索管理游戏与工具。可以组合制作方、标签来源和多个标签，也可从详情点标签筛选。 |
| **按需浏览** | 在网格和列表之间切换，按名称、加入时间、最近启动或发行日期排序。 |
| **补齐资料** | 从 Steam、DLsite 或 VNDB 查找作品资料。设置中的「更新标签」可补充商店、2DFan、GGBases 和 VNDB 标签。 |
| **启动游戏和工具** | 从卡片或详情启动，可编辑启动文件、工作目录和参数。 |
| **界面语言与外观** | 支持英语、简体中文和跟随系统。浅色、深色和跟随系统外观可独立设置。 |

## 快速开始

准备 Windows、[WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)、Node.js 22.13 或更新版本，以及 [Go](https://go.dev/dl/)（版本见 [go.mod](go.mod)）。以下命令可在 PowerShell 中运行。

```powershell
git clone https://github.com/Eliaukzzz/trove.git
cd trove
npm.cmd ci
go build -tags desktop,production -ldflags '-H windowsgui' -o Trove.exe ./cmd/trove
.\Trove.exe
```

将构建好的 `Trove.exe` 放在项目根目录，与 `backend/` 和 `node_modules/` 同级。首次打开后，按 **Ctrl+I** 导入一个已安装游戏的文件夹或启动文件。

## 日常使用

1. **导入并核对入口。** 拖入游戏文件夹或按 **Ctrl+I** 打开快捷导入。Trove 默认收录到 `Games/<分类>/`，并识别可能的启动文件。取消勾选「搬入分类目录」可从原位置登记。发现同名作品或目录编号相符时，在导入预览选要保留的版本。替换时，库内单独存放的旧版游戏会备份到库根目录的 `.trove-replaced/`。Windows 快捷方式使用自身的参数和工作目录。
2. **补全作品资料。** 在详情点「刮削资料」，按名称、来源链接或作品编号查询，确认版本后应用。批量查找入口在「待补资料」，标签更新入口在设置。
3. **找到下一部想玩的作品。** 按 **Ctrl+K** 搜索名称、制作方或版本。用制作方和标签缩小范围，多选标签时条目需同时符合所选标签。点卡片上的启动按钮，最近启动时间会更新。
4. **切换界面语言。** 在「设置 → 语言」里选择英语、简体中文或跟随系统。默认跟随 Windows，切换立即生效，重启后保留。

游戏优先显示与界面语言对应的作品名。简体中文可用已发布的繁体译名补充，缺译时显示原名。导入名称和罗马字别名仍可用于搜索。已有游戏可通过 **设置 → 作品名称 → 更新作品名称** 补充多语言标题。

在「刮削资料」里粘贴 DLsite 商品链接或 RJ、VJ 编号，Trove 会自动识别来源并读取公开商品资料，支持 AI 生成分区。

已识别的同义标签共用一个筛选项。Trove 优先显示对应界面语言的译名，缺少译名时保留来源写法。打开应用时每隔七天自动检查一次，也可以在「设置 → 标签译表 → 更新译表」立即检查。 [标签来源和翻译规则](docs/tag-sources.md)

## 游戏库目录

若目录已经按下方结构分类，Trove 可扫描现有目录。库根目录默认是应用文件夹的上一级，也可以在启动前设置 `TROVE_LIBRARY_ROOT`。

```text
Library/
├── Games/
│   └── Visual Novels/
│       └── A Game/
└── Tools/
    └── A Utility/
```

## 数据与备份

默认数据目录为应用旁的 `data/`。其中 `library.sqlite` 保存条目、收藏、启动记录和显示偏好，`covers/` 保存封面缓存。关掉 Trove 后可以备份数据目录。用 `TROVE_DATA_DIR` 可指定其他位置，库外导入的条目保留绝对路径。在线刮削需要网络，已缓存的资料和封面可以离线查看。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [`cmd/trove/`](cmd/trove/) | Wails 桌面入口、系统文件选择器和 Node.js 进程桥接。 |
| [`frontend/`](frontend/) | 内嵌到桌面程序的页面、样式、翻译和 JavaScript。 |
| [`backend/`](backend/) | Node.js 工作进程、SQLite 索引、游戏启动、作品资料和标签。 |
| [`scripts/`](scripts/) | `npm run scrape` 和 `npm run catalog` 对应的维护脚本。 |
| [`docs/`](docs/) | 软件预览和封面来源。 |

问题或建议可以发到 [GitHub Issues](https://github.com/Eliaukzzz/trove/issues)。
