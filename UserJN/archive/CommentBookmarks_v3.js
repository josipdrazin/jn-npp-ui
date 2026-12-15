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
		panel.clear();

		var toolCfg = UserJN.getToolConfig("bookmarks") || {};
		runOnStartup = !!toolCfg.startup;
		showDecls = (toolCfg.showDecls !== false);

		// 1. Toolbar
		var toolbar = new NPPUI.HBox(panel);
		var searchBox = new NPPUI.TextBox(toolbar, "Search...");
		var btnSearch = new NPPUI.IconButton(toolbar, "icons/search-24x24.png", "Search");
		var btnSort = new NPPUI.IconButton(toolbar, "icons/sort-24x24.png", "Sort");
		var btnRefresh = new NPPUI.IconButton(toolbar, "icons/refresh-24x24.png", "Refresh");
		var btnPrefs = new NPPUI.IconButton(toolbar, "icons/prefs-24x24.png", "Preferences");

		// 2. Sort Menu (uses GridView's native sortBy)
		var sortMenu = new NPPUI.PopupMenu(panel._win);
		sortMenu.addRadioItem("Sort by Line Number", "bmSortKey", true, function() {
			grid.sortBy("displayLine", grid._sortCol === "displayLine" ? !grid._sortAsc : true);
		});
		sortMenu.addRadioItem("Sort by Tag", "bmSortKey", false, function() {
			grid.sortBy("tag", grid._sortCol === "tag" ? !grid._sortAsc : true);
		});
		sortMenu.addRadioItem("Sort Alphabetically", "bmSortKey", false, function() {
			grid.sortBy("desc", grid._sortCol === "desc" ? !grid._sortAsc : true);
		});
		sortMenu.addItem("Reset Sort", function() {
			grid.sortBy(null);
			sortMenu.setRadio("bmSortKey", 0);
			refreshBookmarks(false);
		});
		// 3. Izbornik za Preferences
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
			searchBox.setValue("");
			grid._applyFilter();
		});

		// 4. GridView (pass filterBox directly!)
		var grid = new NPPUI.GridView(panel, {
			filterBox: searchBox,
			height: Math.max(80, panel._node.parentNode.clientHeight - 64) + "px",
			columns: [
				{ label: "Line",        key: "displayLine", title: "Line Number" },
				{ label: "Description", key: "desc",        title: "Description" },
				{ label: "Tag",         key: "tag",         title: "Tag Name" }
			],
			multiSelect: false,
			onSelect: function(sel) { if (sel && sel.length > 0) jumpToLine(sel[0].line); },
			onSubmit: function(sel) { if (sel && sel.length > 0) jumpToLine(sel[0].line); },
			onSort: function(colKey) {
				var idx = (colKey === "tag") ? 1 : (colKey === "desc" ? 2 : 0);
				sortMenu.setRadio("bmSortKey", idx);
			}
		});


		// Delegiranje klika na zaglavlja stupaca (<th>)
				// Delegiranje klika na zaglavlja stupaca (<th>)
		grid._node.onclick = function(e) {
			e = e || panel._win.event;
			var target = e.target || e.srcElement;
			if (target && target.tagName === "TH") {
				var colName=target.getAttribute("name");
				if (colName) {
					sortAndRender(colName, false);
				}
			}
		};


		ui = {
			toolbar: toolbar,
			searchBox: searchBox,
			btnSearch: btnSearch,
			btnSort: btnSort,
			btnRefresh: btnRefresh,
			btnPrefs: btnPrefs,
			sortMenu: sortMenu,
			prefsMenu: prefsMenu,
			grid: grid
		};

		// 5. Događaji alatne trake
		searchBox.on("keyup", function() { grid._applyFilter(); });
		btnSearch.on("click", function() { grid._applyFilter(); });
		btnSort.on("click", function() { sortMenu.showBelow(btnSort); });
		btnRefresh.on("click", function() {
			grid.sortBy(null);
			refreshBookmarks(true);
		});
		btnPrefs.on("click", function() { prefsMenu.showBelow(btnPrefs); });
				var ctxMenu = new NPPUI.PopupMenu(panel._win);
		var ctxTargetLine = -1;

		ctxMenu.addItem("Pin Current Editor Line", function() {
			addPinBookmark();
		});
		ctxMenu.addItem("Remove Pin on Selected Row", function() {
			if (ctxTargetLine >= 0) removePinBookmark(ctxTargetLine);
		});
		ctxMenu.addItem("Clear All Pins in File", function() {
			customBookmarks[getDocKey()] = [];
			refreshBookmarks(true);
		});

		grid._node.oncontextmenu = function(e) {
			e = e || panel._win.event;
			if (e.preventDefault) e.preventDefault();
			e.returnValue = false;

			// Detect if right-click happened on a specific table row
			ctxTargetLine = -1;
			var el = e.target || e.srcElement;
			while (el && el !== grid._node) {
				if (el.tagName === "TR" && el.parentNode && el.parentNode.tagName === "TBODY") {
					var rowIdx = el.rowIndex - 1; // Subtract 1 for <thead> row
					var currentRows = grid._filtered || bookmarksList;
					if (currentRows[rowIdx]) {
						ctxTargetLine = currentRows[rowIdx].line;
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
						displayLine: i + 1,
						tag: tag,
						desc: desc,
						searchText: (tag + " line " + (i + 1) + " " + desc).toLowerCase()
					});
				} else if (declRegex) {
					var decl = NPPLangs.matchDeclaration(lineText, declRegex);
					if (decl) {
						bookmarksList.push({
							line: i,
							displayLine: i + 1,
							tag: decl.kind,
							desc: decl.name,
							searchText: (decl.kind + " line " + (i + 1) + " " + decl.name).toLowerCase()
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

	function syncActiveBookmark() {
		if (!panel || !ui || !panel._isVisible) return;
		var view = Editor.currentView;
		if (!view) return;

		var curLine = view.lines.current;
		var bestIdx = -1;
		var bestLine = -1;

		var rows = ui.grid._filtered || bookmarksList;
		for (var i = 0; i < rows.length; i++) {
			if (rows[i].line <= curLine && rows[i].line > bestLine) {
				bestLine = rows[i].line;
				bestIdx = i;
			}
		}

		if (bestLine === lastActiveLine) return;
		lastActiveLine = bestLine;

		var trs = ui.grid._tbody ? ui.grid._tbody.getElementsByTagName("tr") : [];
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
