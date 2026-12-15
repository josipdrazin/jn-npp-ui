// BOOKMARK: goto TOP
function getImageSrc(filePath, maxBytes) {
	maxBytes = maxBytes || 1024; // 1 KB default threshold
	var filePath = fso.GetAbsolutePathName(filePath);
	var stream = new ActiveXObject("ADODB.Stream");
	stream.Type = 1; // adTypeBinary
	stream.Open();
	stream.LoadFromFile(filePath);

	// Fallback to file:/// URI if image exceeds 1 KB
	if (stream.Size > maxBytes) {
		stream.Close();
		return "file:///" + encodeURI(filePath.replace(/\\/g, "/")).replace(/#/g, "%23");
	}

	var extMatch = /\.([a-z0-9]+)$/i.exec(filePath);
	var ext = extMatch ? extMatch.toLowerCase() : "";
	var mimeTypes = {
		png: "image/png",
		gif: "image/gif",
		jpg: "image/jpeg",
		jpeg: "image/jpeg",
		ico: "image/x-icon",
		bmp: "image/bmp"
	};
	var mimeType = mimeTypes[ext];

	// If unknown extension, fall back to file:/// rather than throwing
	if (!mimeType) {
		stream.Close();
		return "file:///" + encodeURI(filePath.replace(/\\/g, "/")).replace(/#/g, "%23");
	}

	var binaryData = stream.Read();
	stream.Close();

	var xml = new ActiveXObject("MSXML2.DOMDocument.3.0");
	var el = xml.createElement("b64");
	el.dataType = "bin.base64";
	el.nodeTypedValue = binaryData;

	return "data:" + mimeType + ";base64," + el.text.split("\r\n").join("");
}

function createEl(doc, tag, props, children) {
	var node = doc.createElement(tag);
	var key, i, child;

	if (props) {
		for (key in props) {
			if (props.hasOwnProperty(key)) {
				if (key.indexOf("on") === 0) {
					node[key] = props[key];
				} else if (key === "class" || key === "className") {
					node.className = props[key];
				} else if (key === "style" && typeof props[key] === "string") {
					node.style.cssText = props[key];
				} else {
					node.setAttribute(key, props[key]);
				}
			}
		}
	}

	if (children) {
		for (i = 0; i < children.length; i++) {
			child = children[i];
			if (child == null) continue; // safely skip null/undefined
			node.appendChild(
				(typeof child === "string" || typeof child === "number")
					? doc.createTextNode(child)
					: child
			);
		}
	}

	return node;
}


function Button(opts) {
	var self = this;
	opts = opts || {};
	
	this.html = "<input class='jN-button-object' type='image' src=''";
	this.css = '.jN-button-object { width: 80px; height: 12px; background-color: buttonface; color: buttontext; border:2px outset buttonface; padding:2px 8px; cursor:pointer; display:inline-block; zoom:1; *display: inline;}' +
		'.jN-button-object:hover{background-color: #E6F1FB; border-color: #0078d7;}' +
		'.jN-button-object:active {border-style: inset; padding: 3px 7px 1px 9px;}' ;
}

var ListView = function(parent, opts) {
	opts = opts || {};
	this.parent = parent;
	this.cols = opts.cols || (opts.headers ? opts.headers.length : 0);
	this.interactive = (opts.interactive !== false); // Enabled by default

	var doc = parent.document;
	this.table = doc.createElement("table");
	this.table.id = opts.id || "ListView";
	this.table.className = opts.className || opts["class"] || "";

	// Optional header row (kept at index 0 so .skip(1) works identically)
	if (opts.headers) {
		this.header = doc.createElement("tr");
		this.header.id = opts.headerId || "tableHeader";
		this.header.className = opts.headerClass || "row";

		var headHtml = [];
		for (var h = 0; h < opts.headers.length; h++) {
			var col = opts.headers[h];
			if (typeof col === "string") {
				headHtml.push("<td class='table-row-header cursor-pointer'>" + col + "</td>");
			} else {
				headHtml.push(
					"<td class='table-row-header cursor-pointer " + (col.className || "") + "' " +
					(col.title ? "title='" + col.title + "' " : "") +
					(col.name ? "name='" + col.name + "'" : "") + ">" +
					(col.text || "") + "</td>"
	 			);
			}
		}
		this.header.innerHTML = headHtml.join("");
		this.table.appendChild(this.header);

		// Built-in hover/active states for clickable header columns
		if (this.interactive) {
			var skipCount = (opts.skipHeaders !== undefined) ? opts.skipHeaders : 1;
			parent.byClass("table-row-header", this.header).skip(skipCount)
				.on("mouseover", function() {
					this.classList.add("any-hover");
					this.classList.add("color-black");
				})
				.on("mousedown", function() {
					this.classList.add("any-active");
				})
				.on("mouseup", function() {
					this.classList.remove("any-active");
				})
				.on("mouseout", function() {
					this.classList.remove("any-hover");
					this.classList.remove("any-active");
					this.classList.remove("color-black");
				});
		}
	}

	(opts.container || doc.body).appendChild(this.table);

	if (opts.css) {
		parent.appendCSS(opts.css, "style-" + this.table.id);
	}

	this.el = parent.enhance ? parent.enhance(this.table) : this.table;
};

ListView.prototype._bindItemStates = function(el) {
	el.onmouseover = function() {
		this.classList.add("any-hover");
	};
	el.onmousedown = function() {
		this.classList.add("any-active");
	};
	el.onmouseup = function() {
		this.classList.remove("any-active");
	};
	el.onmouseout = function() {
		this.classList.remove("any-hover");
		this.classList.remove("any-active");
	};
};

ListView.prototype.addItem = function(opts) {
	opts = opts || {};
	var item = this.parent.document.createElement("tr");
	if (opts.id) item.id = opts.id;
	item.className = opts.rowClass || "row";

	var cellsData = opts.cells || [];
	var html = [];
	for (var i = 0; i < this.cols; i++) {
		var cell = cellsData[i];
		if (cell && typeof cell === "object") {
			html.push(
				"<td" +
				(cell.id ? " id='" + cell.id + "'" : "") +
				(cell.className ? " class='" + cell.className + "'" : "") +
				(cell.name ? " name='" + cell.name + "'" : "") +
				(cell.title ? " title='" + cell.title + "'" : "") + ">" +
				(cell.text || "") + "</td>"
			);
		} else {
			html.push(
				"<td" +
				(opts.cellId ? " id='" + opts.cellId + "'" : "") +
				(opts.cellClass ? " class='" + opts.cellClass + "'" : "") +
				(opts.cellName ? " name='" + opts.cellName + "'" : "") +
				(opts.cellTitle ? " title='" + opts.cellTitle + "'" : "") + ">" +
				(cell !== undefined ? cell : (opts.cellText || "")) + "</td>"
			);
		}
	}

	item.innerHTML = html.join("");
	this.table.appendChild(item);

	var enhancedItem = this.parent.enhance ? this.parent.enhance(item) : item;
	if (this.interactive) {
		this._bindItemStates(enhancedItem);
	}

	return enhancedItem;
};
 
ListView.prototype.clear = function() {
	// Removes all data rows while keeping this.header intact at index 0
	var minChildren = this.header ? 1 : 0;
	while (this.table.children.length > minChildren) {
		this.table.removeChild(this.table.lastChild);
	}
};
 
ListView.prototype.items = function() {
	var enhanced = this.parent.enhance(this.table.children);
	return this.header ? enhanced.skip(1) : enhanced;
};

ListView.prototype.headers = function(skipCount) {
	if (!this.header) return [];
	var s = (skipCount !== undefined) ? skipCount : 1;
	return this.parent.byClass("table-row-header", this.header).skip(s);
};

ListView.prototype.updateHeaders = function(sortMode, ascending) {
	if (!this.header) return;
	var arrow = ascending ? " ▲" : " ▼";
	var cells = this.header.getElementsByTagName("td");

	for (var i = 0; i < cells.length; i++) {
		var cell = cells[i];
		var baseLabel = cell.getAttribute("title"); // "Description", "Line", "Tag"
		var colName = cell.getAttribute("name");    // "desc", "line", "tag"
		if (baseLabel) {
			cell.innerHTML = baseLabel + (colName === sortMode ? arrow : "");
		}
	}
};

function TemplateDockablePanel(opts) {
	var self = this;
	opts = opts || {};

	this.dock = Editor.createDockable({
		name: opts.name || "Custom Panel",
		docking: opts.docking || "right",
		onbeforeclose: function() {
			if (opts.onbeforeclose) {
				return opts.onbeforeclose.call(self);
			}
			self.dock.visible = false;
			return false;
		},
		onclose: function() {
			if (opts.onclose) opts.onclose.call(self);
		}
	});
	this.name = opts.name || "Custom Panel";
	var doc = this.dock.document;
	var win = doc.parentWindow;

	// Expose document & window directly on your template instance
	this.document = doc;
	this.window = win;

	
	

	// Optional: expose outer JS functions to HTML inline events as window.nppBridge
	if (opts.bridge) {
		win.nppBridge = opts.bridge;
	}

	doc.open();
	doc.write(
		'<!DOCTYPE html>' +
		'<html><head>' +
		'<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
		'<style>' + (opts.css || '') + '</style>' +
		'</head><body>' +
		(opts.html || '') +
		'<script>' +
		'window._jnEval = function(c) { try { return eval("(" + c + ")"); } catch(e) { return eval(c); } };' +
		// Disable IE right-click menu, F5/Ctrl+R refresh, Backspace back, drag, and accidental selection
		'document.oncontextmenu = function() { return false; };' +
		'document.onkeydown = function(e) {' +
			'e = e || window.event;' +
			'var k = e.keyCode || e.which;' +
			'var t = (e.target || e.srcElement).tagName.toUpperCase();' +
			'var isInput = (t === "INPUT" || t === "TEXTAREA" || t === "SELECT");' +
			'if (k === 116 || (e.ctrlKey && k === 82)) { e.keyCode = 0; e.returnValue = false; return false; }' +
			'if (k === 8 && !isInput) { e.returnValue = false; return false; }' +
		'};' +
		'document.onselectstart = function(e) {' +
			'e = e || window.event;' +
			'var t = (e.target || e.srcElement).tagName.toUpperCase();' +
			'return (t === "INPUT" || t === "TEXTAREA");' +
		'};' +
		'document.ondragstart = function() { return false; };' +
		(opts.script || '') +
		'<\/script>' +
		'</body></html>'
	);
	doc.close();
	
	this.appendCSS = function(CSS, id) {
		if (!CSS) return;
		// Prevent duplicate widget styles if an id is provided
		if (id && doc.getElementById(id)) return;

		var style = doc.createElement("style");
		style.type = "text/css";
		if (id) style.id = id;

		if (style.styleSheet) {
			style.styleSheet.cssText = CSS;
		} else {
			style.appendChild(doc.createTextNode(CSS));
		}
		doc.head.appendChild(style);
	};

	// Built-in DOM helpers scoped automatically to this panel's document
	this.byId = function(id) {
		return self.enhance(doc.getElementById(id));
	};

	this.byClass = function(cls, root) {
		root = root || doc;
		var matched = [], all = root.getElementsByTagName("*");
		for (var i = 0; i < all.length; i++) {
			if ((" " + all[i].className + " ").indexOf(" " + cls + " ") !== -1) {
				matched.push(all[i]);
			}
		}
		return self.enhance(matched);
	};

	this.enhance = function(target, listIdx) {
		if (!target) return target;
		if (!target.nodeType && target.length !== undefined) {
			var list = [];
			for (var i = 0; i < target.length; i++) {
				if (target[i] && target[i].nodeType === 1) {
					list.push(self.enhance(target[i], list.length));
				}
			}
			list.on = function(eventName, handler) {
				for (var j = 0; j < this.length; j++) {
					this[j]["on" + eventName] = handler;
				}
				return this;
			};
			list.skip = function(count) {
				return self.enhance(this.slice(count || 1));
			};
			return list;
		}

		var el = target;
		

		function getClasses() {
			var trimmed = (el.className || "").replace(/^\s+|\s+$/g, "");
			return trimmed ? trimmed.split(/\s+/) : [];
		}
		function indexOf(arr, item) {
			for (var i = 0; i < arr.length; i++) {
				if (arr[i] === item) return i;
			}
			return -1;
		}
		el.index = function() {
			var idx = 0, curr = el;
			while ((curr = curr.previousSibling) !== null) {
				if (curr.nodeType === 1) idx++;
			}
			return idx;
		};
		if (el.classList) return el;
		el.classList = {
			contains: function(cls) { return indexOf(getClasses(), cls) !== -1; },
			add: function(cls) {
				var c = getClasses();
				if (indexOf(c, cls) === -1) { c.push(cls); el.className = c.join(" "); }
			},
			remove: function(cls) {
				var c = getClasses(), idx = indexOf(c, cls);
				if (idx !== -1) { c.splice(idx, 1); el.className = c.join(" "); }
			},
			toggle: function(cls) {
				if (this.contains(cls)) { this.remove(cls); return false; }
				this.add(cls); return true;
			},
			tostr: function() {
				return String(getClasses());
			}
		};

		

		return el;
	};
	this.resolve = function(target, root) {
		if (!target) return target;

		// String selector: "#myId" -> byId, ".myClass" -> byClass
		if (typeof target === "string") {
			var s = target.replace(/^\s+|\s+$/g, "");
			if (s.charAt(0) === "#") return self.byId(s.slice(1));
			if (s.charAt(0) === ".") return self.byClass(s.slice(1), root);
			return self.byId(s) || self.byClass(s, root);
		}

		// Already-enhanced element or list
		if (target._enhanced) return target;

		// Single DOM element, NodeList, HTMLCollection, or Array
		return self.enhance(target);
	};


}

/*
if (typeof log === "function") {
	win.log = log;
}
Object.prototype._jnPanels = Object.prototype._jnPanels || {};
Object.prototype._jnPanels[opts.name || "Custom Panel"] = self;

if (typeof logDock !== "undefined") {
	logDock.refresh();
	logDock.refresh();
	if (!win.log) {
		this.window.log = function (msg) { logDock.write(msg); };
	}
}
*/

// BOOKMARK: TemplateDockablePanel.proto...

TemplateDockablePanel.prototype.show = function() {
	this.dock.visible = true;
};

TemplateDockablePanel.prototype.hide = function() {
	this.dock.visible = false;
};

TemplateDockablePanel.prototype.toggleVisibility = function() {
	if (!this.dock.visible) { this.dock.visible = true; }
	else { this.dock.visible = false; }
};


TemplateDockablePanel.prototype.prototype = TemplateDockablePanel.prototype;



(function() {

	// Removed trailing $ so \r\n line endings from view.lines.get(i).text never block a match
	var COMMENT_REGEX = /(?:\/\/|<#|#|\/\*|--)\s*(BOOKMARK|SECTION):\s*((?:[^\r\n*#]|\*(?!\/)|#(?!>))*)/i;

	var dock = null;
	var bookmarksList = [];
	var panel = null;
	var listContainer = null;
	var emptyMsg = null;
	var sortMode = "line";
	var ascending = true;
	var lastActiveLine = -1;

	function jumpToLine(lineIndex) {
		var view = Editor.currentView;
		if (!view || lineIndex >= view.lines.count) return;

		var maxLine = view.lines.count - 1;
		var screenOffset = 35;

		view.line = 0;
		view.line = Math.min(maxLine, lineIndex + screenOffset);
		view.line = lineIndex;
	}
	
	function startsWith(src, str) {
		return src.indexOf(str) === 0;
	}

	function endsWith(src, str) {
		if (str.length > src.length) return false;
		return src.slice(src.length - str.length) === str;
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

	function createBookmarkElement(bm) {
		var item = dock.document.createElement("tr");
		item.className = "row bookmark-item";
		item._line = bm.line;
		item.innerHTML =
			"<td class='icon'></td> " +
			"<td class='desc'>" + bm.desc + "</td>" +
			"<td class='line-num'>" + (bm.line + 1) + "</td>" +
			"<td class='tag'>[" + bm.tag + "]</td> ";
			
		return item;
	}

	function renderBookmarks(items) {
		listContainer.clear();
	        if (!items || items.length === 0) {
		listContainer.table.style.display = "none";
		emptyMsg.style.display = "block";
		return [];
		}

		emptyMsg.style.display = "none";
		listContainer.table.style.display = "";
		listContainer.updateHeaders(sortMode, ascending);

		for (var i = 0; i < items.length; i++) {
			var bm = items[i];
			var row = listContainer.addItem({
				rowClass: "row bookmark-item",
				cells: [
					{ className: "icon" },
					{ text: bm.desc, className: "desc" },
					{ text: (bm.line + 1), className: "line-num" },
					{ text: "[" + bm.tag + "]", className: "tag" }
				]
			});

			row._line = bm.line;
			row.onclick = function() {
				jumpToLine(this._line);
			};
		}

		lastActiveLine = -1;
		syncActiveBookmark();
		return listContainer.items();
	}
// BOOKMARK: refreshBookmarks
	function refreshBookmarks(forceRescan) {
		if (!listContainer || !dock) return;
		panel.byId("searchInput").value = "";

		if (forceRescan || bookmarksList.length === 0) {
			bookmarksList = [];
			var view = Editor.currentView;
			if (!view) return;

			var count = view.lines.count;
			for (var i = 0; i < count; i++) {
				var lineText = view.lines.get(i).text;
				var match = COMMENT_REGEX.exec(lineText);

				if (match) {
					var tag = match[1].toUpperCase();
					var desc = (match[2] || "").replace(/^\s+|\s+$/g, "").replace(/</g, "&lt;");
					bookmarksList.push({
						line: i,
						tag: tag,
						desc: desc,
						searchText: (tag + " line " + (i + 1) + " " + desc).toLowerCase()
					});
				}
			}
		}

		return renderBookmarks(bookmarksList);
	}

	function searchInBookMarks() {
		if (!listContainer || !dock) return;

		var query = panel.byId("searchInput").value.replace(/^\s+|\s+$/g, "").toLowerCase();
		if (!query) {
			renderBookmarks(bookmarksList);
			return;
		}

		var words = query.split(/\s+/);
		var filtered = [];

		for (var i = 0; i < bookmarksList.length; i++) {
			var text = bookmarksList[i].searchText;
			var isMatch = true;

			for (var w = 0; w < words.length; w++) {
				if (text.indexOf(words[w]) === -1) {
					isMatch = false;
					break;
				}
			}
			if (isMatch) filtered.push(bookmarksList[i]);
		}

		renderBookmarks(filtered);
	}

	function syncActiveBookmark() {
		var view = Editor.currentView;
		if (!view || !listContainer) return;

		var curLine = view.lines.current;
		var rows = listContainer.items();
		if (!rows || rows.length === 0) return;

		var bestRow = null;
		var bestLine = -1;
		for (var i = 0; i < rows.length; i++) {
			var rLine = rows[i]._line;
			if (typeof rLine === "number" && rLine <= curLine && rLine > bestLine) {
				bestLine = rLine;
				bestRow = rows[i];
			}
		}

		if (bestLine === lastActiveLine) return;
		lastActiveLine = bestLine;

		for (var j = 0; j < rows.length; j++) {
			if (rows[j] === bestRow) {
				rows[j].classList.add("active-bm");
			} else {
				rows[j].classList.remove("active-bm");
			}
		}
	}


	function toggleHidden(el) {
		el.classList.toggle("element-display-block");
		el.classList.toggle("element-display-none");
	}
	
	function getKeys(x) {
		var arr = [];
		for (var i in x) {
			arr.push(i);
		}
		return arr;
	}
// BOOKMARK: showSidebar();	
	function showSidebar() {
		if (panel) {
			panel.show();
			refreshBookmarks();
			return;
		}

		panel = new TemplateDockablePanel({
			name: "Comment Bookmarks",
			docking: "right",
			css:
				"body { font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 12px; margin: 0; padding: 6px; background: #f5f5f5; }" +
				".hidden { display: none; }" +
				".toolbar { margin-bottom: 6px; }" +
				".bookmark-item { padding: 2px; margin-bottom: 2px; background-color: #ffffff; border: 1px solid #ddd; cursor: pointer; }" +
				".empty { color: #888; font-style: italic; padding: 8px; }" +
				".cursor-pointer { cursor: pointer;}" +
				"#tableHeader { background-color: #00457D; }" +
				".table-row-header { cursor: pointer; color: #ffffff; }" +
				".color-black { color: #000000; }" +
				".icon-header { width: 16px; display: inline-block; height: 12px; vertical-align: middle; margin-right: 4px; }" +
				".description-header { width: 160px;  font-weight: bold;}" +
				".line-num-header { width: 78px;  font-weight: bold;}" +
				".tag-header { width: 78px;  font-weight: bold;  }" +
				".desc { width: 160px; color: #666; }" +
				".line-num { width: 78px; color: #666; }" +
				".tag { width: 78px; font-size: 9px; color: #0066cc; font-weight: bold; }" +
				".icon { width: 16px; display: inline-block; height: 12px; vertical-align: middle; margin-right: 4px; background: url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAYAAABWdVznAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAFBSURBVChThVK/S8NAGH25RiimdBARQRAcHHTSUQpO/gVODv4XWgIWm6GpVgo1WHBwdhRRN1dHi0uWOiloqTa0wVC4/uJ6XuJFghF98PHd3ffe9x33TrFtm09qGgAuQhERQuzDI5n7vT6UluPwVCD4H5RSkGhPH4wxFPaOUC2dBuufIP60EGPOYehF1G88zLgrqJgnMdH3BC7I+WwBD9ce3mgTt/dJTHUysMyqaDSWLCGQGbs7ZVyca2B8FfOpJaS5iqc6wePdBoq5M8mKCBgbgA5ddIcM73QRc+kPdGgSXvsZbOBJVkRQOc5haxtQ2ZW4UgPtro1R7xIL6zXky1nJiggIIShZBaxtLmNWfUHTbWE6M8KBZQS1EIojfNAiPvivYugmVDKB/UMdiURCVr58iAn+QiB4bTR+dZrHvgrQoxSfR8eMDpy8I5cAAAAASUVORK5CYII=') no-repeat center center; font-size: 11px; margin: 0 2px; }" +
				"#searchInput { width: 96px; height: 24px; position: relative; padding: 0; box-sizing: border-box; }" +
				".small-button { width: 16px; height: 16px; margin-right: 5px; position: relative; background-position: center center; background-repeat: no-repeat; background-color: buttonface; color: buttontext; border:1px outset buttonface; padding:2px; cursor:pointer; display:inline-block; zoom:1; *display: inline; }" +
				".small-button:hover { background: #DBF1FD; border-color: #0078d7; }" +
				".small-button:active { border-color: #0059DF; border-style: inset; border-bottom: 2px; border-right: 2px; padding: 2px 3px 2px 2px; }" +
				"#searchButton { background: url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAA7EAAAOxAGVKw4bAAABdklEQVRIx+3VoU9bURQG8F8DrgG5pAKDWermhkJUFTI3QYJpUjk/sz8BgZ2bIRlDLDPDMrmJCWACVQSbKJlZIISxZXTma9K9vL4WQjLDl9zk5dzzfee8e849l3vcAdrYQg+/snqxraBWRa7abOIVHuM79nCcvUW08ACf0MXRTbJu4Qx9dDBb4jObvX58W9OKN0M4QCO2OpbwCDMF/wb2w2lOEq/hY7Iair/AOQZZJ3hSEqQfbm1SQQf59aH4NXawijV8xm8sF7idcFeqAmzhNOdbT+Y7BZ96uuhDSU1OozEWPWzneykZrZb4beCyxL4djX+ijmIBb/L9MwHmSoTmcFViP8bTqgCj+IJveI73uIj9IdaxO4Y3qArwNZcI/uAZ3uEQb5P5OubTlkUsJqmpijzEcgp6iR94jZfprs2bFrkdYmeKC7kZ3+5Im15HoxLFi1aFbo5l9KLdalRUoRHfqUbFnQ+7/zauxz04V4UHpz1puN1jIv4CviFqfyis9vMAAAAASUVORK5CYII=') no-repeat center; }" +
				"#sortButton {  background: url('data:image/gif;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAA2ElEQVRIx+2U0Q2CQAyGvxIcwCWM2+hCStzBbZiEDXhiAZX6UpLLBcrJnW/8SZMe0P9vS6+wYyMuQA+MZj1wXfhWgI+ZpApM5FOg2rMiAmFAZWd1CFyBOrEi3drreqWSV+DrPwQkJ/s1gdHeq/lFBXTmrCXvgUQTIc4IZk2R5GZaO9MjM206/Nqq2sm8Cogl50d7OAGDkT9L7iKAI9AZeTtTrQSVxqtFUlrXWns6E4txC4jHaDne1wSeFjAAZyerJiCfrEndphpl9U4QabbeA2+KHgv+jjR8AR+ySqzd1clZAAAAAElFTkSuQmCC') no-repeat center;}" +
				"#refreshButton { background: url('data:image/gif;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAA7EAAAOxAGVKw4bAAABb0lEQVRIx93VPUtcQRQG4EcNsRNiI2ZBQWwi6SSkSREIWFuaysrKyj9g7Z8QLNbGKraCnY2EaBdIl7CJIkSRsBa6KGneYrneq3f9CMQDAzPnvHO+5wz/O/XVwDQwizd4Gd4BPmMTP+9qvIEmOrhCCztZrfA6wTR6VT6DE7SxgskSzGRk7WBnelF+jj1M1MBPBHtex0gj3uxhqEQ+h4US/lDunNyWrmZCrvJ8HpdYqoikHR2V3neS17J8r+IbLlLgjyW4legojWIxF4sFfYc/2McyfuMU0xWOXEXXNVpL+3XTc3zHBgbi4Sne3pDmVnRdo630eLGjLjGa8xRed8lflDzWnegCz27pqnEc4zDnrwX5l6StsrDdBg7woSTcYYzgqCAbwVhqUnRqu26RB2NkHf1d/P7wWsHUKnJVm77HGXbT/0vZn0VWu01vemivIvuR1Qyvp4dWZ1RUUe1R8ejD7p+M6wf9cO77ZX7CL0+a/gIqU3PxAoDTgQAAAABJRU5ErkJggg==') no-repeat center; }" +
				"#preferencesButton { background: url('data:image/gif;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAACXBIWXMAAA7EAAAOxAGVKw4bAAABWElEQVRIx8WVsWoCQRCGv4PzBQQRq+CbxDSCV1j4Blpa5AXS5QFSnG8QSKpUYlIL9lqJz6FgvOYuzUSWZXZvTzZkYLjbvZn5Z2b/nYM/liTQ7gnIrL1P4DlWIlugEi3luYtZ6VECm3q6JdAdMAfaxt7YyN6soAQmhl0HeAT6PoClOJ+BV1mXHoAK+ALegIusV67gQ6UNt+rIDt4C9kqWVUAF2vtBYl5lWuNQALlQNQMWsudLaGYC9ICNo9wCuFda+iDfNJ810NXalCsZ5R5SLBT7FyB1ObSVbDIPQKbYmxRXkRLJJGkwboLsUymvSYtcLW3Zhl05GI0VBTBQgg8MJtks2ghxrjKruTg2TXMPg351ajPoEPGi7bU2jSICDF2HthKDC/Aug6xu7ixlMJ6NtVP6MnI7xt7EU8HYukNzGfmN5aQAHGP+0XZKa7YhjmkgwAfwrZzX/8sP7iL3QyTxDqcAAAAASUVORK5CYII=') no-repeat center;  }" +
				".h-box-layout {display: inline-flex; position: relative; }"+
				".button-horizontal-layout { display: inline-block; position: relative; width: 128px; height: 24px; }" +
				".input-horizontal-layout { display: inline-block; position: relative; width: 96px; height: 24px; }"+
				'#pbMenuWrapper { align-content: center; padding: 0px 0px 0px 0px; }'+
				".pb-menu-wrapper { padding: 0px 0px 0px 0px; margin: 0px 0px 0px 0px; position: absolute; width: 192px; }"+
				'.pb-menu-item { border: 1px solid #DBF1FD;  background-color: #ddd; width: 192; height: 18px; list-style-type: none;  margin: 0px 0px 1px 0px; padding: 0px 0px 0px 0px; }'+
				'#pbMenu { background-color: #f5f5f5; display: block; padding: 0px 0px 0px 0px; margin: 0px 0px 0px 0px; }'+
				'.element-display-block { display: block; }'+
				'.element-display-none { display: none; }'+
				".any-hover { background: #DBF1FD; border-color: #0078d7;  }" +
				".any-active { background: #AEE0FB; border-color: #0059DF;  }" +
				".bookmark-item.active-bm { background-color: #dbeafe; font-weight: bold; }",
			html:
				'<div id="tbar" class="toolbar"><div>' +
				'<table><tr>' +
				'<td><div class="h-box-layout input-horizontal-layout">' +
					'<input id="searchInput" type="text" placeholder="Search" />' +
				'</div></td>' +
				'<td><div class="h-box-layout button-horizontal-layout">' +
					'<input id="searchButton" class="small-button search-button cursor-pointer" title="Search" width="100%" height="100%" type="image" src="" />' +
					'<input id="sortButton" class="small-button sort-button cursor-pointer" title="Sort" type="image" src="" />' +
					'<input id="refreshButton" class="small-button refresh-button cursor-pointer" title="Refresh Entries" type="image" src="" />' +
					'<input id="preferencesButton" class="small-button preferences-button cursor-pointer" title="Preferences" type="image" src="" />' +
				'</div></td></tr></table></div>' +
				
				'</div>'
		});
		var self = this;
		var menuWrapper 	= panel.document.createElement("div");
		menuWrapper.id 		= "pbMenuWrapper";
		menuWrapper.className 	= "cursor-pointer pb-menu pb-menu-wrapper element-display-none";
		menuWrapper.innerHTML 	= 
		'<ul id="pbMenu">'+
		    '<li id="menuitemfirst" class="cursor-pointer pb-menu pb-menu-item">Menu Item 1</li>'+
		    '<li id="menuitemnewinstance" class="cursor-pointer pb-menu pb-menu-item">Open new Dialog instance</li>'+
		'</ul>';

		panel.byId("tbar").appendChild(menuWrapper);
		dock = panel.dock;
		emptyMsg = dock.document.createElement("div");
		emptyMsg.className = "empty";
		emptyMsg.innerHTML = "No special comments found.";
		emptyMsg.style.display = "none";
		dock.document.body.appendChild(emptyMsg);

		listContainer = new ListView(panel, {
			id: "list",
			headers: [
				{ className: "icon-header" },
				{ text: "Description", className: "description-header", title: "Description", name: "desc" },
				{ text: "Line", className: "line-num-header", title: "Line", name: "line" },
				{ text: "Tag", className: "tag-header", title: "Tag", name: "tag" }
			]
		});

		var searchInput = panel.byId("searchInput");
		var sortOrder = "Line number";
		var btns = panel.byClass("small-button");
		var pbMenuItems = panel.byClass("pb-menu-item");
// BOOKMARK: actions;			
// SECTION: actions;			
		var actions = [
			function(el) { searchInBookMarks(searchInput.value); },
			function(el) { ascending = !ascending; sortObjectsByKey(bookmarksList, sortMode, ascending); renderBookmarks(bookmarksList); },
			function(el) { refreshBookmarks(true); },
			function(el) {
				var pbMenu = panel.byId("pbMenuWrapper");
				toggleHidden.call(el, pbMenu);
			}
		];
		
		var menuitemactions = [
			function(el) { },
			function(el) { }
		];
		listContainer.headers().on("click", function() {
			var clickedMode = this.getAttribute("name");
			if (sortMode === clickedMode) {
				ascending = !ascending;
			} else {
				sortMode = clickedMode;
				ascending = true;
			}
			sortObjectsByKey(bookmarksList, sortMode, ascending);
			renderBookmarks(bookmarksList);
		});

		pbMenuItems.on("mouseover", function() {
			this.classList.add("any-hover");
		}).on("mousedown", function() {
			this.classList.add("any-active");
		}).on("mouseup", function() {
			this.classList.remove("any-active");
		}).on("mouseout", function() {
			this.classList.remove("any-hover");
			this.classList.remove("any-active");
		}).on("click", function() {
			menuitemactions[this.index()](this);
		});
		btns.on("mouseover", function() {
			this.classList.add("any-hover");
		}).on("mousedown", function() {
			this.classList.add("any-active");
		}).on("mouseup", function() {
			this.classList.remove("any-active");
		}).on("mouseout", function() {
			this.classList.remove("any-active");
			this.classList.remove("any-hover");
		}).on("click", function() {
			actions[this.index()](this);
		});

		// Live filter as you type in the search box
		searchInput.onkeyup = function() {
			searchInBookMarks(this.value);
		};
		refreshBookmarks();
		
	}

	function insertBookmarkAtCursor() {
		var view = Editor.currentView;
		if (!view) return;
		var path = (view.files && view.files[view.file]) ? view.files[view.file].toLowerCase() : "";
		var prefix = /\.(ps1|psm1|psd1|py|sh|yml|yaml)$/.test(path) ? "# " : "// ";
		view.selection = prefix + "BOOKMARK: ";
		refreshBookmarks();
	}

	var menu = Editor.addMenu("Comment Bookmarks");
	menu.addItem({
		text: "Show Comment Bookmarks",
		cmd: showSidebar
	});
	menu.addItem({
		text: "Insert Bookmark Comment at Cursor",
		cmd: insertBookmarkAtCursor
	});
	// Use setTimeout (300ms) instead of addIdleHandler so Notepad++ finishes loading UI and tabs first
	System.setTimeout({
		millis: 300,
		cmd: function(){} //showSidebar
	});

	Editor.setListener({
		BUFFERACTIVATED: function () { if (dock && dock.visible) refreshBookmarks(true); },
		FILESAVED: function () { if (dock && dock.visible) refreshBookmarks(true); },
		UPDATEUI: function() { syncActiveBookmark(); }
	});
/* 	GlobalListener.addListener({
		UPDATEUI: function() {
			syncActiveBookmark();
		}
	}); */

})();