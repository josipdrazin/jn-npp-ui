/*  Visit my other projects on github  */
/* https://github.com/josipdrazin/html-slideshow-builder */
/* https://github.com/josipdrazin/npp-edge-dock */
/* https://github.com/josipdrazin/jn-npp-ui */
/* https://github.com/josipdrazin/npui-json-inspector */
/* https://github.com/josipdrazin/npui-outliner-ext */

(function() {
	UserJN.require("NPPUI.js");
	UserJN.require("langs.js");

	var COMMENT_REGEX = /(?:\/\/|<#|#|\/\*|--)\s*(TODO|FIXME|NOTE|HACK|BUG|OPTIMIZE|REVIEW|BOOKMARK|SECTION):\s*((?:[^\r\n*#]|\*(?!\/)|#(?!>))*)/i;

	var panel = null;
	var ui = null;
	var bookmarksList = [];
	var sortMode = "line";
	var ascending = true;
	var runOnStartup = false;
	var showDecls = true;
	var lastActiveLine = -1;
	var customBookmarks = {};

	function init() {
		panel = new NPPUI.DockPanel({
			dockable: { name: "Comment Bookmarks", docking: "right" }
		});
		
		// 1. Build Layout FIRST (because Layout calls panel.clear())
		panel.Layout(
			"toolbar( searchBox@NPPUI.TextBox, btnSearch@NPPUI.IconButton, btnSort@NPPUI.IconButton, btnRefresh@NPPUI.IconButton, btnPrefs@NPPUI.IconButton )@NPPUI.HBox / " +
			"grid@NPPUI.GridView",
			{
				searchBox: {
					placeholder: "Search...",
					onkeyup: function() { ui.grid._applyFilter(); }
				},
				btnSearch: {
					icon: "icons/search-24x24.png",
					title: "Search",
					onclick: function() { ui.grid._applyFilter(); }
				},
				btnSort: {
					icon: "icons/sort-24x24.png",
					title: "Sort",
					onclick: function(btn) { sortMenu.showBelow(btn); }
				},
				btnRefresh: {
					icon: "icons/refresh-24x24.png",
					title: "Refresh",
					onclick: function() {
						ui.grid.sortBy(null);
						refreshBookmarks(true);
					}
				},
				btnPrefs: {
					icon: "icons/prefs-24x24.png",
					title: "Preferences",
					onclick: function(btn) { prefsMenu.showBelow(btn); }
				},
				grid: {
					height: Math.max(80, panel._node.parentNode.clientHeight - 64) + "px",
					columns: [
						{ label: "Line",        key: "displayLine", title: "Line Number" },
						{ label: "Description", key: "desc",        title: "Description" },
						{ label: "Tag",         key: "tag",         title: "Tag Name" }
					],
					multiSelect: true,
					onSelect: function(sel) { if (sel && sel.length > 0) jumpToLine(sel[0].line); },
					onSubmit: function(sel) { if (sel && sel.length > 0) jumpToLine(sel[0].line); },
					onSort: function(colKey) {
						var idx = (colKey === "tag") ? 1 : (colKey === "desc" ? 2 : 0);
						sortMenu.setRadio("bmSortKey", idx);
					}
				}
			}
		);

		var toolCfg = UserJN.getToolConfig("bookmarks2") || {};
		runOnStartup = !!toolCfg.startup;
		showDecls = (toolCfg.showDecls !== false);

		// 1. Popup Menus
		var sortMenu = new NPPUI.PopupMenu(panel._win);
		sortMenu.addRadioItem("Sort by Line Number", "bmSortKey", true, function() {
			ui.grid.sortBy("displayLine", ui.grid._sortCol === "displayLine" ? !ui.grid._sortAsc : true);
		});
		sortMenu.addRadioItem("Sort by Tag", "bmSortKey", false, function() {
			ui.grid.sortBy("tag", ui.grid._sortCol === "tag" ? !ui.grid._sortAsc : true);
		});
		sortMenu.addRadioItem("Sort Alphabetically", "bmSortKey", false, function() {
			ui.grid.sortBy("desc", ui.grid._sortCol === "desc" ? !ui.grid._sortAsc : true);
		});
		sortMenu.addItem("Reset Sort", function() {
			ui.grid.sortBy(null);
			sortMenu.setRadio("bmSortKey", 0);
			refreshBookmarks(false);
		});

		var prefsMenu = new NPPUI.PopupMenu(panel._win);
		prefsMenu.addCheckboxItem("Run on Startup", runOnStartup, function(isChecked) {
			runOnStartup = isChecked;
			UserJN.setToolConfig("bookmarks2", { startup: isChecked });
		});
		prefsMenu.addCheckboxItem("Show Code Declarations", showDecls, function(isChecked) {
			showDecls = isChecked;
			UserJN.setToolConfig("bookmarks2", { showDecls: isChecked });
			refreshBookmarks(true);
		});
		prefsMenu.addItem("Rescan Current File", function() { refreshBookmarks(true); });
		prefsMenu.addItem("Clear Search", function() {
			ui.searchBox.setValue("");
			ui.grid._applyFilter();
		});

		// Link searchBox to GridView's live filter
		panel.grid._filterBox = panel.searchBox;

		ui = {
			toolbar: panel.toolbar,
			searchBox: panel.searchBox,
			btnSearch: panel.btnSearch,
			btnSort: panel.btnSort,
			btnRefresh: panel.btnRefresh,
			btnPrefs: panel.btnPrefs,
			sortMenu: sortMenu,
			prefsMenu: prefsMenu,
			grid: panel.grid
		};

		// 3. Grid Context Menu (Pin / Unpin lines)
		var ctxMenu = new NPPUI.PopupMenu(panel._win);
		var ctxTargetLine = -1;

		ctxMenu.addItem("Pin Current Editor Line", function() { addPinBookmark(); });
		ctxMenu.addItem("Remove Pin on Selected Row", function() {
			if (ctxTargetLine >= 0) removePinBookmark(ctxTargetLine);
		});
		ctxMenu.addItem("Select Block in Editor", function() {
			var view = Editor.currentView;
			if (!view || ctxTargetLine < 0) return;
			var endIdx = NPPLangs.findBlockEnd(view, ctxTargetLine);
			view.anchor = view.lines.get(ctxTargetLine).start;
			view.pos = view.lines.get(endIdx).end;
		});
		ctxMenu.addItem("Clear All Pins in File", function() {
			customBookmarks[getDocKey()] = [];
			refreshBookmarks(true);
		});
		ctxMenu.addItem("Select Blocks in Editor", function() {
			actOnSelectedBlocks("select", ctxTargetLine);
		});
		ctxMenu.addItem("Copy Blocks in Editor", function() {
			actOnSelectedBlocks("copy", ctxTargetLine);
		});
		ctxMenu.addItem("Cut Blocks in Editor", function() {
			actOnSelectedBlocks("cut", ctxTargetLine);
		});
		ctxMenu.addItem("Delete Blocks in Editor", function() {
			actOnSelectedBlocks("delete", ctxTargetLine);
		});

		ui.grid._node.oncontextmenu = function(e) {
			e = e || panel._win.event;
			if (e.preventDefault) e.preventDefault();
			e.returnValue = false;

			ctxTargetLine = -1;
			var el = e.target || e.srcElement;
			while (el && el !== ui.grid._node) {
				if (el.tagName === "TR" && el.parentNode && el.parentNode.tagName === "TBODY") {
					var rowIdx = el.rowIndex - 1;
					var currentRows = ui.grid._filtered || bookmarksList;
					if (currentRows[rowIdx]) {
						ctxTargetLine = currentRows[rowIdx].line;
						// If right-clicked row isn't already part of a multi-selection, clear & select only it
						if (!ui.grid._selectedMap[rowIdx]) {
							ui.grid._selectedMap = {};
							ui.grid._selectedMap[rowIdx] = true;
							ui.grid._renderTable();
						}
					}
					break;
				}
				el = el.parentNode;
			}

			ctxMenu.showAt(e.clientX, e.clientY);
			return false;
		};

	}


	function sortObjectsByKey(arr, key, asc) {
		if (!arr || arr.length <= 1 || !key) return arr;
		var dir = (asc === false) ? -1 : 1;

		arr.sort(function(a, b) {
			var va = a ? a[key] : null;
			var vb = b ? b[key] : null;
			if (va === vb) return 0;
			if (va === null || va === undefined) return -1 * dir;
			if (vb === null || vb === undefined) return 1 * dir;

			var na = Number(va), nb = Number(vb);
			if (!isNaN(na) && !isNaN(nb) && String(va) !== "" && String(vb) !== "") {
				return (na < nb ? -1 : 1) * dir;
			}
			var sa = String(va).toLowerCase(), sb = String(vb).toLowerCase();
			return (sa < sb ? -1 : (sa > sb ? 1 : 0)) * dir;
		});
		return arr;
	}

	function renderGridHeaders(showArrow) {
		if (!ui || !ui.grid || !ui.grid._node) return;
		var table = ui.grid._node.getElementsByTagName("table")[0];
		if (!table) return;

		var labels = ["Line", "Description", "Tag"];
		var keys = ["line", "desc", "tag"];
		var ths = table.getElementsByTagName("th");
		var arrow = ascending ? " ▲" : " ▼";

		for (var i = 0; i < ths.length; i++) {
			if (showArrow && keys[i] === sortMode) {
				ths[i].innerHTML = labels[i] + arrow;
			} else {
				ths[i].innerHTML = labels[i];
			}
		}
	}

	function syncSortMenuRadio() {
		if (!ui || !ui.sortMenu || !ui.sortMenu._node) return;
		var radios = ui.sortMenu._node.getElementsByTagName("input");
		var menuKeys = ["line", "tag", "desc"];
		for (var r = 0; r < radios.length && r < menuKeys.length; r++) {
			radios[r].checked = (menuKeys[r] === sortMode);
		}
	}

	function sortAndRender(key, fromMenu) {
		if (sortMode === key) {
			ascending = !ascending;
		} else {
			sortMode = key;
			ascending = true;
		}

		sortObjectsByKey(bookmarksList, sortMode, ascending);
		if (!ui || !ui.grid) return;

		var currentData = ui.grid._filtered || ui.grid._data || bookmarksList;
		if (currentData !== bookmarksList) {
			sortObjectsByKey(currentData, sortMode, ascending);
		}

		ui.grid.setData(currentData);
		renderGridHeaders(true);

		if (!fromMenu) {
			syncSortMenuRadio();
		}

		lastActiveLine = -1;
		syncActiveBookmark();
	}

	function resetSort() {
		sortMode = "line";
		ascending = true;
		sortObjectsByKey(bookmarksList, sortMode, ascending);

		if (ui && ui.grid) {
			var currentData = ui.grid._filtered || ui.grid._data || bookmarksList;
			if (currentData !== bookmarksList) {
				sortObjectsByKey(currentData, sortMode, ascending);
			}
			ui.grid.setData(currentData);
			renderGridHeaders(false);
			syncSortMenuRadio();
		}

		lastActiveLine = -1;
		syncActiveBookmark();
	}

	function refreshBookmarks(forceRescan) {
		if (!panel || !ui) return;
		ui.searchBox.setValue("");

		if (forceRescan || bookmarksList.length === 0) {
			bookmarksList = [];
			var view = Editor.currentView;
			if (!view) return;
			var declRegex = showDecls ? NPPLangs.getDeclRegex(view) : null;

			var count = view.lines.count;
			for (var i = 0; i < count; i++) {
				var lineText = view.lines.get(i).text;
				var match = COMMENT_REGEX.exec(lineText);
				if (match) {
					var tag = match[1].toUpperCase();
					var desc = (match[2] || "").replace(/^\s+|\s+$/g, "");
					bookmarksList.push({
						line: i,
						endLine: i,
						displayLine: String(i + 1),
						tag: tag,
						desc: desc,
						searchText: (tag + " line " + (i + 1) + " " + desc).toLowerCase()
					});
				} else if (declRegex) {
					var decl = NPPLangs.matchDeclaration(lineText, declRegex);
					if (decl !== null && typeof decl === "object" && decl.kind) {
						var endIdx = NPPLangs.findBlockEnd(view, i);
						bookmarksList.push({
							line: i,
							endLine: endIdx,
							displayLine: (endIdx > i) ? ((i + 1) + "-" + (endIdx + 1)) : String(i + 1),
							tag: decl.kind,
							desc: decl.name || "",
							searchText: (decl.kind + " line " + (i + 1) + " " + (decl.name || "")).toLowerCase()
						});
					}
				}

			}
			// Merge manual PIN bookmarks for the current file
			var pins = customBookmarks[getDocKey()] || [];
			for (var p = 0; p < pins.length; p++) {
				if (pins[p].line < count) {
					bookmarksList.push(pins[p]);
				}
			}
		}

		sortObjectsByKey(bookmarksList, sortMode, ascending);
		ui.grid.setData(bookmarksList);
		renderGridHeaders(false);
		lastActiveLine = -1;
		syncActiveBookmark();
	}

	function jumpToLine(lineIndex) {
		var view = Editor.currentView;
		if (!view || lineIndex >= view.lines.count) return;

		var maxLine = view.lines.count - 1;
		view.line = 0;
		view.line = Math.min(maxLine, lineIndex + 35);
		view.line = lineIndex;
	}

	function getMergedSelectedRanges(fallbackLine) {
		var selected = ui && ui.grid ? ui.grid.getSelected() : [];
		if ((!selected || selected.length === 0) && typeof fallbackLine === "number" && fallbackLine >= 0) {
			var rows = ui.grid._filtered || bookmarksList;
			for (var k = 0; k < rows.length; k++) {
				if (rows[k].line === fallbackLine) {
					selected = [rows[k]];
					break;
				}
			}
		}
		if (!selected || selected.length === 0) return [];

		var ranges = [];
		for (var i = 0; i < selected.length; i++) {
			var s = selected[i].line;
			var e = (typeof selected[i].endLine === "number") ? selected[i].endLine : s;
			ranges.push({ start: s, end: e });
		}

		// Sort ascending by start line
		ranges.sort(function(a, b) { return a.start - b.start; });

		// Merge overlapping or adjacent ranges
		var merged = [ranges[0]];
		for (var j = 1; j < ranges.length; j++) {
			var prev = merged[merged.length - 1];
			if (ranges[j].start <= prev.end + 1) {
				if (ranges[j].end > prev.end) prev.end = ranges[j].end;
			} else {
				merged.push(ranges[j]);
			}
		}
		return merged;
	}

	function actOnSelectedBlocks(mode, fallbackLine) {
		var view = Editor.currentView;
		if (!view) return;

		var ranges = getMergedSelectedRanges(fallbackLine);
		if (ranges.length === 0) return;

		var maxLine = view.lines.count - 1;

		if (mode === "select") {
			// Select span from first selected block start to last selected block end
			var firstStart = view.lines.get(ranges[0].start).start;
			var lastEndLine = Math.min(maxLine, ranges[ranges.length - 1].end);
			var lastEnd = view.lines.get(lastEndLine).end;
			view.anchor = firstStart;
			view.pos = lastEnd;
			return;
		}

		if (mode === "copy" || mode === "cut") {
			var chunks = [];
			for (var i = 0; i < ranges.length; i++) {
				var sPos = view.lines.get(ranges[i].start).start;
				var eLine = Math.min(maxLine, ranges[i].end);
				var ePos = (eLine < maxLine) ? view.lines.get(eLine + 1).start : view.lines.get(eLine).end;
				view.anchor = sPos;
				view.pos = ePos;
				chunks.push(view.selection);
			}
			// Copy combined blocks to clipboard via a temporary selection or System.clipBoard
			if (typeof System !== "undefined" && System.clipBoard !== undefined) {
				System.clipBoard = chunks.join("\r\n");
			} else {
				// Fallback: select single range and run native Copy
				MenuCmds.EDIT_COPY();
			}
		}

		if (mode === "cut" || mode === "delete") {
			// Delete from bottom to top so earlier line indices never shift!
			for (var j = ranges.length - 1; j >= 0; j--) {
				var delStart = view.lines.get(ranges[j].start).start;
				var delEndLine = Math.min(maxLine, ranges[j].end);
				var delEnd = (delEndLine < maxLine) ? view.lines.get(delEndLine + 1).start : view.lines.get(delEndLine).end;
				view.anchor = delStart;
				view.pos = delEnd;
				view.selection = "";
			}
			refreshBookmarks(true);
		}
	}

	function syncActiveBookmark() {
		if (!panel || !ui || !panel._isVisible) return;
		var view = Editor.currentView;
		if (!view) return;

		var curLine = view.lines.current;
		var bestIdx = -1;
		var bestLine = -1;
		var bestSpan = 9999999;

		var rows = ui.grid._filtered || bookmarksList;
		for (var i = 0; i < rows.length; i++) {
			var sLine = rows[i].line;
			var eLine = (typeof rows[i].endLine === "number") ? rows[i].endLine : sLine;
			if (curLine >= sLine && curLine <= eLine) {
				var span = eLine - sLine;
				if (span <= bestSpan) {
					bestSpan = span;
					bestLine = sLine;
					bestIdx = i;
				}
			}
		}

		if (bestLine === lastActiveLine) return;
		lastActiveLine = bestLine;

		var tbody = ui.grid._wrap && ui.grid._wrap._node
			? ui.grid._wrap._node.getElementsByTagName("tbody")[0]
			: null;
		var trs = tbody ? tbody.getElementsByTagName("tr") : [];

		for (var j = 0; j < trs.length; j++) {
			if (j === bestIdx) {
				trs[j].style.backgroundColor = "#dbeafe";
				trs[j].style.fontWeight = "bold";
			} else {
				trs[j].style.backgroundColor = "";
				trs[j].style.fontWeight = "";
			}
		}
	}
	
	function getDocKey() {
		var view = Editor.currentView;
		return view ? (view.files ? view.files[view.file] : (view.fullName || "untitled")) : "untitled";
	}

	function addPinBookmark(lineIdx) {
		var view = Editor.currentView;
		if (!view) return;
		if (typeof lineIdx !== "number") lineIdx = view.lines.current;

		var key = getDocKey();
		if (!customBookmarks[key]) customBookmarks[key] = [];

		// Avoid duplicate PIN on the same line
		for (var i = 0; i < customBookmarks[key].length; i++) {
			if (customBookmarks[key][i].line === lineIdx) return;
		}

		var preview = view.lines.get(lineIdx).text.replace(/^\s+|\s+$/g, "");
		if (preview.length > 60) preview = preview.substring(0, 60) + "...";

		customBookmarks[key].push({
			line: lineIdx,
			displayLine: lineIdx + 1,
			tag: "PIN",
			desc: preview || "(Pinned line)",
			isCustom: true,
			searchText: ("pin line " + (lineIdx + 1) + " " + preview).toLowerCase()
		});

		refreshBookmarks(true);
	}

	function removePinBookmark(lineIdx) {
		var key = getDocKey();
		var list = customBookmarks[key];
		if (!list) return;

		for (var i = list.length - 1; i >= 0; i--) {
			if (list[i].line === lineIdx) {
				list.splice(i, 1);
			}
		}
		refreshBookmarks(true);
	}

	function toggleSidebar() {
		if (!panel) {
			init();
			refreshBookmarks(true);
			return;
		}
		panel.toggle();
		if (panel._isVisible) {
			refreshBookmarks(false);
		}
	}

	Editor.setListener({
		BUFFERACTIVATED: function() {
			if (panel && panel._isVisible) refreshBookmarks(true);
		},
		FILESAVED: function() {
			if (panel && panel._isVisible) refreshBookmarks(true);
		},
		UPDATEUI: function() {
			syncActiveBookmark();
		}
	});

	UserJN.registerTool("bookmarks", function() {
		toggleSidebar();
	});
})();
