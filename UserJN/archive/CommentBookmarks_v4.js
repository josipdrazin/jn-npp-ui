(function() {
	
	UserJN.require("NPPUI.js");
	UserJN.require("langs.js");

	function getKeys(x) {
		var arr = [];
		for (var i in x) {
			arr.push(i);
		}
		return arr;
	}function getValues(x) {
		var arr = [];
		for (var i in x) {
			arr.push(x[i]);
		}
		return arr;
	}
	
	function Set(items) {
		this._items = [];
		this._map = {};
		if (items) {
			for (var i = 0; i < items.length; i++) {
				this.add(items[i]);
			}
		}
	}

	Set.prototype._key = function(val) {
		return (typeof val) + ":" + String(val);
	};

	Set.prototype.add = function(val) {
		var k = this._key(val);
		if (!this._map.hasOwnProperty(k)) {
			this._map[k] = true;
			this._items.push(val);
		}
		return this;
	};

	Set.prototype.has = function(val) {
		return this._map.hasOwnProperty(this._key(val));
	};

	Set.prototype.remove = function(val) {
		var k = this._key(val);
		if (!this._map.hasOwnProperty(k)) return false;
		delete this._map[k];
		for (var i = 0; i < this._items.length; i++) {
			if (this._items[i] === val) {
				this._items.splice(i, 1);
				break;
			}
		}
		return true;
	};

	// Filter using a predicate function: set.filter(function(item, index) { return ...; })
	Set.prototype.filter = function(predicate, ctx) {
		var out = new Set();
		for (var i = 0; i < this._items.length; i++) {
			if (predicate.call(ctx, this._items[i], i, this)) {
				out.add(this._items[i]);
			}
		}
		return out;
	};

	// Grep using a RegExp, substring, or predicate function
	Set.prototype.grep = function(pattern, invert) {
		var isRegex = (pattern instanceof RegExp);
		var isFn = (typeof pattern === "function");
		var query = (!isRegex && !isFn) ? String(pattern).toLowerCase() : "";

		return this.filter(function(item) {
			var matched = false;
			if (isFn) {
				matched = !!pattern(item);
			} else if (isRegex) {
				pattern.lastIndex = 0; // Reset stateful /g regexes
				matched = pattern.test(String(item));
			} else {
				matched = (String(item).toLowerCase().indexOf(query) !== -1);
			}
			return invert ? !matched : matched;
		});
	};

	Set.prototype.toArray = function() {
		return this._items.slice(0);
	};

	var CommentBookmarks = {
		name: "",
		COMMENT_REGEX: /(?:\/\/|<#|#|\/\*|--)\s*(BOOKMARK|SECTION):\s*((?:[^\r\n*#]|\*(?!\/)|#(?!>))*)/i,
		bookmarksList: [],
		sortAscending: true,
		panel: null,
		gridView: null,
		searchBox: null,
		listView: null,
		defaultView: [],
		_menus: [],
		runOnStartup: true,
		_sort_mode: "line",
		_popup_open: [false, false],
		showDecls: true,

 		jumpToLine: function (lineIndex) {
			var view = Editor.currentView;
			if (!view || lineIndex >= view.lines.count) return;
			var maxLine = view.lines.count - 1;
			view.line = 0;
			view.line = Math.min(maxLine, lineIndex + 35);
			view.line = lineIndex;
		},

		renderBookmarks: function(items) {
			var rows = [];
			if (items.length===0) {
				rows.push({
					line: 0,
					displayLine: "",
					tag: "",
					desc: "No special comments found."
				});
				this.defaultView[0].setData(rows);
				return;
			}
			
			for (var i = 0; i < items.length; i++) {
				var bm = items[i];
				rows.push({
					line: bm.line,			// kept 0-indexed for self.jumpToLine(bm.line)
					displayLine: bm.line + 1,	// shown 1-indexed in the "Line" column (and sorts numerically!)
					tag: "[" + bm.tag + "]",
					desc: bm.desc
				});
			}
			this.defaultView[0].setData(rows);
		},

		refreshBookmarks: function (forceRescan) {
			if (!this.gridView) return;
			this.searchBox.setValue("");
			
			
			/* if (forceRescan || this.bookmarksList.length === 0) {
				this.bookmarksList = [];
				var view = Editor.currentView;
				if (!view) return;
				var declRegex = this.showDecls ? NPPLangs.getDeclRegex(view) : null;
				var lineText = view.lines.get(i).text; alert(declRegex);

				var count = view.lines.count;
				for (var i = 0; i < count; i++) {
					var match = this.COMMENT_REGEX.exec(view.lines.get(i).text);
					if (match) {
						var tag = match[1].toUpperCase();
						var desc = (match[2] || "").replace(/^\s+|\s+$/g, "");
						this.bookmarksList.push({
							line: i,
							tag: tag,
							desc: desc,
							searchText: (tag + " line " + (i + 1) + " " + desc).toLowerCase()
						});alert(declRegex);
					} else if (declRegex) {
						var decl = NPPLangs.matchDeclaration(lineText, declRegex);
						if (decl) {
							this.bookmarksList.push({
								line: i,
								tag: decl.kind,
								desc: decl.name,
								searchText: (decl.kind + " line " + (i + 1) + " " + decl.name).toLowerCase()
							});
						}
					}
				}
			}  */
			if (forceRescan || this.bookmarksList.length === 0) {
				this.bookmarksList = [];
				var view = Editor.currentView;
				if (!view) return;
				var declRegex = this.showDecls ? NPPLangs.getDeclRegex(view) : null;

				var count = view.lines.count;
				for (var i = 0; i < count; i++) {
					var lineText = view.lines.get(i).text;
					var match = this.COMMENT_REGEX.exec(lineText);
					if (match) {
						var tag = match[1].toUpperCase();
						var desc = (match[2] || "").replace(/^\s+|\s+$/g, "");
						this.bookmarksList.push({
							line: i,
							tag: tag,
							desc: desc,
							searchText: (tag + " line " + (i + 1) + " " + desc).toLowerCase()
						});
					} else if (declRegex) {
						var decl = NPPLangs.matchDeclaration(lineText, declRegex);
						if (decl) {
							this.bookmarksList.push({
								line: i,
								tag: decl.kind,
								desc: decl.name,
								searchText: (decl.kind + " line " + (i + 1) + " " + decl.name).toLowerCase()
							});
						}
					}
				}
			}

			this.renderBookmarks(this.bookmarksList);
		},
 
		filterBookmarks: function () {
			var query = this.searchBox.getValue().replace(/^\s+|\s+$/g, "").toLowerCase();
			if (!query) {
				this.renderBookmarks(this.bookmarksList);
				return;
			}

			var words = query.split(/\s+/);
			var filtered = [];
			for (var i = 0; i < this.bookmarksList.length; i++) {
				var text = this.bookmarksList[i].searchText;
				var match = true;
				for (var w = 0; w < words.length; w++) {
					if (text.indexOf(words[w]) === -1) {
						match = false;
						break;
					}
				}
				if (match) filtered.push(this.bookmarksList[i]);
			}
			this.renderBookmarks(filtered);
		},

		setSortMode: function(mode) {
			this._sort_mode=mode;
			this.sortAscending=!this.sortAscending;
			NPPUI.sortBy(this.bookmarksList, mode, this.sortAscending);
			this.renderBookmarks(this.bookmarksList);
		},


		// Helper inside CommentBookmarks to detect comment prefix from current file extension
		getCommentPrefix: function() {
			var file = (Editor.currentView && Editor.currentView.files)
				? Editor.currentView.files[Editor.currentView.file]
				: "";
			var ext = file ? file.split(".").pop().toLowerCase() : "";
			var hashLangs = { py: 1, sh: 1, bash: 1, rb: 1, pl: 1, yaml: 1, yml: 1, ini: 1, conf: 1, ps1: 1, r: 1 };
			var semiLangs = { asm: 1, ahk: 1, lisp: 1, clj: 1 };
			var dashLangs = { sql: 1, lua: 1, hs: 1 };

			if (hashLangs[ext]) return "# ";
			if (semiLangs[ext]) return "; ";
			if (dashLangs[ext]) return "-- ";
			if (ext === "bat" || ext === "cmd") return "REM ";
			if (ext === "html" || ext === "xml") return "<!-- ";
			return "// ";
		},

		addBookmarkAtCursor: function(tag, customDesc) {
			var view = Editor.currentView;
			if (!view) return;

			var lineIdx = view.line;
			var lineObj = view.lines.get(lineIdx);
			var currentLineText = lineObj.text.replace(/^\s+|\s+$/g, "");
			var indent = (/^\s*/.exec(lineObj.text) || [""])[0];
			var desc = customDesc || currentLineText || "Bookmark";
			tag = tag || "TODO";
			var rawLine = indent + tag + ": " + desc;

			// 1. Insert the new line above the current line
			view.anchor = lineObj.start;
			view.pos = lineObj.start;
			view.selection = rawLine + "\r\n";

			// 2. Select the newly inserted line (excluding \r\n) and ask Notepad++ to comment it
			view.anchor = lineObj.start;
			view.pos = lineObj.start + rawLine.length;
			MenuCmds.EDIT_BLOCK_COMMENT_SET();

			// 3. Fallback if Notepad++ didn't comment it (e.g., file is set to "Normal Text")
			var updatedLine = view.lines.get(lineIdx).text.replace(/\r|\n/g, "");
			if (updatedLine === rawLine) {
				var prefix = this.getCommentPrefix();
				var suffix = (prefix === "<!-- ") ? " -->" : "";
				view.anchor = lineObj.start;
				view.pos = lineObj.start + rawLine.length;
				view.selection = indent + prefix + tag + ": " + desc + suffix;
			}

			this.refreshBookmarks(true);
		},

		addCustomSessionBookmark: function(tag, desc) {
			var view = Editor.currentView;
			if (!view) return;

			var lineIdx = view.line;
			var linePreview = view.lines.get(lineIdx).text.replace(/^\s+|\s+$/g, "");

			this.bookmarksList.push({
				line: lineIdx,
				tag: tag || "PIN",
				desc: desc || linePreview || ("Line " + (lineIdx + 1))
			});

			// Keep sorted by line number and refresh active GridView/ListView
			NPPUI.sortBy(this.bookmarksList, "line", true);
			this.renderBookmarks(this.bookmarksList);
		},

		toggleSidePanel: function () {
			if (this.panel && this.panel._doc.title === this.name) {
				this.panel.toggle();
				return;
			}

			var self = this;
			this.panel = new NPPUI.DockPanel({
				dockable: { name: "Comment Bookmarks", docking: "right" },
				css: ".bm-tag { font-size: 10px; color: #0066cc; font-weight: bold; }" +
				     ".bm-line { color: #666; font-weight: bold; display: block; }"
			});
			
			
			this.name = this.panel._doc.title;

			// Build & configure Toolbar + Views in one declarative call
			this.panel.Layout(
				"toolbar( searchBox@NPPUI.TextBox, searchBtn@NPPUI.IconButton, sortBtn@NPPUI.IconButton, refreshBtn@NPPUI.IconButton, prefsBtn@NPPUI.IconButton )@NPPUI.HBox / " +
				"views( gridView@NPPUI.GridView, listView@NPPUI.ListView )@NPPUI.VBox",
				{
					searchBox: {
						placeholder: "Search...",
						onkeyup: function() { self.filterBookmarks(); }
					},
					searchBtn: {
						icon: "icons/search-24x24.png",
						title: "Search",
						onclick: function() { self.filterBookmarks(); }
					},
					sortBtn: {
						icon: "icons/sort-24x24.png",
						title: "Sort",
						onclick: function(btn) { sortMenu.showBelow(btn); }
					},
					refreshBtn: {
						icon: "icons/refresh-24x24.png",
						title: "Refresh",
						onclick: function() { self.refreshBookmarks(true); }
					},
					prefsBtn: {
						icon: "icons/prefs-24x24.png",
						title: "Preferences",
						onclick: function(btn) { prefsMenu.showBelow(btn); }
					},
					gridView: {
						height: "260px",
						columns: { "Line": "displayLine", "Description": "desc", "Tag": "tag" },
						multiSelect: false,
						onSelect: function(sel) { if (sel.length > 0) self.jumpToLine(sel[0].line); },
						onSubmit: function(sel) { if (sel.length > 0) self.jumpToLine(sel[0].line); }
					},
					listView: {
						emptyText: "No special comments found.",
						onSelect: function(sel) { if (sel.length > 0) self.jumpToLine(sel[0].line); },
						hidden: true
					}
				}
			);

			this.searchBox = this.panel.searchBox;
			this.gridView = this.panel.gridView;
			this.listView = this.panel.listView;
			this.gridView._filterBox = this.searchBox;
			this.gridView._wrap._node.style.height = Math.max(80, this.panel._node.parentNode.clientHeight - this.panel.toolbar._node.offsetHeight - 16) + "px";
			this.defaultView = [this.gridView, this.listView];

			// Menus
			var sortMenu = new NPPUI.PopupMenu(this.panel);
			sortMenu.addRadioItem("Sort by Line Number", "bmSortKey", true, function() { self.setSortMode("line"); });
			sortMenu.addRadioItem("Sort by Tag", "bmSortKey", false, function() { self.setSortMode("tag"); });
			sortMenu.addRadioItem("Sort Alphabetically", "bmSortKey", false, function() { self.setSortMode("desc"); });
			self._menus.push(sortMenu);

			var toolCfg = UserJN.getToolConfig("bookmarks") || {};
			self.runOnStartup = !!toolCfg.startup;
			self.showDecls = (toolCfg.showDecls !== false);

			var prefsMenu = new NPPUI.PopupMenu(this.panel);
			prefsMenu.addCheckboxItem("Run on Startup", self.runOnStartup, function(isChecked) {
				self.runOnStartup = isChecked;
				UserJN.setToolConfig("bookmarks", { startup: isChecked });
			});
			prefsMenu.addCheckboxItem("Show Code Declarations", self.showDecls, function(isChecked) {
				self.showDecls = isChecked;
				UserJN.setToolConfig("bookmarks", { showDecls: isChecked });
				self.refreshBookmarks(true);
			});
			prefsMenu.addCheckboxItem("Use ListView", false, function() {
				self.defaultView[0].hide();
				self.defaultView.push(self.defaultView.shift());
				self.defaultView[0].show();
				self.renderBookmarks(self.bookmarksList);
			});
			prefsMenu.addItem("Rescan Current File", function() { self.refreshBookmarks(true); });
			prefsMenu.addItem("Clear Search", function() { self.searchBox.setValue(""); self.filterBookmarks(); });
			self._menus.push(prefsMenu);

			// Context Menus
			var defaultViewContextMenu = new NPPUI.PopupMenu(this.panel);
			defaultViewContextMenu.addItem("Add TODO at Cursor", function() { self.addBookmarkAtCursor("TODO"); });
			defaultViewContextMenu.addItem("Pin Cursor Line (No Edit)", function() { self.addCustomSessionBookmark("PIN"); });
			defaultViewContextMenu.addItem("Refresh", function() { self.refreshBookmarks(true); });

			this.defaultView[0].on("contextmenu", function(btn, e) {
				var evt = e || self.panel._doc.parentWindow.event;
				if (!evt) return false;
				if (evt.preventDefault) evt.preventDefault();
				evt.returnValue = false;
				if (evt.stopPropagation) evt.stopPropagation();
				evt.cancelBubble = true;

				var node = evt.srcElement || evt.target;
				while (node && node !== self.defaultView[0]._node && node.nodeType === 1) {
					var tag = node.tagName.toUpperCase();
					if (tag === "TH" || tag === "THEAD") {
						defaultViewContextMenu.hide();
						return false;
					}
					node = node.parentNode;
				}

				defaultViewContextMenu.showAt(evt);
				return false;
			});

			this.searchBox.on("contextmenu", function(btn, e) {
				var evt = e || self.panel._doc.parentWindow.event;
				if (evt) {
					if (evt.stopPropagation) evt.stopPropagation();
					evt.cancelBubble = true;
				}
			});


			this.refreshBookmarks(true);
		}
		
	};

	UserJN.registerTool("bookmarks", function() {
		CommentBookmarks.toggleSidePanel();
	});
	
	Editor.setListener({
		BUFFERACTIVATED: function () { if (CommentBookmarks.panel && (String(CommentBookmarks.panel._isVisible)==="true")) CommentBookmarks.refreshBookmarks(true); },
		FILESAVED: function () { if (CommentBookmarks.panel && (String(CommentBookmarks.panel._isVisible)==="true")) CommentBookmarks.refreshBookmarks(true); }
	});

	

})();