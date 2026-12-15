(function() {
	// Build enum map dynamically from Editor.langs (e.g., NPPLangs.ID.PYTHON === 22)
	var LANG_ID = {};
	if (typeof Editor !== "undefined" && Editor.langs) {
		for (var i = 0; i < Editor.langs.length; i++) {
			var key = String(Editor.langs[i]).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
			LANG_ID[key] = i;
		}
	}

	// Declaration regexes keyed by Notepad++ LangType ID (0-59)
	var DECL_BY_ID = {
		1:  /^\s*(?:abstract\s+|final\s+|public\s+|private\s+|protected\s+|static\s+)*(function|class|interface|trait|namespace)\s+([A-Za-z_]\w*)/, // PHP
		2:  /^\s*(?:typedef\s+)?(struct|enum|union)\s+([A-Za-z_]\w*)/, // C
		3:  /^\s*(?:template\s*<[^>]+>\s*)?(class|struct|namespace|enum(?:\s+class)?)\s+([A-Za-z_]\w*)/, // CPP
		4:  /^\s*(?:public|private|protected|internal|static|abstract|sealed|partial|\s)*(class|struct|interface|enum|namespace|record)\s+([A-Za-z_]\w*)/, // CS
		6:  /^\s*(?:public|private|protected|static|abstract|final|\s)*(class|interface|enum|@interface)\s+([A-Za-z_]\w*)/, // JAVA
		16: /^\s*(?:Public|Private)?\s*(Sub|Function|Class|Property\s+(?:Get|Let|Set))\s+([A-Za-z_]\w*)/i, // ASP
		17: /^\s*CREATE\s+(?:OR\s+REPLACE\s+)?(TABLE|VIEW|PROCEDURE|FUNCTION|TRIGGER)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z0-9_.\[\]"`]+)/i, // SQL
		18: /^\s*(?:Public|Private|Friend|Protected)?\s*(Sub|Function|Class|Module|Namespace|Interface|Structure)\s+([A-Za-z_]\w*)/i, // VB
		19: /^\s*(?:(function|class)\s+([A-Za-z_$][\w$]*)|(?:var\s+)?([A-Za-z_$][\w$.]*)\s*[:=]\s*(function)\b|(?:var\s+)?([A-Z][\w$]*)\s*=\s*\{)/, // legacy JS
		21: /^\s*(sub|package)\s+([A-Za-z_][\w:]*)/, // PERL
		22: /^\s*(?:async\s+)?(def|class)\s+([A-Za-z_]\w*)/, // PYTHON
		23: /^\s*(?:local\s+)?(function)\s+([A-Za-z_][\w.:]*)/, // LUA
		26: /^\s*(?:(function)\s+)?([A-Za-z_]\w*)\s*\(\s*\)\s*\{/, // BASH
		36: /^\s*(def|class|module)\s+([A-Za-z_][\w:!?=]*)/, // RUBY
		40: /^\s*(Func)\s+([A-Za-z_]\w*)/i, // AU3
		58: /^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:(function\*?|class)\s+([A-Za-z_$][\w$]*)|(?:(?:var|let|const)\s+)?([A-Za-z_$][\w$.]*)\s*[:=]\s*(?:async\s+)?(function)\b)/ // JS
	};

	// Fallback declaration regexes for newer languages (> 59) by file extension
	var DECL_BY_EXT = {
		ts:  /^\s*(?:export\s+)?(?:abstract\s+)?(function|class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/,
		tsx: /^\s*(?:export\s+)?(?:abstract\s+)?(function|class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/,
		ps1: /^\s*(function|filter|class|enum)\s+([A-Za-z_-][\w-]*)/i,
		psm1: /^\s*(function|filter|class|enum)\s+([A-Za-z_-][\w-]*)/i,
		go:  /^\s*(func|type)\s+(?:\([^)]+\)\s*)?([A-Za-z_]\w*)/,
		rs:  /^\s*(?:pub(?:\([^)]+\))?\s+)?(?:async\s+)?(fn|struct|enum|trait|impl|mod)\s+([A-Za-z_]\w*)/
	};

	// Comment styles by LangType ID (with extension fallback)
	var COMMENT_BY_ID = {
		8:  { prefix: "<!-- ", suffix: " -->" }, // HTML
		9:  { prefix: "<!-- ", suffix: " -->" }, // XML
		12: { prefix: "REM ",  suffix: "" },     // BATCH
		13: { prefix: "; ",    suffix: "" },     // INI
		17: { prefix: "-- ",   suffix: "" },     // SQL
		21: { prefix: "# ",    suffix: "" },     // PERL
		22: { prefix: "# ",    suffix: "" },     // PYTHON
		23: { prefix: "-- ",   suffix: "" },     // LUA
		26: { prefix: "# ",    suffix: "" },     // BASH
		30: { prefix: "; ",    suffix: "" },     // LISP
		31: { prefix: "; ",    suffix: "" },     // SCHEME
		32: { prefix: "; ",    suffix: "" },     // ASM
		34: { prefix: "# ",    suffix: "" },     // PROPS
		36: { prefix: "# ",    suffix: "" },     // RUBY
		40: { prefix: "; ",    suffix: "" },     // AU3
		45: { prefix: "-- ",   suffix: "" },     // HASKELL
		48: { prefix: "# ",    suffix: "" },     // CMAKE
		49: { prefix: "# ",    suffix: "" }      // YAML
	};

	function getExt(filePath) {
		if (!filePath || filePath.indexOf(".") === -1) return "";
		return filePath.split(".").pop().toLowerCase();
	}

	NPPLangs = {
		ID: LANG_ID,

		getName: function(langId) {
			var id = (langId !== undefined) ? langId : (Editor.currentView ? Editor.currentView.lang : 0);
			return (Editor.langs && Editor.langs[id]) ? Editor.langs[id] : "UNKNOWN";
		},

		getDeclRegex: function(view) {
			view = view || Editor.currentView;
			if (!view) return null;
			if (DECL_BY_ID[view.lang]) return DECL_BY_ID[view.lang];
			var file = (view.files && view.files[view.file]) ? view.files[view.file] : "";
			return DECL_BY_EXT[getExt(file)] || null;
		},

		// Returns { kind: "FUNCTION", name: "myFunc" } or null
		matchDeclaration: function(lineText, regex) {
			if (!regex || !lineText) return null;
			var m = regex.exec(lineText);
			if (!m) return null;
			var kind = m[1] || m[4] || (m[5] ? "OBJECT" : "DEF");
			var name = m[2] || m[3] || m[5] || "";
			if (!name) return null;
			return {
				kind: kind.toUpperCase(),
				name: name
			};
		},

		// Returns { prefix: "// ", suffix: "" }
		getCommentStyle: function(view) {
			view = view || Editor.currentView;
			if (!view) return { prefix: "// ", suffix: "" };
			if (COMMENT_BY_ID[view.lang]) return COMMENT_BY_ID[view.lang];

			var file = (view.files && view.files[view.file]) ? view.files[view.file] : "";
			var ext = getExt(file);
			if (ext === "ps1" || ext === "r" || ext === "toml") return { prefix: "# ", suffix: "" };
			if (ext === "ahk") return { prefix: "; ", suffix: "" };
			return { prefix: "// ", suffix: "" };
		},
		
		// Returns the 0-based closing line index of a function/class/section starting at startLine
		findBlockEnd: function(view, startLine) {
			view = view || Editor.currentView;
			if (!view || startLine < 0 || startLine >= view.lines.count) return startLine;

			var count = view.lines.count;
			var firstText = view.lines.get(startLine).text;

			// 1. Indentation-based languages (Python = 22, YAML = 49, or .py / .yaml / .yml)
			var file = (view.files && view.files[view.file]) ? view.files[view.file] : "";
			var ext = getExt(file);
			var isIndentLang = (view.lang === 22 || view.lang === 49 || ext === "py" || ext === "yaml" || ext === "yml");

			if (isIndentLang) {
				var baseIndent = (/^\s*/.exec(firstText) || [""])[0].replace(/\t/g, "    ").length;
				var lastNonEmpty = startLine;
				for (var i = startLine + 1; i < count; i++) {
					var raw = view.lines.get(i).text;
					if (/^\s*(?:#.*)?$/.test(raw)) continue; // skip blank or comment-only lines
					var curIndent = (/^\s*/.exec(raw) || [""])[0].replace(/\t/g, "    ").length;
					if (curIndent <= baseIndent) break;
					lastNonEmpty = i;
				}
				return lastNonEmpty;
			}

			// 2. Brace-based languages ({ ... }) — ignores braces inside strings and // comments
			var depth = 0;
			var opened = false;
			for (var j = startLine; j < count; j++) {
				var line = view.lines.get(j).text;
				// Strip string literals and single-line comments before counting braces
				var stripped = line
					.replace(/\/\/.*$/, "")
					.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, "");

				for (var c = 0; c < stripped.length; c++) {
					var ch = stripped.charAt(c);
					if (ch === "{") {
						depth++;
						opened = true;
					} else if (ch === "}") {
						depth--;
					}
				}
				if (opened && depth <= 0) {
					return j;
				}
			}
			return startLine;
		}

	};
})();
