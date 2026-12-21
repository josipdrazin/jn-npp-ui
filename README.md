# jN Notepad++ UI Toolkit (`NPPUI` & `UserLoader`)

A lightweight, zero-dependency UI framework, symbolic 2D layout DSL, and modular tool loader for the **[jN (JavaScript for Notepad++)](https://github.com)** plugin.

Built around native Windows JScript (ECMA-262 ES3), MSHTML, and ActiveX—zero Node.js, zero external runtimes, and instant live reloading inside Notepad++.

---

## Key Features

* **Declarative 2D Layout DSL (`panel.Layout`):** Build nested horizontal (`|`), vertical (`/`), and grouped (`(...)`) docking panel UIs in a single readable line, binding named widget references directly onto your panel instance (`panel.searchBox`, `panel.grid`).
* **Reusable ES3 Widget Library (`NPPUI.js`):** Includes `DockPanel`, `HBox`, `VBox`, `TextBox`, `IconButton`, `Label`, `ListView`, `GridView` (live search filter, column sorting, multi-select), `PopupMenu` (radio/checkbox/context items), `SplitPane`, `WebFrame` (offline HTML/CSS/image bundler), and `SketchPad` (HTML5 canvas drawing with clipboard PNG export).
* **Modular Loader & Persistent Config (`UserLoader.js`):** `UserJN.require()` module caching, `UserJN.registerTool()` menu integration, and per-tool JSON settings stored in `config/tools.json`.
* **Language-Aware Code Scanner (`langs.js`):** Detects function/class/method declarations and finds exact closing braces (`{ ... }`) or indentation block boundaries across JS, Python, PowerShell, C/C++/C#, Java, PHP, SQL, Lua, Go, Rust, and more.
* **One-Click Installer (`setup.bat` / `setup.ps1`):** Automatically detects both portable and `%AppData%` Notepad++ installations and deploys all scripts, icons, and default configs into the exact `jN` directories.

---

## Repository Structure

```text
jn-npp-ui/
├── setup.bat                      # Double-click Windows installer wrapper
├── setup.ps1                      # Auto-detects portable & %AppData% Notepad++ installs
├── includes/
│   └── UserLoader.js              # Entry point -> Notepad++\plugins\jN\jN\includes
├── UserJN/
│   ├── config/
│   │   └── tools.json             # Default tool settings -> plugins\Config\jN\config
│   ├── core/
│   │   ├── NPPUI.js               # Widget toolkit & Layout DSL -> plugins\Config\jN\includes
│   │   └── langs.js               # Language regexes & block finder -> plugins\Config\jN\includes
│   ├── tools/
│   │   ├── CommentBookmarks4.js   # Modular bookmarks & block-action panel -> plugins\Config\jN\tools
│   │   ├── DocViewer.js           # Offline HTML documentation panel -> plugins\Config\jN\tools
│   │   └── SketchPad.js           # Quick canvas sketcher -> plugins\Config\jN\tools
│   ├── icons/                     # 24x24 toolbar PNG icons -> plugins\Config\jN\icons
│   ├── scripts/
│   │   └── compile_docs.py        # Compiles local docs for DocViewer -> plugins\Config\jN\scripts
│   └── archive/                   # Earlier iterations kept out of auto-load path
│       ├── CommentBookmarks_v1.js
│       └── CommentBookmarks_v2.js
├── LICENSE                        # MIT License
└── README.md
```

---

## Quick Start

### Prerequisites
* **Notepad++** with the **[jN Notepad++ Plugin](https://github.com)** installed.

### Automatic Installation (`setup.bat`)
1. Clone or download this repository.
2. Double-click **`setup.bat`** (or run `.\setup.ps1` in PowerShell).
   * Auto-detects portable (`doLocalConf.xml`) and standard `%AppData%\Notepad++` installations.
   * Copies `UserLoader.js`, `core/`, `tools/`, and `icons/` into the exact `jN` folders, and copies `tools.json` only if you don't already have one.
3. Restart **Notepad++**.

### Manual Installation
Copy the files into your Notepad++ directories:
* `includes/UserLoader.js` $\rightarrow$ `<Notepad++>\plugins\jN\jN\includes\`
* `UserJN/core/*` $\rightarrow$ `<jN_Config>\includes\`
* `UserJN/tools/*` $\rightarrow$ `<jN_Config>\tools\`
* `UserJN/icons/*` $\rightarrow$ `<jN_Config>\icons\`
* `UserJN/config/tools.json` $\rightarrow$ `<jN_Config>\config\`
* `UserJN/scripts/*` $\rightarrow$ `<jN_Config>\scripts\`

*(Where `<jN_Config>` is `<Notepad++>\plugins\Config\jN` for portable installs, or `%AppData%\Notepad++\plugins\Config\jN` for standard installs.)*

---

## Symbolic `Layout` DSL Syntax

Every container (`DockPanel`, `HBox`, `VBox`, `Widget`) inherits `.Layout(dsl, configMap)`:

| Symbol | Meaning | Example |
| :---: | :--- | :--- |
| **`/`** | Stack rows vertically (`VBox`) | `"toolbar / grid"` |
| **`\|`** | Split columns horizontally (`HBox`) | `"sidebar \| editor"` |
| **`name(...)`** | Named container with child widgets | `"toolbar( searchBox, btnSearch )"` |
| **`:size` / `::size`** | Width (`:`) or height (`::`) in `px` or `%` | `"searchBox:120px"`, `"toolbar::36px"` |
| **`@Type`** | Instantiate a specific `NPPUI` widget class | `"grid@NPPUI.GridView"` |

---

#### Compiling Local Documentation (`UserJN/scripts/`)
Two Python helper scripts are included to index local HTML folders (`compiled_index.json`) for `DocViewer.js`:

```bash
python UserJN/scripts/compile_docs.py path/to/docs/docs.example.org
python UserJN/scripts/compile_docs1.py path/to/docs/docs.example.org
```

---

### Minimal Example
```javascript
UserJN.require("NPPUI.js");

var panel = new NPPUI.DockPanel({
	dockable: { name: "My Tool", docking: "right" }
});

panel.Layout(
	"toolbar( searchBox@NPPUI.TextBox, btnRun@NPPUI.IconButton )@NPPUI.HBox / " +
	"grid@NPPUI.GridView",
	{
		searchBox: {
			placeholder: "Filter...",
			onkeyup: function() { panel.grid._applyFilter(); }
		},
		btnRun: {
			icon: "icons/refresh-24x24.png",
			title: "Refresh",
			onclick: function() { /* run action */ }
		},
		grid: {
			columns: [
				{ label: "Line", key: "line" },
				{ label: "Name", key: "name" }
			],
			multiSelect: true,
			onSelect: function(sel) { /* handle selection */ }
		}
	}
);
```

---

## Included Tools

* **Comment Bookmarks (`CommentBookmarks4.js`):**
  * Scans open files for special comment tags (`TODO`, `FIXME`, `NOTE`, `HACK`, `BUG`, `BOOKMARK`, `SECTION`) and language declarations (`function`, `class`, `def`, `fn`, etc.).
  * Highlights the active section as you move the cursor, supports live multi-word search, column sorting, manual session line pinning, and multi-select block operations (`Select`, `Copy`, `Cut`, `Delete` blocks in editor).
  * Includes earlier standalone iterations in `UserJN/archive/` (`CommentBookmarks_v1.js`, `CommentBookmarks_v2.js`) showing the evolution from raw MSHTML tables to the `Layout` DSL.
* **Offline Documentation Viewer (`DocViewer.js`):**
  * Uses `NPPUI.WebFrame` to render local HTML documentation folders inside Notepad++ with automatic relative CSS/image Base64 inlining and anchor navigation.
* **SketchPad (`SketchPad.js`):**
  * Embedded HTML5 `<canvas>` scratchpad (`Freehand`, `Line`, `Rectangle`, `Ellipse`, `Arrow`, `Eraser`, `Undo`/`Redo`) with one-click **Copy & Exit** to the Windows clipboard as a PNG bitmap.
* **`compile_docs.py` (Modern HTML5 / MDN Docs):** Downgrades modern HTML5 tags and CSS3/4 rules (`var(--...)`, `@layer`, `:is()`, CSS Grid/Flex) into MSHTML-compatible HTML4/CSS2.1 in place, saving backups of original files as `*.orig`.
* **`compile_docs1.py` (Sphinx / Pygame / Classic HTML Docs):** Non-destructive indexer that leaves original `.html` and `.css` files untouched and bundles styles into `compiled_styles.css`.

---

## Support
If my works helped you in any way, you can [support the project via Revolut](https://revolut.me/josipdrazin).

---

## License

Released under the **MIT License** — see [`LICENSE`](LICENSE) for details.
