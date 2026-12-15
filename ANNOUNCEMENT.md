Hey everyone,
I just open-sourced a lightweight, zero-dependency UI toolkit, symbolic 2D layout engine, and modular tool loader built around native Windows JScript (ECMA-262 ES3), MSHTML, and ActiveX for the jN (JavaScript for Notepad++) plugin.
Repository: https://github.com/josipdrazin/jn-npp-ui (update with your exact repo name)

Why I Built It

Writing nested HTML tables/divs or imperative UI sizers by hand for quick editor panels gets tedious fast—especially without modern web frameworks. I wanted a zero-runtime way to declare docking panel layouts in a single readable string while keeping everything compatible with classic Windows scripting (jscript.dll, mshtml.dll, Scripting.FileSystemObject).

What's Inside

• Symbolic 2D Layout DSL (panel.Layout): Express horizontal splits (|), vertical stacks (/), nested containers (name(...)), fixed/proportional sizes (:120px, ::36px), and widget bindings (@NPPUI.GridView) in one line, automatically attaching named widget references onto the panel.
• ES3 Widget Library (NPPUI.js): Includes DockPanel, HBox, VBox, TextBox, IconButton, Label, ListView, GridView (live multi-word filtering, column sorting, multi-select), PopupMenu (checkbox, radio, and context menus), SplitPane, WebFrame (offline HTML/CSS/image bundler), and SketchPad (HTML5 canvas scratchpad with clipboard PNG export).
• Modular Loader (UserLoader.js): UserJN.require() module caching, menu registration, per-tool JSON settings, and a one-click setup.bat / setup.ps1 installer that auto-detects portable and %AppData% Notepad++ installs.
• Bundled Tools & Evolution History:
	• Comment Bookmarks (CommentBookmarks4.js): Scans files for TODO/FIXME/BOOKMARK/SECTION tags and function/class declarations (langs.js), syncs active block highlighting with the cursor, and supports multi-select block Select/Copy/Cut/Delete actions (plus earlier v1 and v2 iterations in archive/).
	• Offline Documentation Viewer (DocViewer.js): Renders local HTML docs inside Notepad++ with automatic relative CSS/image Base64 inlining and a pure JScript fallback indexer if Python isn't installed.
	• SketchPad (SketchPad.js): Quick diagram scratchpad inside Notepad++ with one-click clipboard PNG copy.
Feedback, ideas, and testing—especially on classic Win32 / MSHTML / Wine Gecko environments—are very welcome!