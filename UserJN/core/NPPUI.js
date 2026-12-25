/*  Visit my other projects on github  */
/* https://github.com/josipdrazin/html-slideshow-builder */
/* https://github.com/josipdrazin/npp-edge-dock */
/* https://github.com/josipdrazin/jn-npp-ui */
/* https://github.com/josipdrazin/npui-json-inspector */
/* https://github.com/josipdrazin/npui-outliner-ext */


(function() {
	// if (typeof UI !== "undefined") return;
	var _fso = (typeof fso !== "undefined" && fso) ? fso : new ActiveXObject("Scripting.FileSystemObject");

	var _docks = {};
	var _iconCache = {};
	
	function getKeys(x) {
		var arr = [];
		for (var i in x) {
			arr.push(i);
		}
		return arr;
	}
	
	function getValues(x) {
		var arr = [];
		for (var i in x) {
			arr.push(x[i]);
		}
		return arr;
	}

	// --- Internal Helpers (Never exposed to callers) ---

	function resolveIconSrc(relPath, maxBytes) {
		if (!relPath) return "";
		if (relPath.indexOf("data:") === 0 || relPath.indexOf("file:///") === 0) return relPath;
		if (_iconCache[relPath]) return _iconCache[relPath];

		maxBytes = maxBytes || 1024;
		var baseDir = (typeof UserJN !== "undefined" && UserJN.baseDir)
			? UserJN.baseDir
			: _fso.BuildPath(Editor.pluginConfigDir, "jN");

		var fullPath = /^([a-zA-Z]:[\\/]|\\\\)/.test(relPath)
			? _fso.GetAbsolutePathName(relPath)
			: _fso.GetAbsolutePathName(_fso.BuildPath(baseDir, relPath));

		if (!_fso.FileExists(fullPath)) return "";

		var file = _fso.GetFile(fullPath);
		var fileUri = "file:///" + encodeURI(fullPath.replace(/\\/g, "/")).replace(/#/g, "%23");
		var ext = _fso.GetExtensionName(fullPath).toLowerCase();
		var mimeTypes = { png: "image/png", gif: "image/gif", jpg: "image/jpeg", jpeg: "image/jpeg", ico: "image/x-icon", bmp: "image/bmp" };
		var mime = mimeTypes[ext];

		if (file.Size === 0 || file.Size > maxBytes || !mime) {
			_iconCache[relPath] = fileUri;
			return fileUri;
		}

		try {
			var stream = new ActiveXObject("ADODB.Stream");
			stream.Type = 1;
			stream.Open();
			stream.LoadFromFile(fullPath);
			var bin = stream.Read(-1);
			stream.Close();

			var xml = new ActiveXObject("MSXML2.DOMDocument.6.0");
			var el = xml.createElement("b64");
			el.dataType = "bin.base64";
			el.nodeTypedValue = bin;

			var dataUri = "data:" + mime + ";base64," + el.text.split("\r\n").join("");
			_iconCache[relPath] = dataUri;
			return dataUri;
		} catch (e) {
			_iconCache[relPath] = fileUri;
			return fileUri;
		}
	}


	function inherit(Child, Parent) {
		function F() {}
		F.prototype = Parent.prototype;
		Child.prototype = new F();
		Child.prototype.constructor = Child;
	}

	var DEFAULT_CSS =
		"body { font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 12px; margin: 0; padding: 6px; background: #f5f5f5; overflow: auto; }" +
		".ui-hbox { display: table; width: 100%; table-layout: fixed; margin-bottom: 0px; padding: 3px 0px; position: relative; }" +
		".ui-hbox-cell {  }" +
		".ui-hbox-cell-btn { display: table-cell; vertical-align: middle; width: 25px; text-align: right; }" +
		".ui-textbox { width: 100%; height: 22px; padding: 0 4px; border: 1px solid #ababab; box-sizing: border-box; }" +
		".ui-btn { width: 22px; height: 22px; padding: 2px; border: 1px solid transparent; background-color: transparent; background-repeat: no-repeat; background-position: center center; cursor: pointer; box-sizing: border-box; vertical-align: middle; }" +
		".ui-btn:hover { background-color: #d8eaf9; border-color: #0078d7; }" +
		".ui-btn:active { background-color: #cce4f7; border-style: inset; }" +
		".ui-button-object { width: 16px; height: 16px; background-size: 100% 100%;  background-color: buttonface; color: buttontext; border:2px outset buttonface; padding:1px 1px; cursor:pointer; display:inline-block; zoom:1; *display: inline;}" +
		".ui-button-object:hover{background-color: #E6F1FB; border-color: #0078d7;}" +
		".ui-button-object:active {border-style: inset; padding: 2px 0px 0px 2px;}" + 
		".ui-list { overflow-y: auto; }" +
		".ui-list-item { padding: 4px 6px; margin-bottom: 2px; background: #ffffff; border: 1px solid #ddd; cursor: pointer; }" +
		".ui-list-item:hover { background-color: #e5f1fb; border-color: #0078d7; }" +
		".ui-list-item:active { background-color: #cce4f7; }" +
		".ui-split { display: table; width: 100%; height: calc(100vh - 42px); table-layout: fixed; }" +
		".ui-split-left { display: table-cell; width: 240px; vertical-align: top; border-right: 1px solid #d0d0d0; padding-right: 6px; overflow-y: auto; }" +
		".ui-split-right { display: table-cell; vertical-align: top; padding-left: 6px; height: 100%; }" +
		".ui-webframe { width: 100%; height: 100%; min-height: 300px; border: 1px solid #cccccc; background: #ffffff; display: block; }" +
		".ui-empty { color: #888; font-style: italic; padding: 8px; }" +
		".ui-grid-wrap { width: 100%; border: 1px solid #ababab; background: #ffffff; overflow: auto; }" +
		".ui-grid-table { width: 100%; border-collapse: collapse; font-size: 12px; table-layout: auto; }" +
		".ui-grid-th { background: #e8e8e8; color: #222; font-weight: bold; text-align: left; padding: 4px 8px; border-right: 1px solid #ccc; border-bottom: 1px solid #ababab; cursor: pointer; white-space: nowrap; user-select: none; }" +
		".ui-grid-th:hover { background: #d8eaf9; }" +
		".ui-grid-tr { cursor: pointer; border-bottom: 1px solid #eee; }" +
		".ui-grid-tr:nth-child(even) { background: #f9f9f9; }" +
		".ui-grid-tr:hover { background: #e5f1fb; }" +
		".ui-grid-tr-selected { background: #cce4f7 !important; color: #000; }" +
		".ui-grid-td { padding: 3px 8px; border-right: 1px solid #eee; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 300px; }" +
		".ui-menu { position: absolute; top: 28px; right: 6px; width: 180px; background: #f5f5f5; border: 1px solid #ababab; box-shadow: 2px 2px 4px rgba(0,0,0,0.15); list-style: none; margin: 0; padding: 2px; z-index: 100; }" +
		".ui-menu-item { padding: 4px 8px; cursor: pointer; }" +
		".ui-menu-item:hover { background-color: #0078d7; color: #ffffff; }" +
		".ui-sketch-toolbar { padding: 4px; background: #2d2d30; border-bottom: 1px solid #3f3f46; }" +
		".ui-sketch-btn { background: #3e3e42; color: #f1f1f1; border: 1px solid #555555; padding: 4px 8px; margin-right: 3px; cursor: pointer; font-size: 11px; }" +
		".ui-sketch-btn:hover { background: #505055; }" +
		".ui-sketch-btn-active { background: #007acc !important; color: #ffffff !important; border-color: #1c97ea !important; }" +
		".ui-sketch-swatch { display: inline-block; width: 18px; height: 18px; border-radius: 50%; margin-right: 5px; cursor: pointer; border: 2px solid #2d2d30; box-sizing: border-box; }" +
		".ui-sketch-swatch-active { border: 2px solid #ffffff !important; }" +
		".ui-sketch-canvas-wrap { position: relative; width: 100%; background: #ffffff; overflow: hidden; }" +
		".ui-sketch-canvas { display: block; background: #ffffff; cursor: crosshair; }" +
		".ui-hidden { display: none !important; }";


	// --- Base Widget ---

	function Widget(parent, tag, props) {
		this._parent = parent || null;
		this._win = parent ? (parent._win || parent) : null;
		this._children = [];
		this._node = null;

		if (this._win && tag) {
			this._node = this._win._createNode(tag, props);
			if (parent && parent._containerNode) {
				parent._containerNode().appendChild(this._node);
				parent._children.push(this);
			}
		}
	}

	Widget.prototype._containerNode = function() { return this._node; };

	var TRACKED_DOM_EVENTS = [
		"click", "dblclick", "mousedown", "mouseup", "contextmenu",
		"keydown", "keyup", "keypress",
		"focus", "blur", "change", "submit", "resize", "scroll"
	];

	Widget.prototype._emit = function(evtName, domEvent) {
		var i;
		if (this._anyListeners) {
			for (i = 0; i < this._anyListeners.length; i++) {
				this._anyListeners[i].call(this, evtName, this, domEvent);
			}
		}
		if (this._win && this._win !== this && this._win._anyListeners) {
			for (i = 0; i < this._win._anyListeners.length; i++) {
				this._win._anyListeners[i].call(this._win, evtName, this, domEvent);
			}
		}
	};

	Widget.prototype.on = function(evt, fn) {
		var self = this;

		if (evt === "*") {
			if (!this._anyListeners) this._anyListeners = [];
			this._anyListeners.push(fn);

			if (this._node && !this._wildcardBound) {
				this._wildcardBound = true;
				for (var i = 0; i < TRACKED_DOM_EVENTS.length; i++) {
					(function(evName) {
						var prevHandler = self._node["on" + evName];
						self._node["on" + evName] = function(e) {
							var rawEvt = e || (self._win && self._win._doc && self._win._doc.parentWindow.event);
							self._emit(evName, rawEvt);
							if (prevHandler) return prevHandler.call(self._node, rawEvt);
						};
					})(TRACKED_DOM_EVENTS[i]);
				}
			}
			return this;
		}

		if (this._node) {
			this._node["on" + evt] = function(e) {
				var rawEvt = e || (self._win && self._win._doc && self._win._doc.parentWindow.event);
				self._emit(evt, rawEvt);
				return fn.call(self, self, rawEvt);
			};
		}
		return this;
	};


	Widget.prototype.show = function() {
		if (this._node) this._node.className = this._node.className.replace(/\bui-hidden\b/g, "");
		return this;
	};

	Widget.prototype.hide = function() {
		if (this._node && !/\bui-hidden\b/.test(this._node.className)) {
			this._node.className += " ui-hidden";
		}
		return this;
	};

	Widget.prototype.toggle = function() {
		if (!this._node) return this;
		return /\bui-hidden\b/.test(this._node.className) ? this.show() : this.hide();
	};

	Widget.prototype.clear = function() {
		if (this._node) {
			this._node.innerHTML = "";
			this._children = [];
		}
		return this;
	};
	
	function _splitDslTop(str, sep) {
		var parts = [], buf = [], depth = 0;
		for (var i = 0; i < str.length; i++) {
			var ch = str.charAt(i);
			if (ch === "(") depth++;
			else if (ch === ")" && depth > 0) depth--;
			if (ch === sep && depth === 0) {
				var tok = buf.join("").replace(/^\s+|\s+$/g, "");
				if (tok) parts.push(tok);
				buf = [];
			} else {
				buf.push(ch);
			}
		}
		var tail = buf.join("").replace(/^\s+|\s+$/g, "");
		if (tail) parts.push(tail);
		return parts;
	}

	function _parseDslNode(expr) {
		expr = expr.replace(/^\s+|\s+$/g, "");
		var m = /^([a-zA-Z_$][\w$]*)(?:\(([\s\S]*)\))?(?:::?([^@]+))?(?:@([\w.$]+))?$/.exec(expr);
		if (!m) return { name: "", inner: expr, size: "", type: "", isRowDim: false };
		return {
			name: m[1] || "",
			inner: m[2] || "",
			size: (m[3] || "").replace(/^\s+|\s+$/g, ""),
			type: (m[4] || "").replace(/^\s+|\s+$/g, ""),
			isRowDim: expr.indexOf("::") !== -1
		};
	}

	function _instantiateDslWidget(typePath, containerWidget, cfg) {
		var clean = (typePath || "").replace(/^NPPUI\./, "");
		cfg = cfg || {};
		switch (clean) {
			case "HBox":       return new HBox(containerWidget);
			case "VBox":       return new VBox(containerWidget);
			case "TextBox":    return new TextBox(containerWidget, cfg.placeholder);
			case "IconButton": return new IconButton(containerWidget, cfg.icon, cfg.title);
			case "Label":      return new Label(containerWidget, cfg.text, cfg.className);
			case "ListView":   return new ListView(containerWidget, cfg.emptyText);
			case "GridView":
				if (cfg.showFilter === undefined && !cfg.filterBox) cfg.showFilter = false;
				return new GridView(containerWidget, cfg);
			case "SplitPane":  return new SplitPane(containerWidget);
			case "WebFrame":   return new WebFrame(containerWidget);
			case "SketchPad":  return new SketchPad(containerWidget, cfg);
			default:           return new Widget(containerWidget, "div", {});
		}
	}

	Widget.prototype.Layout = function(dsl, configMap) {
		var rootHost = this;
		var win = this._win || this;
		configMap = configMap || {};

		function applySize(widget, spec) {
			var node = widget._node;
			if (!node || !spec.size) return;
			var target = (node.parentNode && /\bui-hbox-cell/.test(node.parentNode.className))
				? node.parentNode
				: node;

			if (/(px|%|em|rem)$/.test(spec.size)) {
				if (spec.isRowDim || spec.type.indexOf("VBox") !== -1) {
					target.style.height = spec.size;
				} else {
					target.style.width = spec.size;
				}
			}
		}

		function applyConfig(w, cfg) {
			if (!w || !cfg) return;
			if (cfg.hidden) w.hide();

			for (var k in cfg) {
				if (!cfg.hasOwnProperty(k) || typeof cfg[k] !== "function") continue;
				if (k === "onSelect") {
					if (w.onSelect) w.onSelect(cfg[k]);
					else w._onSelect = cfg[k]; // Supports ListView
				} else if (k === "onSubmit" && w.onSubmit) {
					w.onSubmit(cfg[k]);
				} else if (k.indexOf("on") === 0 && w.on) {
					w.on(k.slice(2).toLowerCase(), cfg[k]);
				}
			}
		}

		function build(expr, parentWidget) {
			var cols = _splitDslTop(expr, "|");
			if (cols.length > 1) {
				var hb = new HBox(parentWidget);
				for (var c = 0; c < cols.length; c++) build(cols[c], hb);
				return hb;
			}

			var rows = _splitDslTop(expr, "/");
			if (rows.length > 1) {
				var vb = new VBox(parentWidget);
				for (var r = 0; r < rows.length; r++) build(rows[r], vb);
				return vb;
			}

			var spec = _parseDslNode(expr);
			var cfg = spec.name ? (configMap[spec.name] || {}) : {};
			var w = _instantiateDslWidget(spec.type, parentWidget, cfg);

			if (spec.name) {
				if (w._node) w._node.id = spec.name;
				rootHost[spec.name] = w;
				if (win !== rootHost) win[spec.name] = w;
			}

			applySize(w, spec);
			applyConfig(w, cfg);

			if (spec.inner) {
				var children = _splitDslTop(spec.inner, ",");
				for (var k = 0; k < children.length; k++) {
					build(children[k], w);
				}
			}
			return w;
		}

		this.clear();
		build(dsl, this);
		return this;
	};

	// --- Top-Level DockPanel (Singleton by dockable.name) ---

	function DockPanel(cfg) {
		cfg = cfg || {};
		var dockCfg = cfg.dockable || {};
		var name = dockCfg.name;

		if (name && _docks[name]) {
			return _docks[name];
		}

		var self = this;
		this._cfg = cfg;
		this._win = this;
		this._children = [];
		this._isVisible = true;

		var userBeforeClose = dockCfg.onbeforeclose || cfg.onbeforeclose;
		var userClose = dockCfg.onclose || cfg.onclose;

		// Pass onbeforeclose & onclose INSIDE dockCfg to createDockable()
		var nativeDockCfg = {
			name: dockCfg.name || "Panel",
			docking: dockCfg.docking || "bottom",
			onbeforeclose: function() {
				self._isVisible = false;
				if (self._emit) self._emit("beforeclose");
				if (userBeforeClose) {
					var res = userBeforeClose.call(self);
					if (res !== undefined) return res;
				}
				return false; // Hide the window instead of destroying it!
			},
			onclose: function() {
				self._isVisible = false;
				if (self._emit) self._emit("close");
				if (name && _docks[name]) delete _docks[name];
				if (userClose) userClose.call(self);
			}
		};

		this._htmlDialog = createDockable(nativeDockCfg);
		this._htmlDialog.visible = true;

		var d = this._htmlDialog.document;
		d.open();
		d.write(
			'<!DOCTYPE html><html><head>' +
			'<meta http-equiv="X-UA-Compatible" content="IE=edge">' +
			'<style>' + DEFAULT_CSS + (cfg.css || '') + '</style>' +
			'</head><body>' +
			'<script>' +
			'document.oncontextmenu = function() { return false; };' +
			'document.ondragstart = function() { return false; };' +
			'<\/script></body></html>'
		);
		d.close();

		this._doc = d;
		this._node = d.body;

		if (name) _docks[name] = this;
	}
	inherit(DockPanel, Widget);

	DockPanel.get = function(name) {
		return _docks[name] || null;
	};

	DockPanel.prototype._createNode = function(tag, props) {
		var node = this._doc.createElement(tag);
		if (props) {
			for (var k in props) {
				if (!props.hasOwnProperty(k)) continue;
				if (k === "className") node.className = props[k];
				else if (k === "style") node.style.cssText = props[k];
				else if (k === "text") node.appendChild(this._doc.createTextNode(props[k]));
				else node.setAttribute(k, props[k]);
			}
		}
		return node;
	};

	DockPanel.prototype.show = function() {
		this._isVisible = true;
		this._htmlDialog.visible = true;
		//this._isVisible = !!this._htmlDialog.visible; // converts -1 -> true, 0 -> false

		return this;
	};

	DockPanel.prototype.hide = function() {
		this._isVisible = false;
		this._htmlDialog.visible = false;
		return this;
	};

	DockPanel.prototype.toggle = function() {
		return this._isVisible ? this.hide() : this.show();
	};

	DockPanel.prototype.close = function(){
		this._htmlDialog.close();
		
	}

	// --- Layout & Controls ---

	function HBox(parent) {
		Widget.call(this, parent, "div", { className: "ui-hbox" });
	}
	inherit(HBox, Widget);

	function VBox(parent) { Widget.call(this, parent, "div", { className: "ui-vbox" }); }
	inherit(VBox, Widget);

	function TextBox(parent, placeholder) {
		var cell = new Widget(parent, "div", { className: "ui-hbox-cell" });
		Widget.call(this, cell, "input", { type: "text", className: "ui-textbox", placeholder: placeholder || "" });
	}
	inherit(TextBox, Widget);
	TextBox.prototype.getValue = function() { return this._node.value; };
	TextBox.prototype.setValue = function(v) { this._node.value = v; return this; };

	function IconButton(parent, icon, tooltip) {
		var cell = new Widget(parent, "div", { className: "ui-hbox-cell-btn" });
		var src = resolveIconSrc(icon) || "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
		Widget.call(this, cell, "input", {
			type: "image",
			src: src,
			className: "ui-button-object",
			title: tooltip || ""
		});
	}
	inherit(IconButton, Widget);

	function Label(parent, text, className) {
		Widget.call(this, parent, "span", { className: className || "", text: text || "" });
	}
	inherit(Label, Widget);

	function ListView(parent, emptyText) {
		Widget.call(this, parent, "div", { className: "ui-list" });
		this._emptyText = emptyText || "No items.";
	}
	inherit(ListView, Widget);

	ListView.prototype.addItem = function(renderFn) {
		var item = new Widget(this, "div", { className: "ui-list-item" });
		if (renderFn) renderFn(item);
		return item;
	};

	ListView.prototype.showEmpty = function() {
		this.clear();
		new Widget(this, "div", { className: "ui-empty", text: this._emptyText });
	};
	
	ListView.prototype.setData = function(rows, onRowClick) {
		this.clear();
		if (!rows || rows.length === 0) {
			this.showEmpty();
			return this;
		}
		var self = this;
		for (var i = 0; i < rows.length; i++) {
			(function(bm) {
				var itemRow = self.addItem(function(row) {
					if (bm.tag) new Label(row, bm.tag + " ", "bm-tag");
					if (bm.displayLine !== "" && bm.displayLine !== undefined) {
						new Label(row, "Line " + bm.displayLine + "\n", "bm-line");
					}
					new Label(row, " " + (bm.desc || ""), "bm-desc");
				});
				if (onRowClick || self._onSelect) {
					itemRow.on("click", function() {
						if (onRowClick) onRowClick(bm);
						else if (self._onSelect) self._onSelect([bm]);
					});
				}
			})(rows[i]);
		}
		return this;
	};
	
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

	var _popups = [];

	function hideAllPopups(exceptMenu) {
		for (var i = 0; i < _popups.length; i++) {
			if (_popups[i] !== exceptMenu) {
				_popups[i].hide();
			}
		}
	}

	function stopDocEvent(doc) {
		var evt = doc && doc.parentWindow ? doc.parentWindow.event : null;
		if (evt) {
			if (evt.stopPropagation) evt.stopPropagation();
			evt.cancelBubble = true;
		}
	}

	function PopupMenu(parent) {
		Widget.call(this, parent, "ul", { className: "ui-menu ui-hidden" });
		_popups.push(this);
		this._radioGroups = {};

		// Bind one document-wide click listener per DockPanel to close open menus on outside clicks
		var doc = this._win._doc;
		if (!doc._popupAutoCloseBound) {
			doc._popupAutoCloseBound = true;
			doc.onclick = function(e) {
				var evt = e || doc.parentWindow.event;
				var target = evt ? (evt.srcElement || evt.target) : null;

				// Ignore clicks inside an open PopupMenu (.ui-menu)
				var node = target;
				while (node && node.nodeType === 1) {
					if (/\bui-menu\b/.test(node.className)) return;
					node = node.parentNode;
				}
				hideAllPopups(null);
			};
			// Close open menus when clicking outside the dockable panel (e.g. back into Notepad++ editor)
			if (doc.parentWindow) {
				doc.parentWindow.onblur = function() {
					hideAllPopups(null);
				};
			}
		}
	}
	inherit(PopupMenu, Widget);

	PopupMenu.prototype.show = function() {
		hideAllPopups(this);
		return Widget.prototype.show.call(this);
	};

	PopupMenu.prototype.toggle = function() {
		stopDocEvent(this._win._doc);
		var isHidden = !this._node || /\bui-hidden\b/.test(this._node.className);
		return isHidden ? this.show() : this.hide();
	};

	PopupMenu.prototype.addItem = function(text, onClick) {
		var menu = this;
		var item = new Widget(this, "li", { className: "ui-menu-item", text: text });
		item.on("click", function() {
			menu.hide();
			if (onClick) onClick();
		});
		return item;
	};

	PopupMenu.prototype.addCheckboxItem = function(label, checked, fn) {
		var doc = this._win._doc;
		var self = this;

		var row = doc.createElement("div");
		row.className = "ui-menu-item";

		var checkbox = doc.createElement("input");
		checkbox.type = "checkbox";
		checkbox.checked = !!checked;
		checkbox.style.marginRight = "6px";
		checkbox.style.verticalAlign = "middle";

		row.appendChild(checkbox);
		row.appendChild(doc.createTextNode(label));

		row.onclick = function(e) {
			var evt = e || doc.parentWindow.event;
			var target = evt ? (evt.srcElement || evt.target) : null;
			if (target !== checkbox) {
				checkbox.checked = !checkbox.checked;
			}
			self.hide();
			if (fn) fn(checkbox.checked, checkbox);
		};

		this._node.appendChild(row);
		return checkbox;
	};

	PopupMenu.prototype.addRadioItem = function(label, groupName, checked, fn) {
		var doc = this._win._doc;
		var self = this;

		var row = doc.createElement("div");
		row.className = "ui-menu-item";

		var radio = doc.createElement("input");
		radio.type = "radio";
		radio.name = groupName || "ui-menu-radio";
		radio.checked = !!checked;
		radio.style.marginRight = "6px";
		radio.style.verticalAlign = "middle";

		row.appendChild(radio);
		row.appendChild(doc.createTextNode(label));

		row.onclick = function() {
			var inputs = self._node.getElementsByTagName("input");
			for (var i = 0; i < inputs.length; i++) {
				if (inputs[i].type === "radio" && inputs[i].name === radio.name) {
					inputs[i].checked = false;
				}
			}
			radio.checked = true;
			self.hide();
			if (fn) fn(radio);
		};
		

		this._node.appendChild(row);
		return radio;
	};

	PopupMenu.prototype.showAt = function(evtOrX, y) {
		stopDocEvent(this._win._doc);
		this.show();

		var doc = this._win._doc;
		var menuEl = this._node;
		var x = (typeof evtOrX === "object" && evtOrX !== null) ? evtOrX.clientX : Number(evtOrX || 0);
		var posY = (typeof evtOrX === "object" && evtOrX !== null) ? evtOrX.clientY : Number(y || 0);

		var panelW = doc.documentElement.clientWidth || doc.body.clientWidth;
		var panelH = doc.documentElement.clientHeight || doc.body.clientHeight;
		var menuW = menuEl.offsetWidth;
		var menuH = menuEl.offsetHeight;

		var finalX = (x + menuW > panelW) ? Math.max(4, x - menuW) : Math.max(4, x);
		var finalY = (posY + menuH > panelH) ? Math.max(4, posY - menuH) : Math.max(4, posY);

		menuEl.style.right = "auto";
		menuEl.style.left = finalX + "px";
		menuEl.style.top = finalY + "px";
		return this;
	};

	PopupMenu.prototype.showBelow = function(targetWidget) {
		stopDocEvent(this._win._doc);
		var isHidden = !this._node || /\bui-hidden\b/.test(this._node.className);
		if (!isHidden) {
			return this.hide();
		}
		if (!targetWidget || !targetWidget._node) return this.show();
		var rect = targetWidget._node.getBoundingClientRect();
		return this.showAt(rect.left, rect.bottom + 2);
	};
	
	PopupMenu.prototype.setRadio = function(groupName, index) {
		if (!this._node) return;
		var inputs = this._node.getElementsByTagName("input");
		var idx = 0;
		for (var i = 0; i < inputs.length; i++) {
			if (inputs[i].type === "radio" && inputs[i].name === groupName) {
				inputs[i].checked = (idx === index);
				idx++;
			}
		}
	};

	function SplitPane(parent) {
		Widget.call(this, parent, "div", { className: "ui-split" });
		this.left = new Widget(this, "div", { className: "ui-split-left" });
		this.right = new Widget(this, "div", { className: "ui-split-right" });
	}
	inherit(SplitPane, Widget);
	var _frameCounter = 0;

	function WebFrame(parent) {
		Widget.call(this, parent, "div", { className: "ui-webframe" });
	}
	inherit(WebFrame, Widget);

	WebFrame.prototype.onNavigate = function(fn) {
		this._onNavigate = fn;
		return this;
	};
	
	WebFrame.prototype.onSearch = function(fn) {
		this._onSearch = fn;
		return this;
	};

	var _imgDataCache = {};

	function fileToDataUri(fullPath) {
		if (_imgDataCache[fullPath]) return _imgDataCache[fullPath];
		if (!_fso.FileExists(fullPath)) return "";

		var ext = _fso.GetExtensionName(fullPath).toLowerCase();
		var mimeTypes = {
			png: "image/png",
			gif: "image/gif",
			jpg: "image/jpeg",
			jpeg: "image/jpeg",
			svg: "image/svg+xml",
			ico: "image/x-icon",
			bmp: "image/bmp"
		};
		var mime = mimeTypes[ext];
		if (!mime) return "";

		try {
			var stream = new ActiveXObject("ADODB.Stream");
			stream.Type = 1; // adTypeBinary
			stream.Open();
			stream.LoadFromFile(fullPath);
			var bin = stream.Read(-1);
			stream.Close();

			var xml = new ActiveXObject("MSXML2.DOMDocument.3.0");
			var el = xml.createElement("b64");
			el.dataType = "bin.base64";
			el.nodeTypedValue = bin;

			var dataUri = "data:" + mime + ";base64," + el.text.split("\r\n").join("");
			_imgDataCache[fullPath] = dataUri;
			return dataUri;
		} catch (e) {
			return "";
		}
	}

	function readUtf8File(fullPath) {
		if (!_fso.FileExists(fullPath)) return "";
		try {
			var stream = new ActiveXObject("ADODB.Stream");
			stream.Type = 2; // adTypeText
			stream.Charset = "utf-8";
			stream.Open();
			stream.LoadFromFile(fullPath);
			var text = stream.ReadText(-1);
			stream.Close();
			return text;
		} catch (e) {
			return "";
		}
	}

	WebFrame.prototype.loadFile = function(fullPath, customCss) {
		if (!fullPath) return this;
		fullPath = _fso.GetAbsolutePathName(fullPath);
		if (!_fso.FileExists(fullPath)) return this;

		this._currentFile = fullPath;
		this._customCss = customCss || "";
		var currentDir = _fso.GetParentFolderName(fullPath);

		// 1. Read local HTML file as UTF-8
		var html = readUtf8File(fullPath);

		// 2. Strip <script>, <object>/<embed>/<iframe/frame>, and inline on* handlers
		html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
		html = html.replace(/<(?:object|embed|applet|iframe|frame)\b[^<]*(?:(?!<\/(?:object|embed|applet|iframe|frame)>)<[^<]*)*<\/(?:object|embed|applet|iframe|frame)>/gi, "");
		html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

		// 3. Rewrite <a href="..."> to <a href="javascript:void(0)" data-href="..."> so IE makes it clickable without navigating
		html = html.replace(/<a\b([\s\S]*?)>/gi, function(fullTag, attrs) {
			var newAttrs = attrs.replace(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i, function(m, q1, q2, q3) {
				var hrefVal = q1 || q2 || q3 || "";
				return 'href="javascript:void(0)" data-href="' + hrefVal.replace(/"/g, "&quot;") + '"';
			});
			return "<a" + newAttrs + ">";
		});

		// 4. Inline relative <img src="..."> as Base64 data URIs (bypasses about:blank file:/// lockdown)
		html = html.replace(/<img\b([\s\S]*?)>/gi, function(fullTag, attrs) {
			var newAttrs = attrs.replace(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i, function(m, q1, q2, q3) {
				var srcVal = q1 || q2 || q3 || "";
				if (!srcVal || /^(?:data:|https?:|file:)/i.test(srcVal)) return m;
				var qPos = srcVal.indexOf("?");
				if (qPos !== -1) srcVal = srcVal.substring(0, qPos);
				var hPos = srcVal.indexOf("#");
				if (hPos !== -1) srcVal = srcVal.substring(0, hPos);

				var cleanRel = decodeURIComponent(srcVal).replace(/\//g, "\\");
				var imgPath = _fso.GetAbsolutePathName(_fso.BuildPath(currentDir, cleanRel));
				var dataUri = fileToDataUri(imgPath);
				return dataUri ? ('src="' + dataUri + '"') : m;
			});
			return "<img" + newAttrs + ">";
		});

		// Helper to load a CSS file, inline @import and url(...), and scope html/body to .ui-webframe
		function loadAndScopeCss(cssFilePath, depth) {
			if ((depth || 0) > 3 || !_fso.FileExists(cssFilePath)) return "";
			var cssText = readUtf8File(cssFilePath);
			if (!cssText) return "";
			var cssDir = _fso.GetParentFolderName(cssFilePath);

			// Inline @import "..." or @import url(...)
			cssText = cssText.replace(/@import\s+(?:url\(\s*)?['"]?([^'"\);\s]+)['"]?\s*\)?\s*;/gi, function(m, impPath) {
				if (!impPath || /^(?:https?:|data:)/i.test(impPath)) return "";
				var q = impPath.indexOf("?");
				if (q !== -1) impPath = impPath.substring(0, q);
				var impFull = _fso.GetAbsolutePathName(_fso.BuildPath(cssDir, decodeURIComponent(impPath).replace(/\//g, "\\")));
				return loadAndScopeCss(impFull, (depth || 0) + 1);
			});

			// Inline relative url(...) assets as Base64 data URIs
			cssText = cssText.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, function(um, quote, urlVal) {
				if (!urlVal || /^(?:data:|https?:|file:)/i.test(urlVal)) return um;
				var q = urlVal.indexOf("?");
				if (q !== -1) urlVal = urlVal.substring(0, q);
				var h = urlVal.indexOf("#");
				if (h !== -1) urlVal = urlVal.substring(0, h);
				var assetPath = _fso.GetAbsolutePathName(_fso.BuildPath(cssDir, decodeURIComponent(urlVal).replace(/\//g, "\\")));
				var assetUri = fileToDataUri(assetPath);
				return assetUri ? ('url("' + assetUri + '")') : um;
			});

			// Map `html` and `body` selectors to `.ui-webframe`
			cssText = cssText.replace(/(^|[},\s])(?:html|body)(?=[\s{,:])/gi, "$1.ui-webframe");
			return cssText;
		}

		// 5. Collect CSS across the entire HTML document and inject safely into <head>
		var outerDoc = this._win._doc;
		var headEl = outerDoc.getElementsByTagName("head")[0];

		var existingStyles = headEl.getElementsByTagName("style");
		for (var sIdx = existingStyles.length - 1; sIdx >= 0; sIdx--) {
			if (existingStyles[sIdx].className === "ui-doc-style-chunk") {
				headEl.removeChild(existingStyles[sIdx]);
			}
		}

		var combinedCss = "";
		if (!this._customCss) {
			html.replace(/<link\b[^>]*>/gi, function(linkTag) {
				if (!/\brel\s*=\s*["']?stylesheet["']?/i.test(linkTag)) return;
				var hrefM = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(linkTag);
				if (!hrefM) return;
				var cssHref = hrefM[1] || hrefM[2] || hrefM[3] || "";
				if (!cssHref || /^(?:https?:|data:)/i.test(cssHref)) return;
				var q = cssHref.indexOf("?");
				if (q !== -1) cssHref = cssHref.substring(0, q);
				var h = cssHref.indexOf("#");
				if (h !== -1) cssHref = cssHref.substring(0, h);
				var cssPath = _fso.GetAbsolutePathName(_fso.BuildPath(currentDir, decodeURIComponent(cssHref).replace(/\//g, "\\")));
				combinedCss += loadAndScopeCss(cssPath, 0) + "\n";
			});
		}

		html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, function(m, styleBody) {
			combinedCss += styleBody + "\n";
		});

		if (this._customCss) {
			combinedCss += this._customCss + "\n";
		}

		if (combinedCss) {
			// Strip comments and unwrap @media / @supports blocks so only flat selector { rules } remain
			var flatCss = combinedCss.replace(/\/\*[\s\S]*?\*\//g, "");
			flatCss = flatCss.replace(/@(?:media|supports|document)[^{]*\{([\s\S]*?\})\s*\}/gi, "$1");
			flatCss = flatCss.replace(/(^|[},\s])(?::root|html|body)(?=[\s{,:])/gi, "$1.ui-webframe");

			var styleEl = outerDoc.createElement("style");
			styleEl.className = "ui-doc-style-chunk";
			styleEl.type = "text/css";
			headEl.appendChild(styleEl);

			if (styleEl.styleSheet && styleEl.styleSheet.addRule) {
				var sheet = styleEl.styleSheet;
				var blocks = flatCss.split("}");
				for (var bIdx = 0; bIdx < blocks.length; bIdx++) {
					var blk = blocks[bIdx];
					var bracePos = blk.indexOf("{");
					if (bracePos === -1) continue;
					var selPart = blk.substring(0, bracePos).replace(/^\s+|\s+$/g, "");
					var declPart = blk.substring(bracePos + 1).replace(/^\s+|\s+$/g, "");
					if (!selPart || !declPart || selPart.charAt(0) === "@") continue;

					var sels = selPart.split(",");
					for (var s = 0; s < sels.length; s++) {
						var singleSel = sels[s].replace(/^\s+|\s+$/g, "");
						if (!singleSel) continue;
						try {
							sheet.addRule(singleSel, declPart);
						} catch (eRule) {}
					}
				}
			} else {
				styleEl.appendChild(outerDoc.createTextNode(flatCss));
			}
		}

		// 6. Extract <body> inner HTML (and preserve any class on <body>)
		var bodyTagMatch = /<body([^>]*)>([\s\S]*?)<\/body>/i.exec(html);
		var bodyAttrs = bodyTagMatch ? bodyTagMatch[1] : "";
		var bodyHtml = bodyTagMatch ? bodyTagMatch[2] : html;
		var bodyClassM = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(bodyAttrs);
		this._node.className = "ui-webframe" + (bodyClassM ? (" " + (bodyClassM[1] || bodyClassM[2])) : "");

		this._node.innerHTML = bodyHtml;
		this._node.scrollTop = 0;
		
		// Bind onsubmit directly on every <form> inside the loaded doc
		var forms = this._node.getElementsByTagName("form");
		for (var f = 0; f < forms.length; f++) {
			forms[f].onsubmit = this._node.onsubmit;
		}


		// 7. Handle clicks on [data-href] directly on this._node
		var outerDoc = this._win._doc;
		if (!this._clickBound) {
			this._clickBound = true;
			var self = this;
			this._node.onclick = function(e) {
				var evt = e || outerDoc.parentWindow.event;
				if (evt && evt.preventDefault) evt.preventDefault();
				var target = evt ? (evt.srcElement || evt.target) : null;

				while (target && target !== self._node && target.nodeType === 1 && target.tagName.toUpperCase() !== "A") {
					target = target.parentNode;
				}
				if (!target || target === self._node || target.nodeType !== 1) return;

				var rawHref = target.getAttribute("data-href");
				if (!rawHref) return false;

				if (/^\s*javascript:/i.test(rawHref)) return false;

				// Handle same-page #anchor links
				if (rawHref.charAt(0) === "#") {
					var anchorName = rawHref.substring(1);
					var anchorEl = outerDoc.getElementById(anchorName) || outerDoc.getElementsByName(anchorName)[0];
					if (anchorEl) anchorEl.scrollIntoView(true);
					return false;
				}

				// Ignore external http(s) links
				if (/^https?:\/\//i.test(rawHref)) return false;

				var hashIdx = rawHref.indexOf("#");
				var pathPart = (hashIdx !== -1) ? rawHref.substring(0, hashIdx) : rawHref;
				var hashPart = (hashIdx !== -1) ? rawHref.substring(hashIdx + 1) : "";

				var qIdx = pathPart.indexOf("?");
				if (qIdx !== -1) pathPart = pathPart.substring(0, qIdx);

				var relTarget = decodeURIComponent(pathPart).replace(/\//g, "\\");
				var dir = _fso.GetParentFolderName(self._currentFile);
				var nextFile = relTarget
					? _fso.GetAbsolutePathName(_fso.BuildPath(dir, relTarget))
					: self._currentFile;

				if (_fso.FolderExists(nextFile)) {
					nextFile = _fso.BuildPath(nextFile, "index.html");
				}

				if (_fso.FileExists(nextFile)) {
					self.loadFile(nextFile, self._customCss);
					if (self._onNavigate) self._onNavigate(nextFile);
					if (hashPart) {
						var targetAnchor = outerDoc.getElementById(hashPart) || outerDoc.getElementsByName(hashPart)[0];
						if (targetAnchor) targetAnchor.scrollIntoView(true);
					}
				}
				return false;
			};
			
			this._node.onsubmit = function(e) {
				var evt = e || outerDoc.parentWindow.event;
				if (evt && evt.preventDefault) evt.preventDefault();
				if (evt) evt.returnValue = false;

				var form = evt ? (evt.srcElement || evt.target) : null;
				while (form && form !== self._node && form.nodeType === 1 && form.tagName.toUpperCase() !== "FORM") {
					form = form.parentNode;
				}
				if (!form || form === self._node) return false;

				// Find the first text/search input inside the submitted form
				var inputs = form.getElementsByTagName("input");
				var query = "";
				for (var i = 0; i < inputs.length; i++) {
					var t = (inputs[i].type || "text").toLowerCase();
					if (t === "text" || t === "search") {
						query = inputs[i].value || "";
						break;
					}
				}

				if (self._onSearch && query) {
					self._onSearch(query);
				}
				return false;
			};

		}

		return this;
	};
	
	function GridView(parent, cfg) {
		cfg = cfg || {};
		Widget.call(this, parent, "div", { className: "ui-grid-container" });

		this._rows = [];
		this._filtered = [];
		this._columns = cfg.columns || null; // Optional explicit array of column keys; auto-detected if omitted
		this._sortCol = null;
		this._sortAsc = true;
		this._selectedMap = {};
		this._multiSelect = (cfg.multiSelect !== false);
		this._onSubmit = cfg.onSubmit || null;
		this._onSelect = cfg.onSelect || null;

		var self = this;

		// Use an existing TextBox if passed in cfg.filterBox; otherwise create one
		if (cfg.filterBox) {
			this._filterBox = cfg.filterBox;
			this._filterBox.on("keyup", function() {
				self._applyFilter();
			});
		} else if (cfg.showFilter !== false) {
			var bar = new HBox(this);
			this._filterBox = new TextBox(bar, cfg.placeholder || "Filter...").on("keyup", function() {
				self._applyFilter();
			});
		} else {
			this._filterBox = null;
		}
		// Scrollable Table Viewport
		this._wrap = new Widget(this, "div", {
			className: "ui-grid-wrap",
			style: cfg.height ? ("height:" + cfg.height + ";") : "height:220px;"
		});

		if (cfg.rows) {
			this.setData(cfg.rows, cfg.columns);
		}
	}
	inherit(GridView, Widget);

	function normalizeColumns(columns, firstRow) {
		var out = [];
		var k;
		if (!columns) {
			if (firstRow && typeof firstRow === "object") {
				for (k in firstRow) {
					if (firstRow.hasOwnProperty(k)) {
						out.push({ label: k, key: k });
					}
				}
			}
			return out;
		}

		// Case 1: Array of strings ["line", "desc", "tag"] or objects [{ label: "Line", key: "line" }]
		if (columns instanceof Array || (typeof columns.length === "number" && typeof columns !== "string")) {
			for (var i = 0; i < columns.length; i++) {
				var col = columns[i];
		 		if (typeof col === "string") {
					out.push({ label: col, key: col });
				} else if (col && col.key) {
					out.push({ label: col.label || col.key, key: col.key });
				}
			}
			return out;
		}

		// Case 2: Mapping object { "Line": "line", "Description": "desc", "Tag": "tag" }
		if (typeof columns === "object") {
			for (k in columns) {
				if (columns.hasOwnProperty(k)) {
					out.push({ label: k, key: columns[k] });
				}
			}
		
		} else if (col && col.key) {
 				var normCol = { label: col.label || col.key, key: col.key };
 				for (var prop in col) {
 					if (col.hasOwnProperty(prop) && prop !== "label" && prop !== "key") {
 						normCol[prop] = col[prop];
 					}
 				}
 				out.push(normCol);
 			}
		return out;
	};

	GridView.prototype.setData = function(rows, columns) {
		this._rows = rows || [];
		this._selectedMap = {};

		if (columns) {
			this._colSpecs = normalizeColumns(columns, this._rows[0]);
		} else if (!this._colSpecs && this._rows.length > 0) {
			this._colSpecs = normalizeColumns(this._columns, this._rows[0]);
		}

		this._applyFilter();
		return this;
	};
	
	GridView.prototype.sortBy = function(key, asc) {
		this._sortCol = key || null;
		this._sortAsc = (asc !== false);
		if (this._sortCol) this._applySort();
		this._renderTable();
	};

	GridView.prototype._applySort = function() {
		if (!this._sortCol) return;
		sortObjectsByKey(this._filtered, this._sortCol, this._sortAsc);
	};

	GridView.prototype._applyFilter = function() {
		var q = this._filterBox ? this._filterBox.getValue().replace(/^\s+|\s+$/g, "").toLowerCase() : "";
		var cols = this._colSpecs || [];
		var out = [];

		if (!q) {
			for (var i = 0; i < this._rows.length; i++) {
				out.push(this._rows[i]);
			}
			this._filtered = out;
		} else {
			var words = q.split(/\s+/);
			for (var i = 0; i < this._rows.length; i++) {
				var row = this._rows[i];
				var rowText = "";
				for (var c = 0; c < cols.length; c++) {
					var val = row[cols[c].key];
					if (val !== null && val !== undefined) rowText += " " + String(val);
				}
				rowText = rowText.toLowerCase();

				var ok = true;
				for (var w = 0; w < words.length; w++) {
					if (rowText.indexOf(words[w]) === -1) { ok = false; break; }
				}
				if (ok) out.push(row);
			}
			this._filtered = out;
		}

		this._applySort();
		this._renderTable();
	};

	GridView.prototype._renderTable = function() {
		var doc = this._win._doc;
		var cols = this._colSpecs || [];
		var rows = this._filtered;
		var self = this;

		this._wrap.clear();
		if (cols.length === 0) return;

		var table = doc.createElement("table");
		table.className = "ui-grid-table";

		// Header Row (uses colSpec.label for display, colSpec.key for sorting)
		var thead = doc.createElement("thead");
		var headTr = doc.createElement("tr");
		for (var c = 0; c < cols.length; c++) {
			(function(colSpec) {
				var th = doc.createElement("th");
				th.className = "ui-grid-th";
				for (var k in colSpec) {
					if (colSpec.hasOwnProperty(k) && k !== "label" && k !== "key") {
						if (k === "class" || k === "className") th.className += " " + colSpec[k];
						else th.setAttribute(k, colSpec[k]);
					}
				}
				var indicator = (self._sortCol === colSpec.key) ? (self._sortAsc ? " ▲" : " ▼") : "";
				th.appendChild(doc.createTextNode(colSpec.label + indicator));
				th.onclick = function() {
					if (self._sortCol === colSpec.key) {
						self._sortAsc = !self._sortAsc;
					} else {
						self._sortCol = colSpec.key;
						self._sortAsc = true;
					}
					self._applySort();
					self._renderTable();
				};
				headTr.appendChild(th);
			})(cols[c]);
		}
		thead.appendChild(headTr);
		table.appendChild(thead);

		// Data Rows (uses colSpec.key to read rowObj[key])
		var tbody = doc.createElement("tbody");
		for (var r = 0; r < rows.length; r++) {
			(function(rowObj, rowIdx) {
				var tr = doc.createElement("tr");
				tr.className = "ui-grid-tr" + (self._selectedMap[rowIdx] ? " ui-grid-tr-selected" : "");

				for (var c = 0; c < cols.length; c++) {
					var td = doc.createElement("td");
					td.className = "ui-grid-td";
					var cellVal = rowObj[cols[c].key];
					var text = "";
					if (cellVal !== null && cellVal !== undefined) {
						try {
							text = String(cellVal);
						} catch (e) {
							text = "[COM Object]";
						}
					}
					td.title = text;
					td.appendChild(doc.createTextNode(text));
					tr.appendChild(td);
				}

				tr.onclick = function(e) {
					var evt = e || doc.parentWindow.event;
					if (!self._multiSelect || !(evt && evt.ctrlKey)) {
						self._selectedMap = {};
					}
					self._selectedMap[rowIdx] = !self._selectedMap[rowIdx];
					self._renderTable();
					if (self._onSelect) self._onSelect(self.getSelected());
				};

				tr.ondblclick = function() {
					self._selectedMap = {};
					self._selectedMap[rowIdx] = true;
					self._renderTable();
					if (self._onSubmit) self._onSubmit(self.getSelected());
				};

				tbody.appendChild(tr);
			})(rows[r], r);
		}
		table.appendChild(tbody);
		this._wrap._node.appendChild(table);
	};


	GridView.prototype.getSelected = function() {
		var out = [];
		for (var idx in this._selectedMap) {
			if (this._selectedMap.hasOwnProperty(idx) && this._selectedMap[idx]) {
				out.push(this._filtered[Number(idx)]);
			}
		}
		return out;
	};

	GridView.prototype.onSelect = function(fn) { this._onSelect = fn; return this; };
	GridView.prototype.onSubmit = function(fn) { this._onSubmit = fn; return this; };

	function copyCanvasToClipboard(canvas, doc) {
		doc = doc || document;
		var dataUrl = canvas.toDataURL("image/png");

		// 1. Fast native MSHTML ControlRange copy
		var img = doc.createElement("img");
		img.src = dataUrl;
		doc.body.appendChild(img);
		try {
			var range = doc.body.createControlRange();
			range.add(img);
			if (range.execCommand("Copy")) {
				doc.body.removeChild(img);
				return true;
			}
		} catch (e) {}
		if (img.parentNode) doc.body.removeChild(img);

		// 2. Fallback: write PNG to %TEMP% and copy bitmap via PowerShell
		try {
			var b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
			var xml = new ActiveXObject("MSXML2.DOMDocument.3.0");
			var el = xml.createElement("b64");
			el.dataType = "bin.base64";
			el.text = b64;

			var tmpPng = _fso.BuildPath(_fso.GetSpecialFolder(2), "jn_sketch_clip.png");
			var stream = new ActiveXObject("ADODB.Stream");
			stream.Type = 1;
			stream.Open();
			stream.Write(el.nodeTypedValue);
			stream.SaveToFile(tmpPng, 2);
			stream.Close();

			var shell = new ActiveXObject("WScript.Shell");
			var psCmd = 'powershell -NoProfile -STA -Command "' +
				'Add-Type -AssemblyName System.Windows.Forms,System.Drawing; ' +
				'$img = [System.Drawing.Image]::FromFile(\'' + tmpPng.replace(/'/g, "''") + '\'); ' +
				'[System.Windows.Forms.Clipboard]::SetImage($img); ' +
				'$img.Dispose()"';
			shell.Run(psCmd, 0, true);
			return true;
		} catch (e2) {
			return false;
		}
	}

	function drawArrowHead(ctx, fromX, fromY, toX, toY, lineWidth) {
		var headLen = Math.max(10, lineWidth * 4);
		var angle = Math.atan2(toY - fromY, toX - fromX);
		ctx.beginPath();
		ctx.moveTo(toX, toY);
		ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
		ctx.moveTo(toX, toY);
		ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
		ctx.stroke();
	}

	function SketchPad(parent, cfg) {
		cfg = cfg || {};
		Widget.call(this, parent, "div", { className: "ui-sketch-root" });

		var doc = this._win._doc;
		var self = this;

		this._tool = "freehand";
		this._color = cfg.color || "#00cc00";
		this._sizes = [2, 5, 10, 18];
		this._sizeIdx = 0;
		this._eraser = false;
		this._drawing = false;
		this._startX = 0;
		this._startY = 0;
		this._snapshot = null;
		this._undoStack = [];
		this._redoStack = [];
		this._onCopyExit = cfg.onCopyExit || null;

		var w = cfg.width || 520;
		var h = cfg.height || 340;

		// Row 1: Shape Tools
		var row1 = new HBox(this);
		row1._node.className += " ui-sketch-toolbar";
		var toolDefs = [
			{ id: "freehand", label: "Freehand" },
			{ id: "line",     label: "Line" },
			{ id: "rect",     label: "Rectangle" },
			{ id: "ellipse",  label: "Ellipse" },
			{ id: "arrow",    label: "Arrow" }
		];
		this._toolBtns = {};
		for (var i = 0; i < toolDefs.length; i++) {
			(function(td) {
				var btn = doc.createElement("button");
				btn.type = "button";
				btn.className = "ui-sketch-btn" + (td.id === self._tool ? " ui-sketch-btn-active" : "");
				btn.appendChild(doc.createTextNode(td.label));
				btn.onclick = function() {
					self._eraser = false;
					self._updateEraserBtn();
					self.setTool(td.id);
				};
				row1._node.appendChild(btn);
				self._toolBtns[td.id] = btn;
			})(toolDefs[i]);
		}

		// Row 2: Actions (Eraser, Undo, Redo, Thickness, Clear, Copy & Exit)
		var row2 = new HBox(this);
		row2._node.className += " ui-sketch-toolbar";

		function makeActionBtn(label, onClick) {
			var b = doc.createElement("button");
			b.type = "button";
			b.className = "ui-sketch-btn";
			b.appendChild(doc.createTextNode(label));
			b.onclick = onClick;
			row2._node.appendChild(b);
			return b;
		}

		this._eraserBtn = makeActionBtn("Eraser: Off", function() {
			self._eraser = !self._eraser;
			self._updateEraserBtn();
		});

		makeActionBtn("Undo", function() { self.undo(); });
		makeActionBtn("Redo", function() { self.redo(); });

		this._thickBtn = makeActionBtn("Thickness (" + this._sizes[0] + ")", function() {
			self._sizeIdx = (self._sizeIdx + 1) % self._sizes.length;
			self._thickBtn.innerHTML = "";
			self._thickBtn.appendChild(doc.createTextNode("Thickness (" + self._sizes[self._sizeIdx] + ")"));
		});

		makeActionBtn("Clear", function() {
			self._pushUndo();
			self.clearCanvas();
		});

		makeActionBtn("Copy & Exit", function() {
			var ok = copyCanvasToClipboard(self._canvas, doc);
			if (!ok) {
				alert("Failed to copy sketch to clipboard.");
			}
			if (self._onCopyExit) {
				self._onCopyExit(ok);
			} else if (self._win && self._win.hide) {
				self._win.hide();
			}
		});

		// Row 3: Dedicated Color Palette Bar (prevents overlapping buttons)
		var row3 = new HBox(this);
		row3._node.className += " ui-sketch-toolbar";
		var colors = ["#000000", "#e51400", "#00cc00", "#0050ef", "#f0a30a", "#aa00ff", "#00aba9", "#ffffff"];
		this._swatches = [];
		for (var c = 0; c < colors.length; c++) {
			(function(hex) {
				var sw = doc.createElement("span");
				sw.className = "ui-sketch-swatch" + (hex === self._color ? " ui-sketch-swatch-active" : "");
				sw.style.backgroundColor = hex;
				sw.title = hex;
				sw.onclick = function() {
					self._eraser = false;
					self._updateEraserBtn();
					self._color = hex;
					for (var s = 0; s < self._swatches.length; s++) {
						self._swatches[s].className = "ui-sketch-swatch";
					}
					sw.className = "ui-sketch-swatch ui-sketch-swatch-active";
				};
				row3._node.appendChild(sw);
				self._swatches.push(sw);
			})(colors[c]);
		}

		// Canvas Viewport
		var wrap = new Widget(this, "div", { className: "ui-sketch-canvas-wrap" });
		var canvas = doc.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		canvas.className = "ui-sketch-canvas";
		wrap._node.appendChild(canvas);

		this._canvas = canvas;
		this._ctx = canvas.getContext("2d");
		this.clearCanvas();

		// Pointer Event Handlers
		function getPos(e) {
			var evt = e || doc.parentWindow.event;
			var rect = canvas.getBoundingClientRect();
			return {
				x: evt.clientX - rect.left,
				y: evt.clientY - rect.top
			};
		}

		canvas.onmousedown = function(e) {
			var pos = getPos(e);
			self._drawing = true;
			self._startX = pos.x;
			self._startY = pos.y;
			self._pushUndo();
			self._snapshot = self._ctx.getImageData(0, 0, canvas.width, canvas.height);

			self._ctx.lineCap = "round";
			self._ctx.lineJoin = "round";
			self._ctx.lineWidth = self._sizes[self._sizeIdx];
			self._ctx.strokeStyle = self._eraser ? "#ffffff" : self._color;

			if (self._tool === "freehand" || self._eraser) {
				self._ctx.beginPath();
				self._ctx.moveTo(pos.x, pos.y);
				// Draw a dot immediately on single click
				self._ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
				self._ctx.stroke();
			}
		};

		canvas.onmousemove = function(e) {
			if (!self._drawing) return;
			var pos = getPos(e);
			var ctx = self._ctx;

			if (self._tool === "freehand" || self._eraser) {
				ctx.lineTo(pos.x, pos.y);
				ctx.stroke();
				return;
			}

			// Restore pre-drag snapshot for live shape preview
			ctx.putImageData(self._snapshot, 0, 0);
			var dx = pos.x - self._startX;
			var dy = pos.y - self._startY;

			if (self._tool === "line") {
				ctx.beginPath();
				ctx.moveTo(self._startX, self._startY);
				ctx.lineTo(pos.x, pos.y);
				ctx.stroke();
			} else if (self._tool === "arrow") {
				ctx.beginPath();
				ctx.moveTo(self._startX, self._startY);
				ctx.lineTo(pos.x, pos.y);
				ctx.stroke();
				drawArrowHead(ctx, self._startX, self._startY, pos.x, pos.y, ctx.lineWidth);
			} else if (self._tool === "rect") {
				ctx.strokeRect(self._startX, self._startY, dx, dy);
			} else if (self._tool === "ellipse") {
				var cx = self._startX + dx / 2;
				var cy = self._startY + dy / 2;
				var rx = Math.abs(dx / 2);
				var ry = Math.abs(dy / 2);
				ctx.save();
				ctx.beginPath();
				ctx.translate(cx - rx, cy - ry);
				ctx.scale(rx || 1, ry || 1);
				ctx.arc(1, 1, 1, 0, 2 * Math.PI, false);
				ctx.restore();
				ctx.stroke();
			}
		};

		var endStroke = function() {
			self._drawing = false;
		};
		canvas.onmouseup = endStroke;
		canvas.onmouseleave = endStroke;
	}
	inherit(SketchPad, Widget);

	SketchPad.prototype.setTool = function(toolId) {
		this._tool = toolId;
		for (var k in this._toolBtns) {
			if (this._toolBtns.hasOwnProperty(k)) {
				this._toolBtns[k].className = "ui-sketch-btn" + (k === toolId ? " ui-sketch-btn-active" : "");
			}
		}
		return this;
	};

	SketchPad.prototype._updateEraserBtn = function() {
		this._eraserBtn.innerHTML = "";
		this._eraserBtn.appendChild(this._win._doc.createTextNode(this._eraser ? "Eraser: On" : "Eraser: Off"));
		this._eraserBtn.className = "ui-sketch-btn" + (this._eraser ? " ui-sketch-btn-active" : "");
	};

	SketchPad.prototype.clearCanvas = function() {
		this._ctx.fillStyle = "#ffffff";
		this._ctx.fillRect(0, 0, this._canvas.width, this._canvas.height);
	};

	SketchPad.prototype._pushUndo = function() {
		if (this._undoStack.length >= 25) this._undoStack.shift();
		this._undoStack.push(this._ctx.getImageData(0, 0, this._canvas.width, this._canvas.height));
		this._redoStack = [];
	};

	SketchPad.prototype.undo = function() {
		if (this._undoStack.length === 0) return;
		this._redoStack.push(this._ctx.getImageData(0, 0, this._canvas.width, this._canvas.height));
		var prev = this._undoStack.pop();
		this._ctx.putImageData(prev, 0, 0);
	};

	SketchPad.prototype.redo = function() {
		if (this._redoStack.length === 0) return;
		this._undoStack.push(this._ctx.getImageData(0, 0, this._canvas.width, this._canvas.height));
		var next = this._redoStack.pop();
		this._ctx.putImageData(next, 0, 0);
	};
	
	function buildLayout(parent, spec) {
		spec = spec || {};
		var items = spec.items || {};
		var refs = {};

		function isWrapped(s) {
			var depth = 0;
			for (var i = 0; i < s.length; i++) {
				if (s.charAt(i) === "(") depth++;
				else if (s.charAt(i) === ")") depth--;
				if (depth === 0 && i < s.length - 1) return false;
			}
			return depth === 0;
		}

		function splitTopLevel(s, sep) {
			var out = [], depth = 0, start = 0;
			for (var i = 0; i < s.length; i++) {
				var ch = s.charAt(i);
				if (ch === "(") depth++;
				else if (ch === ")") depth--;
				else if (ch === sep && depth === 0) {
					out.push(s.substring(start, i));
					start = i + 1;
				}
			}
			out.push(s.substring(start));
			return out;
		}

		function parseExpr(str) {
			str = str.replace(/^\s+|\s+$/g, "");
			while (str.charAt(0) === "(" && str.charAt(str.length - 1) === ")" && isWrapped(str)) {
				str = str.substring(1, str.length - 1).replace(/^\s+|\s+$/g, "");
			}
			var vParts = splitTopLevel(str, "/");
			if (vParts.length > 1) {
				var vList = [];
				for (var i = 0; i < vParts.length; i++) vList.push(parseExpr(vParts[i]));
				return { kind: "vbox", children: vList };
			}
			var hParts = splitTopLevel(str, "|");
			if (hParts.length > 1) {
				var hList = [];
				for (var j = 0; j < hParts.length; j++) hList.push(parseExpr(hParts[j]));
				return { kind: "hbox", children: hList };
			}
			var colon = str.indexOf(":");
			return {
				kind: "item",
				name: colon !== -1 ? str.substring(0, colon) : str,
				width: colon !== -1 ? str.substring(colon + 1) : null
			};
		}

		function renderNode(node, container) {
			if (node.kind === "vbox") {
				var vb = new VBox(container);
				for (var i = 0; i < node.children.length; i++) renderNode(node.children[i], vb);
				return vb;
			}
			if (node.kind === "hbox") {
				var hb = new HBox(container);
				for (var j = 0; j < node.children.length; j++) renderNode(node.children[j], hb);
				return hb;
			}

			var cfg = items[node.name] || {};
			var w = null;

			if (cfg.type === "textbox") {
				w = new TextBox(container, cfg.placeholder);
				if (cfg.onkeyup) w.on("keyup", cfg.onkeyup);
				if (cfg.onchange) w.on("change", cfg.onchange);
			} else if (cfg.type === "button") {
				w = new IconButton(container, cfg.icon, cfg.title);
				if (cfg.menu) {
					var pm = new PopupMenu(parent._win || parent);
					for (var m = 0; m < cfg.menu.length; m++) {
						var mi = cfg.menu[m];
						if (mi.type === "checkbox") pm.addCheckboxItem(mi.text, mi.checked, mi.onclick);
						else if (mi.type === "radio") pm.addRadioItem(mi.text, mi.group, mi.checked, mi.onclick);
						else pm.addItem(mi.text, mi.onclick);
					}
					w._menu = pm;
					w.on("click", function() { pm.showBelow(w); });
				} else if (cfg.onclick) {
					w.on("click", cfg.onclick);
				}
			} else if (cfg.type === "label") {
				w = new Label(container, cfg.text, cfg.className);
			} else if (cfg.type === "grid") {
				w = new GridView(container, cfg);
			}

			if (w && node.width && w._node && w._node.parentNode) {
				w._node.parentNode.style.width = node.width + "px";
			}
			if (w) refs[node.name] = w;
			return w;
		}

		renderNode(parseExpr(spec.layout || ""), parent);
		return refs;
	}



	// --- Public API ---
	NPPUI = {
		build: 		buildLayout,
		DockPanel: 	DockPanel,
		GridView: 	GridView,
		HBox: 		HBox,
		IconButton: 	IconButton,
		Label: 		Label,
		ListView: 	ListView,
		PopupMenu: 	PopupMenu,
		resolveIcon: 	resolveIconSrc,
		SketchPad:	SketchPad,
		sortBy: 	sortObjectsByKey,
		SplitPane: 	SplitPane,
		TextBox: 	TextBox,
		VBox: 		VBox,
		WebFrame: 	WebFrame,
		Widget: 	Widget
	};
})();
