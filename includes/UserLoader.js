/*  Visit my other projects on github  */
/* https://github.com/josipdrazin/html-slideshow-builder */
/* https://github.com/josipdrazin/npp-edge-dock */
/* https://github.com/josipdrazin/jn-npp-ui */
/* https://github.com/josipdrazin/npui-json-inspector */
/* https://github.com/josipdrazin/npui-outliner-ext */


(function() {
	if (!Array.prototype.filter) {
		Array.prototype.filter = function(predicate, ctx) {
			var out = [];
			for (var i = 0; i < this.length; i++) {
				if (predicate.call(ctx, this[i], i, this)) {
					out.push(this[i]);
				}
			}
			return out;
		};
	}

	if (!Array.prototype.grep) {
		Array.prototype.grep = function(pattern, invert) {
			var isRegex = (pattern && typeof pattern.test === "function");
			var isFn = (typeof pattern === "function" && !isRegex);

			if (!isRegex && !isFn) {
				var str = String(pattern);
				if (str.indexOf("*") !== -1 || str.indexOf("?") !== -1) {
					var escaped = str.replace(/([.+^=!:${}()|\[\]\/\\])/g, "\\$1")
							 .replace(/\*/g, ".*")
							 .replace(/\?/g, ".");
					pattern = new RegExp(escaped, "i");
					isRegex = true;
				}
			}

			var query = (!isRegex && !isFn) ? String(pattern).toLowerCase() : "";

			return this.filter(function(item) {
				var matched = false;
				if (isFn) {
					matched = !!pattern(item);
				} else if (isRegex) {
					pattern.lastIndex = 0;
					matched = pattern.test(String(item));
				} else {
					matched = (String(item).toLowerCase().indexOf(query) !== -1);
				}
				return invert ? !matched : matched;
			});
		};
	}

	var _fso = (typeof fso !== "undefined" && fso) ? fso : new ActiveXObject("Scripting.FileSystemObject");

	if (typeof Editor === "undefined" || !Editor.pluginConfigDir) return;

	var userBaseDir     = _fso.BuildPath(Editor.pluginConfigDir, "jN");
	var userIncludesDir = _fso.BuildPath(userBaseDir, "includes");
	var userIconsDir    = _fso.BuildPath(userBaseDir, "icons");
	var userConfigDir   = _fso.BuildPath(userBaseDir, "config");
	var userToolsDir    = _fso.BuildPath(userBaseDir, "tools");

	if (!_fso.FolderExists(userBaseDir))     _fso.CreateFolder(userBaseDir);
	if (!_fso.FolderExists(userIncludesDir)) _fso.CreateFolder(userIncludesDir);
	if (!_fso.FolderExists(userIconsDir))    _fso.CreateFolder(userIconsDir);
	if (!_fso.FolderExists(userConfigDir))   _fso.CreateFolder(userConfigDir);
	if (!_fso.FolderExists(userToolsDir))    _fso.CreateFolder(userToolsDir);

	function readUtf8(fullPath) {
		if (!_fso.FileExists(fullPath)) return "";
		var stream = new ActiveXObject("ADODB.Stream");
		stream.Type = 2;
		stream.Charset = "utf-8";
		stream.Open();
		stream.LoadFromFile(fullPath);
		var text = stream.ReadText(-1);
		stream.Close();
		return text;
	}

	function writeUtf8(fullPath, text) {
		var stream = new ActiveXObject("ADODB.Stream");
		stream.Type = 2;
		stream.Charset = "utf-8";
		stream.Open();
		stream.WriteText(text);
		stream.SaveToFile(fullPath, 2);
		stream.Close();
	}

	var _menus = {};
	var _toolActions = {};
	var _toolCleanups = {};

	UserJN = {
		baseDir: userBaseDir,
		includesDir: userIncludesDir,
		iconsDir: userIconsDir,
		configDir: userConfigDir,
		toolsDir: userToolsDir,

		require: function(relPath) {
			var fullPath = _fso.GetAbsolutePathName(_fso.BuildPath(userIncludesDir, relPath));
			if (_fso.FileExists(fullPath)) {
				require(fullPath);
			}
		},

		requireTool: function(relPath) {
			var fullPath = _fso.GetAbsolutePathName(_fso.BuildPath(userToolsDir, relPath));
			if (!_fso.FileExists(fullPath)) {
				fullPath = _fso.GetAbsolutePathName(_fso.BuildPath(userIncludesDir, relPath));
			}
			if (_fso.FileExists(fullPath)) {
				require(fullPath);
			}
		},

		getMenu: function(menuName) {
			if (_menus[menuName]) return _menus[menuName];
			var m = Editor.addMenu(menuName);
			_menus[menuName] = m;
			return m;
		},

		getPath: function(subFolder, fileName) {
			var dir = subFolder ? _fso.BuildPath(userBaseDir, subFolder) : userBaseDir;
			if (!_fso.FolderExists(dir)) _fso.CreateFolder(dir);
			return fileName ? _fso.BuildPath(dir, fileName) : dir;
		},

		readJson: function(fileName, fallback) {
			var fullPath = _fso.FileExists(fileName) ? fileName : _fso.BuildPath(userConfigDir, fileName);
			if (!_fso.FileExists(fullPath)) return fallback;
			try {
				var raw = readUtf8(fullPath);
				return raw ? eval("(" + raw + ")") : fallback;
			} catch (e) {
				return fallback;
			}
		},

		registerTool: function(id, actionFn) {
			_toolActions[id] = actionFn;
		},
		
		reloadTool: function(relPath) {
			var fullPath = _fso.GetAbsolutePathName(_fso.BuildPath(userToolsDir, relPath));
			if (!_fso.FileExists(fullPath)) {
				fullPath = _fso.GetAbsolutePathName(_fso.BuildPath(userIncludesDir, relPath));
			}
			if (_fso.FileExists(fullPath)) {
				var code = readUtf8(fullPath);
				if (code) {
					// Indirect eval executes in the global scope, just like require()
					(1, eval)(code);
				}
			}
		},
		
		// Add these methods to UserJN:
		registerCleanup: function(id, cleanupFn) {
			_toolCleanups[id] = cleanupFn;
		},

		reloadToolById: function(id) {
			var item = UserJN.getToolConfig(id);
			if (!item || !item.script) return false;

			// 1. Run the tool's cleanup hook first (clear widgets, remove listeners, etc.)
			if (_toolCleanups[id]) {
				try { _toolCleanups[id](); } catch (e) {}
			}

			// 2. Re-evaluate the script from disk via include()
			
			UserJN.reloadTool(item.script);
			return true;
		},

		initToolsMenu: function() {
			var toolsJsonPath = _fso.BuildPath(userConfigDir, "tools.json");
			// Create starter tools.json automatically if missing
			if (!_fso.FileExists(toolsJsonPath)) {
				writeUtf8(toolsJsonPath,
					'[\n' +
					'\t{ "id": "bookmarks", "text": "Toggle Comment Bookmarks", "script": "CommentBookmarks.js", "enabled": true },\n' +
					'\t{ "id": "docs",      "text": "Toggle Offline Docs Viewer", "script": "DocsViewer.js", "enabled": true },\n' +
					'\t{ "id": "sketch",    "text": "Toggle Quick Sketch Pad", "script": "SketchPad.js", "enabled": true }\n' +
					']'
				);
			}

			var tools = UserJN.readJson("tools.json", []);
			var menu = UserJN.getMenu("User Tools");

			for (var i = 0; i < tools.length; i++) {
				(function(item) {
					if (item.enabled === false) return;
					var runTool = function() {
						if (!_toolActions[item.id] && item.script) {
							UserJN.requireTool(item.script);
						}
						if (_toolActions[item.id]) {
							_toolActions[item.id]();
						} else {
							alert("Tool action not registered: " + item.id);
						}
					};

					menu.addItem({
						text: item.text,
						cmd: runTool
					});

					// Auto-run at startup if "startup": true in tools.json
					if (item.startup === true) {
						runTool();
					}
				})(tools[i]);
			}
			menu.addSeparator();
			menu.addItem({
			    text: "Reload All Active Tools",
			    cmd: function() {
				var currentTools = UserJN.readJson("tools.json", []);
				var count = 0;
				for (var j = 0; j < currentTools.length; j++) {
				    var t = currentTools[j];
				    if (t.enabled !== false && _toolActions[t.id]) {
					if (UserJN.reloadToolById(t.id)) count++;
				    }
				}
				alert("Reloaded " + count + " tool(s).");
			    }
			});
		}
	};
	 
	function serializeJson(val, indent) {
		var pad = "";
		for (var p = 0; p < indent; p++) pad += "\t";
		var nextPad = pad + "\t";

		if (val === null) return "null";
		var t = typeof val;
		if (t === "number" || t === "boolean") return String(val);
		if (t === "string") {
			return '"' + val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
			                .replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t") + '"';
		}
		if (val instanceof Array) {
			if (val.length === 0) return "[]";
			var arrParts = [];
			for (var i = 0; i < val.length; i++) {
				arrParts.push(nextPad + serializeJson(val[i], indent + 1));
			}
			return "[\n" + arrParts.join(",\n") + "\n" + pad + "]";
		}
		if (t === "object") {
			var objParts = [];
			for (var k in val) {
				if (val.hasOwnProperty(k) && typeof val[k] !== "function" && val[k] !== undefined) {
					objParts.push(nextPad + serializeJson(String(k), 0) + ": " + serializeJson(val[k], indent + 1));
				}
			}
			if (objParts.length === 0) return "{}";
			return "{\n" + objParts.join(",\n") + "\n" + pad + "}";
		}
		return "null";
	}

	UserJN.writeJson = function(fileName, obj) {
		var fullPath = _fso.FileExists(fileName) ? fileName : _fso.BuildPath(userConfigDir, fileName);
		writeUtf8(fullPath, serializeJson(obj, 0));
	};

	// Helper to read/update a single tool's entry in config\tools.json
	UserJN.getToolConfig = function(id) {
		var tools = UserJN.readJson("tools.json", []);
		for (var i = 0; i < tools.length; i++) {
			if (tools[i].id === id) return tools[i];
		}
		return null;
	};

	UserJN.setToolConfig = function(id, patch) {
		var tools = UserJN.readJson("tools.json", []);
		for (var i = 0; i < tools.length; i++) {
			if (tools[i].id === id) {
				for (var k in patch) {
					if (patch.hasOwnProperty(k)) tools[i][k] = patch[k];
				}
				UserJN.writeJson("tools.json", tools);
				return tools[i];
			}
		}
		return null;
	};


	// 1. Load NPPUI.js FIRST so NPPUI is available to all user scripts
	UserJN.require("NPPUI.js");
	UserJN.require("langs.js");

	function safeStr(v) {
		if (v === null) return "null";
		if (v === undefined) return "undefined";
		try {
			return String(v);
		} catch (e) {
			return "[COM Object]";
		}
	}

	// 2. Expose global OutGridView(data, cfg) helper
	function normalizeGridData(data) {
		if (data === null || data === undefined) {
			return [{ Value: String(data) }];
		}

		if (data instanceof Array || (typeof data.length === "number" && typeof data !== "string" && typeof data !== "function")) {
			if (data.length === 0) return [{ Info: "(Empty array)" }];
			var first = data[0];
			if (first && typeof first === "object" && !(first instanceof Array)) {
				return data;
			}
			var primRows = [];
			for (var i = 0; i < data.length; i++) {
				primRows.push({ Index: i, Value: data[i] });
			}
			return primRows;
		}
		if (typeof data === "object") {
			var kvRows = [];
			for (var k in data) {
				try {
					var val = data[k];
					var typeStr = typeof val;
					if (typeStr === "function") val = "[Function]";
					else if (val && typeStr === "object") val = safeStr(val);
					kvRows.push({ Property: k, Type: typeStr, Value: val });
				} catch (e) {
					kvRows.push({ Property: k, Type: "COM/Restricted", Value: "<unreadable>" });
				}
			}
			return kvRows.length ? kvRows : [{ Info: "COM Object has no enumerable keys in for..in", Value: safeStr(data) }];
		}
		return [{ Type: typeof data, Value: data }];
	}

	OutGridView = function(data, cfg) {
		cfg = cfg || {};
		var rows = normalizeGridData(data);

		var panel = new NPPUI.DockPanel({
			dockable: {
				name: cfg.title || "Out-GridView",
				docking: cfg.docking || "bottom"
			}
		});
		panel.clear();
		panel.show();

		return new NPPUI.GridView(panel, {
			height: cfg.height || "240px",
			rows: rows,
			columns: cfg.columns || null,
			multiSelect: cfg.multiSelect,
			onSelect: cfg.onSelect,
			onSubmit: cfg.onSubmit
		});
	};

	InspectComObject = function(comObj, title) {
		var rows = [];

		try {
			var tli = new ActiveXObject("TLI.TLIApplication");
			var info = tli.InterfaceInfoFromObject(comObj);
			var members = info.Members;
			var kinds = { 1: "Method", 2: "PropertyGet", 4: "PropertyPut", 8: "PropertyPutRef" };

			for (var i = 1; i <= members.Count; i++) {
				var m = members.Item(i);
				var name = m.Name;
				var kind = kinds[m.InvokeKind] || String(m.InvokeKind);
				var valPreview = "";

				if (m.InvokeKind === 2) {
					try {
						var v = comObj[name];
						valPreview = (v === null || v === undefined) ? String(v) : safeStr(v);
					} catch (eRead) {
						valPreview = "<requires args / error>";
					}
				}

				rows.push({
					Interface: info.Name,
					Member: name,
					Kind: kind,
					LiveValue: valPreview,
					Doc: m.HelpString || ""
				});
			}
		} catch (eTli) {
			var dllDir = _fso.GetParentFolderName(_fso.GetParentFolderName(System.scriptFullName));
			var apiXmlPath = _fso.BuildPath(dllDir, "API.xml");
			if (!_fso.FileExists(apiXmlPath)) {
				alert("TLI.TLIApplication unavailable and API.xml not found at:\n" + apiXmlPath);
				return;
			}

			var xml = new ActiveXObject("MSXML2.DOMDocument.6.0");
			xml.async = false;
			xml.load(apiXmlPath);

			var funcs = xml.getElementsByTagName("function");
			for (var j = 0; j < funcs.length; j++) {
				var fn = funcs[j];
				var parentName = fn.parentNode ? (fn.parentNode.getAttribute("name") || "") : "";
				var fnName = fn.getAttribute("name") || "";
				var invKind = fn.getAttribute("invoke_kind") || "";
				var docNodes = fn.getElementsByTagName("documentation");
				var docText = (docNodes.length > 0 && docNodes[0].firstChild)
					? docNodes[0].firstChild.nodeValue.replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "")
					: "";

				rows.push({
					Interface: parentName,
					Member: fnName,
					Kind: invKind,
					LiveValue: "",
					Doc: docText
				});
			}
		}

		return OutGridView(rows, {
			title: title || "COM TypeLib Inspector",
			columns: ["Interface", "Member", "Kind", "LiveValue", "Doc"]
		});
	};

	// 3. Auto-load all remaining .js files in <pluginConfigDir>\jN\includes\
	var folder = _fso.GetFolder(userIncludesDir);
	var files = new Enumerator(folder.Files);
	for (; !files.atEnd(); files.moveNext()) {
		var file = files.item();
		var name = file.Name;
		if (/\.js$/i.test(name) && !/^NPPUI\.js$/i.test(name)) {
			require(file.Path);
		}
	}
	getKeys = function(x) {
		var arr = [];
		for (var i in x) {
			arr.push(i);
		}
		return arr;
	}
	getValues = function(x) {
		var arr = [];
		for (var i in x) {
			arr.push(x[i]);
		}
		return arr;
	}

	// 4. Build the "User Tools" menu from config\tools.json
	UserJN.initToolsMenu();

	Object.prototype.keys = function() {
		var result = [];
		for (var k in this) {
			if (this.hasOwnProperty(k)) {
				result.push(k);
			}
		}
		return result;
	};
	Object.prototype.values = function() {
		var result = [];
		for (var k in this) {
			if (this.hasOwnProperty(k)) {
				result.push(this[k]);
			}
		}
		return result;
	};
	
})();
