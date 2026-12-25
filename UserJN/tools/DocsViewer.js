/*  Visit my other projects on github  */
/* https://github.com/josipdrazin/html-slideshow-builder */
/* https://github.com/josipdrazin/npp-edge-dock */
/* https://github.com/josipdrazin/jn-npp-ui */
/* https://github.com/josipdrazin/npui-json-inspector */
/* https://github.com/josipdrazin/npui-outliner-ext */

(function() {
	UserJN.require("NPPUI.js");

	var _fso = (typeof fso !== "undefined" && fso) ? fso : new ActiveXObject("Scripting.FileSystemObject");

	var DocsViewer = {
		currentFolder: null,
		panel: null,
		searchBox: null,
		listView: null,
		webFrame: null,
		docsRootDir: _fso.BuildPath(UserJN.baseDir, "docs"),
		rootFolders: [],
		compilerScript: _fso.BuildPath(UserJN.baseDir, "scripts\\compile_docs.py"),
		pages: [],
		folderDocs: {},
		folderCssCache: {},

		ensureDirs: function() {
			if (!_fso.FolderExists(this.docsRootDir)) _fso.CreateFolder(this.docsRootDir);
			var scriptsDir = _fso.BuildPath(UserJN.baseDir, "scripts");
			if (!_fso.FolderExists(scriptsDir)) _fso.CreateFolder(scriptsDir);
		},

		readUtf8: function(fullPath) {
			if (!_fso.FileExists(fullPath)) return "";
			try {
				var stream = new ActiveXObject("ADODB.Stream");
				stream.Type = 2;
				stream.Charset = "utf-8";
				stream.Open();
				stream.LoadFromFile(fullPath);
				var text = stream.ReadText(-1);
				stream.Close();
				return text;
			} catch (e) {
				return "";
			}
		},

		runPythonCompiler: function(folderPath) {
			if (!_fso.FileExists(this.compilerScript)) {
				alert("Missing compiler script:\n" + this.compilerScript);
				return false;
			}
			var shell = new ActiveXObject("WScript.Shell");
			var cmd = 'python "' + this.compilerScript + '" "' + folderPath + '"';
			// 0 = hidden window, true = wait until compilation completes
			var exitCode = shell.Run(cmd, 0, true);
			return (exitCode === 0);
		},

		showRootFolders: function() {
			this.ensureDirs();
			this.currentFolder = null;
			this.pages = [];
			this.rootFolders = [];

			var root = _fso.GetFolder(this.docsRootDir);
			var subFolders = new Enumerator(root.SubFolders);
			for (; !subFolders.atEnd(); subFolders.moveNext()) {
				var sf = subFolders.item();
				var hasIndex = _fso.FileExists(_fso.BuildPath(sf.Path, "compiled_index.json"));
				this.rootFolders.push({
					name: sf.Name,
					path: sf.Path,
					compiled: hasIndex,
					searchText: sf.Name.toLowerCase()
				});
			}

			this.rootFolders.sort(function(a, b) {
				return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
			});

			this.searchBox.setValue("");
			this.renderRootFolders(this.rootFolders);
		},

		renderRootFolders: function(folders) {
			var self = this;
			this.listView.clear();

			if (folders.length === 0) {
				this.listView.showEmpty();
				return;
			}

			for (var i = 0; i < folders.length; i++) {
				(function(folderObj) {
					self.listView.addItem(function(row) {
						new NPPUI.Label(row, "[Folder] " + folderObj.name + "\n", "doc-title");
						new NPPUI.Label(row, folderObj.compiled ? "Compiled index ready" : "Click to compile & browse", "doc-path");
					}).on("click", function() {
						self.openDocFolder(folderObj, false);
					});
				})(folders[i]);
			}
		},

		openDocFolder: function(folderObj, forceRecompile) {
			 this.currentFolder = folderObj;
			this.searchBox.setValue("");

			var indexPath = _fso.BuildPath(folderObj.path, "compiled_index.json");
			var cssPath   = _fso.BuildPath(folderObj.path, "compiled_styles.css");

			if (forceRecompile || !_fso.FileExists(indexPath)) {
				this.listView.clear();
				this.listView.addItem(function(row) {
					new NPPUI.Label(row, "Compiling " + folderObj.name + "...", "doc-title");
				});
				this.runPythonCompiler(folderObj.path);
				delete this.folderDocs[folderObj.path];
				delete this.folderCssCache[folderObj.path];
			}

			if (!this.folderDocs[folderObj.path]) {
				this.folderDocs[folderObj.path] = UserJN.readJson(indexPath, []);
			}
			if (!this.folderCssCache.hasOwnProperty(folderObj.path)) {
				this.folderCssCache[folderObj.path] = this.readUtf8(cssPath);
			}

			this.pages = this.folderDocs[folderObj.path];
			this.renderPages(this.pages); 
		},

		renderPages: function(items) {
			var self = this;
			this.listView.clear();

			if (this.currentFolder) {
				this.listView.addItem(function(row) {
					new NPPUI.Label(row, "<- All Doc Sources (" + self.currentFolder.name + " - " + self.pages.length + " pages)", "doc-back");
				}).on("click", function() {
					self.showRootFolders();
				});
			}

			if (items.length === 0) {
				this.listView.addItem(function(row) {
					new NPPUI.Label(row, "No matching pages found.", "doc-path");
				});
				return;
			}

			var compiledCss = this.currentFolder ? (this.folderCssCache[this.currentFolder.path] || "") : "";

			for (var i = 0; i < items.length; i++) {
				(function(page) {
					self.listView.addItem(function(row) {
						new NPPUI.Label(row, page.title + "\n", "doc-title");
						new NPPUI.Label(row, page.relPath, "doc-path");
					}).on("click", function() {
						self.webFrame.loadFile(page.fullPath, compiledCss);
					});
				})(items[i]);
			}
		},

		reindexDocs: function() {
			if (this.currentFolder) {
				this.openDocFolder(this.currentFolder, true);
			} else {
				this.showRootFolders();
			}
		},

		filterPages: function() {
			var q = this.searchBox.getValue().replace(/^\s+|\s+$/g, "").toLowerCase();

			if (!this.currentFolder) {
				if (!q) {
					this.renderRootFolders(this.rootFolders);
					return;
				}
				var matchedFolders = [];
				for (var f = 0; f < this.rootFolders.length; f++) {
					if (this.rootFolders[f].searchText.indexOf(q) !== -1) {
						matchedFolders.push(this.rootFolders[f]);
					}
				}
				this.renderRootFolders(matchedFolders);
				return;
			}

			if (!q) {
				this.renderPages(this.pages);
				return;
			}
			var words = q.split(/\s+/);
			var filtered = [];
			for (var i = 0; i < this.pages.length; i++) {
				var text = this.pages[i].searchText;
				var ok = true;
				for (var w = 0; w < words.length; w++) {
					if (text.indexOf(words[w]) === -1) { ok = false; break; }
				}
				if (ok) filtered.push(this.pages[i]);
			}
			this.renderPages(filtered);
		},

		toggleViewer: function() {
			if (this.panel) {
				this.panel.toggle();
				return;
			}

			var self = this;
			this.panel = new NPPUI.DockPanel({
				dockable: { name: "Offline Docs Viewer", docking: "bottom" },
				css: ".doc-title { font-weight: bold; color: #222; display: block; }" +
				     ".doc-path { font-size: 10px; color: #777; }" +
				     ".doc-back { font-weight: bold; color: #0066cc; display: block; }"
			});

			var toolbar = new NPPUI.HBox(this.panel);
			this.searchBox = new NPPUI.TextBox(toolbar, "Search compiled docs (title, path, or body)...").on("keyup", function() {
				self.filterPages();
			});

			new NPPUI.IconButton(toolbar, "icons/refresh-24x24.png", "Re-compile Current Folder").on("click", function() {
				self.reindexDocs();
			});

			var split = new NPPUI.SplitPane(this.panel);
			this.listView = new NPPUI.ListView(split.left, "No doc folders found in jN\\docs.");
			this.webFrame = new NPPUI.WebFrame(split.right);

			if (this.webFrame.onSearch) {
				this.webFrame.onSearch(function(query) {
					self.searchBox.setValue(query);
					self.filterPages();
				});
			}

			this.showRootFolders();
		}

	};

	UserJN.registerTool("docs", function() {
		DocsViewer.toggleViewer();
	});
})();
