import sys
import re
import json
import html
from pathlib import Path
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

import re

def _expand_is_where(css_text):
	def _replace_rule(m):
		sel_group = m.group(1)
		if ":is(" not in sel_group and ":where(" not in sel_group:
			return m.group(0)
		expanded = []
		for sel in sel_group.split(","):
			sub_m = re.search(r":(?:is|where)\(([^()]+)\)", sel)
			if sub_m:
				inner_parts = [p.strip() for p in sub_m.group(1).split(",") if p.strip()]
				prefix = sel[:sub_m.start()]
				suffix = sel[sub_m.end():]
				for part in inner_parts:
					expanded.append(prefix + part + suffix)
			else:
				expanded.append(sel)
		return ", ".join(expanded) + " {"

	for _ in range(4):
		new_text = re.sub(r"([^{};]+?)\{", _replace_rule, css_text)
		if new_text == css_text:
			break
		css_text = new_text
	return css_text

def downgrade_css_to_css2(css_text):
	# 1. Strip comments first to avoid regex false positives
	css_text = re.sub(r"/\*.*?\*/", "", css_text, flags=re.DOTALL)

	# 2. Extract and resolve CSS Custom Properties (--var-name: value)
	vars_map = {}
	for m in re.finditer(r"(--[\w-]+)\s*:\s*([^;}{]+);", css_text):
		vars_map[m.group(1).strip()] = m.group(2).strip()

	def _resolve_var(m):
		name = m.group(1).strip()
		fallback = m.group(2).strip() if m.group(2) else ""
		return vars_map.get(name, fallback or "inherit")

	for _ in range(6):
		new_css = re.sub(r"var\(\s*(--[\w-]+)\s*(?:,\s*([^()]+?))?\s*\)", _resolve_var, css_text)
		if new_css == css_text:
			break
		css_text = new_css

	# Remove custom property declarations
	css_text = re.sub(r"--[\w-]+\s*:[^;}{]+;", "", css_text)

	# 3. Unwrap @layer / @container / @supports and strip @keyframes
	css_text = re.sub(r"@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}", "", css_text)
	css_text = re.sub(r"@layer\s+[^{;]+;", "", css_text)
	css_text = re.sub(r"@(?:layer|container|supports)[^{]*\{", "@media all {", css_text)

	# 4. Expand :is() and :where()
	css_text = _expand_is_where(css_text)

	# 5. Resolve light-dark(a, b) -> a
	for _ in range(3):
		css_text = re.sub(r"light-dark\(\s*([^,()]+?)\s*,\s*([^()]+?)\s*\)", r"\1", css_text)

	# 6. Convert CSS3/4 units (rem, ch, lh, vw, vh) -> px / em / %
	css_text = re.sub(r"(\d+(?:\.\d+)?)rem\b", lambda m: "{0:.0f}px".format(float(m.group(1)) * 16), css_text)
	css_text = re.sub(r"(\d+(?:\.\d+)?)lh\b", lambda m: "{0:.2f}em".format(float(m.group(1)) * 1.5), css_text)
	css_text = re.sub(r"(\d+(?:\.\d+)?)ch\b", lambda m: "{0:.2f}em".format(float(m.group(1)) * 0.6), css_text)
	css_text = re.sub(r"\b100v[wh]\b", "100%", css_text)

	# 7. Downgrade rgba() / space-separated rgb() -> solid rgb() for CSS2.1
	css_text = re.sub(
		r"\brgba?\(\s*(\d+%?)\s*[\s,]\s*(\d+%?)\s*[\s,]\s*(\d+%?)(?:\s*[/,]\s*[^)]+)?\)",
		r"rgb(\1, \2, \3)",
		css_text,
		flags=re.IGNORECASE
	)

	# 8. Downgrade Flexbox & Grid to CSS2.1 block / inline-block
	css_text = re.sub(r"\bdisplay\s*:\s*(?:inline-)?grid\b", "display: block", css_text, flags=re.IGNORECASE)
	css_text = re.sub(r"\bdisplay\s*:\s*flex\b", "display: block", css_text, flags=re.IGNORECASE)
	css_text = re.sub(r"\bdisplay\s*:\s*inline-flex\b", "display: inline-block", css_text, flags=re.IGNORECASE)

	# 9. Expand inset & logical margin/padding shorthands
	css_text = re.sub(
		r"\binset\s*:\s*([^;}{]+);",
		lambda m: "top:{0};right:{0};bottom:{0};left:{0};".format(m.group(1).strip()),
		css_text
	)
	css_text = re.sub(
		r"\b(margin|padding)-inline(?:-start|-end)?\s*:\s*([^;}{]+);",
		lambda m: "{0}-left:{1};{0}-right:{1};".format(m.group(1), m.group(2).strip()),
		css_text
	)
	css_text = re.sub(
		r"\b(margin|padding)-block(?:-start|-end)?\s*:\s*([^;}{]+);",
		lambda m: "{0}-top:{1};{0}-bottom:{1};".format(m.group(1), m.group(2).strip()),
		css_text
	)

	# 10. Strip CSS3 properties that confuse older MSHTML parsers
	css_text = re.sub(
		r"\b(?:mask-image|mask-size|-webkit-mask-image|grid-[\w-]+|flex-[\w-]+|align-[\w-]+|justify-[\w-]+|gap|row-gap|column-gap|backdrop-filter|transform|transition|animation)\s*:[^;}{]+;",
		"",
		css_text,
		flags=re.IGNORECASE
	)

	# 11. Strip content alt-text slashes
	css_text = re.sub(r'(\bcontent\s*:\s*"[^"]*")\s*/\s*"[^"]*"', r'\1', css_text)
	return css_text

def downgrade_html5_to_html4(html_text):
	# 1. Replace <!DOCTYPE html> with HTML 4.01 Transitional + IE=edge meta
	html_text = re.sub(
		r"<!DOCTYPE\s+html[^>]*>",
		'<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://w3.org">',
		html_text,
		count=1,
		flags=re.IGNORECASE
	)

	# 2. Strip <script>, <svg>, <picture>, <source>, and <mdn-*> custom tags
	html_text = re.sub(r"<script\b[^>]*>.*?</script>", "", html_text, flags=re.IGNORECASE | re.DOTALL)
	html_text = re.sub(r"<svg\b[^>]*>.*?</svg>", "", html_text, flags=re.IGNORECASE | re.DOTALL)
	html_text = re.sub(r"</?(?:picture|source|mdn-[\w-]+)\b[^>]*>", "", html_text, flags=re.IGNORECASE)

	# 3. Convert HTML5 semantic tags -> <div class="html5-tag ..."> so CSS2.1 styles apply reliably
	html5_blocks = r"(?:main|article|section|aside|nav|header|footer|figure|figcaption|details|summary)"
	html_text = re.sub(
		r"<(" + html5_blocks + r")\b([^>]*)>",
		lambda m: '<div data-tag="{0}"{1}>'.format(m.group(1).lower(), m.group(2)),
		html_text,
		flags=re.IGNORECASE
	)
	html_text = re.sub(r"</" + html5_blocks + r"\s*>", "</div>", html_text, flags=re.IGNORECASE)

	# 4. Downgrade inline <style> blocks inside the HTML
	html_text = re.sub(
		r"(<style\b[^>]*>)(.*?)(</style>)",
		lambda m: m.group(1) + downgrade_css_to_css2(m.group(2)) + m.group(3),
		html_text,
		flags=re.IGNORECASE | re.DOTALL
	)
	return html_text


class DocContentParser(HTMLParser):
	def __init__(self):
		super().__init__()
		self.in_title = False
		self.in_heading = False
		self.skip_depth = 0
		self.title_parts = []
		self.heading_parts = []
		self.text_parts = []

	def handle_starttag(self, tag, attrs):
		t = tag.lower()
		if t == "title":
			self.in_title = True
		elif t in ("h1", "h2", "h3"):
			self.in_heading = True
		elif t in ("script", "style", "nav", "noscript", "svg"):
			self.skip_depth += 1

	def handle_endtag(self, tag):
		t = tag.lower()
		if t == "title":
			self.in_title = False
		elif t in ("h1", "h2", "h3"):
			self.in_heading = False
		elif t in ("script", "style", "nav", "noscript", "svg") and self.skip_depth > 0:
			self.skip_depth -= 1

	def handle_data(self, data):
		if self.skip_depth > 0:
			return
		clean = " ".join(data.split())
		if not clean:
			return
		if self.in_title:
			self.title_parts.append(clean)
		elif self.in_heading:
			self.heading_parts.append(clean)
		else:
			self.text_parts.append(clean)

def resolve_css_variables(css_text: str) -> str:
	"""Extract --var definitions and statically inline var(--var, fallback) for IE11."""
	vars_map = {}
	for m in re.finditer(r"(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);", css_text):
		name, val = m.group(1).strip(), m.group(2).strip()
		if name not in vars_map:
			vars_map[name] = val

	def _replace_var(match):
		inner = match.group(1).strip()
		parts = inner.split(",", 1)
		var_name = parts[0].strip()
		fallback = parts[1].strip() if len(parts) > 1 else ""
		return vars_map.get(var_name, fallback)

	# Resolve nested var() references up to 5 levels deep
	for _ in range(5):
		new_css = re.sub(r"var\(\s*(--[a-zA-Z0-9_-]+(?:\s*,\s*[^()]+)?)\s*\)", _replace_var, css_text)
		if new_css == css_text:
			break
		css_text = new_css

	# Remove custom property declarations so IE11 parser stays clean
	css_text = re.sub(r"--[a-zA-Z0-9_-]+\s*:\s*[^;{}]+;", "", css_text)
	return css_text

def sanitize_css_for_mshtml(css_text: str) -> str:
	"""Convert modern CSS (MDN, etc.) into IE11 / MSHTML-compatible CSS."""
	# Remove @layer statements and unwrap @layer blocks
	css_text = re.sub(r"@layer\s+[^{;]+;", "", css_text)
	css_text = re.sub(r"@layer[^{]*\{", "@media all {", css_text)

	# Unwrap @supports blocks
	css_text = re.sub(r"@supports[^{]*\{", "@media all {", css_text)

	# Replace :is(...) and :where(...) with inner selector lists
	for _ in range(4):
		css_text = re.sub(r":(?:is|where)\(([^()]+)\)", r"\1", css_text)

	# Convert multi-argument :not(a, b) into IE11-safe :not(a):not(b)
	def _expand_not(m):
		items = [s.strip() for s in m.group(1).split(",") if s.strip()]
		return "".join(f":not({item})" for item in items)

	css_text = re.sub(r":not\(([^()]+,[^()]+)\)", _expand_not, css_text)

	# Replace modern grid with block layout so containers don't collapse
	css_text = re.sub(r"display\s*:\s*inline-grid\b", "display: inline-block", css_text, flags=re.IGNORECASE)
	css_text = re.sub(r"display\s*:\s*grid\b", "display: block", css_text, flags=re.IGNORECASE)

	# Map :root, html, and body to .ui-webframe
	css_text = re.sub(r"(^|[},\s])(?::root|html|body)(?=[\s{,:])", r"\1.ui-webframe", css_text, flags=re.IGNORECASE)
	return css_text

# def parse_single_html(html_file: Path, root: Path) -> dict | None:
	# try:
		# raw = html_file.read_text(encoding="utf-8", errors="ignore")
		# parser = DocContentParser()
		# parser.feed(raw)

		# title = html.unescape(" ".join(parser.title_parts)).strip() or html_file.name
		# headings = html.unescape(" ".join(parser.heading_parts)).strip()
		# body_snippet = html.unescape(" ".join(parser.text_parts))[:2000]
		# rel_path = str(html_file.relative_to(root))

		# search_blob = f"{title} {rel_path} {headings} {body_snippet}".lower()
		# return {
			# "title": title,
			# "relPath": rel_path,
			# "fullPath": str(html_file),
			# "searchText": search_blob
		# }
	# except Exception:
		# return None

def css_sort_key(p: Path):
	n = p.name.lower()
	if "reset" in n:
		return (0, n)
	if "basic" in n:
		return (1, n)
	return (2, n)

def process_single_css(css_file: Path):
	try:
		orig = css_file.with_suffix(css_file.suffix + ".orig")
		raw = orig.read_text(encoding="utf-8", errors="ignore") if orig.is_file() else css_file.read_text(encoding="utf-8", errors="ignore")
		compat = downgrade_css_to_css2(raw)
		if compat != raw:
			if not orig.is_file():
				orig.write_text(raw, encoding="utf-8")
			css_file.write_text(compat, encoding="utf-8")
	except Exception:
		pass

def parse_single_html(html_file: Path, root: Path) -> dict | None:
	try:
		orig = html_file.with_suffix(html_file.suffix + ".orig")
		raw = orig.read_text(encoding="utf-8", errors="ignore") if orig.is_file() else html_file.read_text(encoding="utf-8", errors="ignore")

		# 1. Downgrade HTML5 + inline <style> to HTML4 / CSS2.1 on disk
		compat_html = downgrade_html5_to_html4(raw)
		if compat_html != raw:
			if not orig.is_file():
				orig.write_text(raw, encoding="utf-8")
			html_file.write_text(compat_html, encoding="utf-8")

		# 2. Extract search index metadata (first 8 KB is plenty for title/headings/snippet)
		parser = DocContentParser()
		parser.feed(compat_html[:8192])

		title = html.unescape(" ".join(parser.title_parts)).strip() or html_file.name
		headings = html.unescape(" ".join(parser.heading_parts)).strip()
		body_snippet = html.unescape(" ".join(parser.text_parts))[:1500]
		rel_path = str(html_file.relative_to(root))

		return {
			"title": title,
			"relPath": rel_path,
			"fullPath": str(html_file),
			"searchText": f"{title} {rel_path} {headings} {body_snippet}".lower()
		}
	except Exception:
		return None

def compile_doc_folder(doc_dir_str: str):
	root = Path(doc_dir_str).resolve()
	if not root.is_dir():
		sys.exit(1)

	css_files = [p for p in root.rglob("*.css") if p.is_file()]
	html_files = [
		p for p in root.rglob("*")
		if p.is_file() and p.suffix.lower() in (".html", ".htm")
	]

	pages = []
	with ThreadPoolExecutor(max_workers=8) as pool:
		css_futures = [pool.submit(process_single_css, c) for c in css_files]
		html_futures = [pool.submit(parse_single_html, f, root) for f in html_files]

		for fut in css_futures:
			fut.result()

		for fut in html_futures:
			res = fut.result()
			if res:
				pages.append(res)

	pages.sort(key=lambda p: p["title"].lower())
	out_index = root / "compiled_index.json"
	out_index.write_text(json.dumps(pages, ensure_ascii=False), encoding="utf-8")


# def compile_doc_folder(doc_dir_str: str):
	# root = Path(doc_dir_str).resolve()
	# if not root.is_dir():
		# sys.exit(1)

	# html_files = [
		# p for p in root.rglob("*")
		# if p.is_file() and p.suffix.lower() in (".html", ".htm")
	# ]

	# pages = []
	# with ThreadPoolExecutor(max_workers=8) as pool:
		# futures = [pool.submit(parse_single_html, f, root) for f in html_files]
		# for fut in futures:
			# res = fut.result()
			# if res:
				# pages.append(res)

	# pages.sort(key=lambda p: p["title"].lower())

	# mshtml_reset = """
# /* MSHTML / IE11 Safety Overrides for Modern Docs (MDN, etc.) */
# .ui-webframe svg { max-width: 24px !important; max-height: 24px !important; width: auto !important; height: auto !important; }
# .ui-webframe nav, .ui-webframe header, .ui-webframe footer, .ui-webframe aside, .ui-webframe .sidebar, .ui-webframe .top-navigation { display: none !important; }
# .ui-webframe main, .ui-webframe article, .ui-webframe .main-page-content { display: block !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 8px !important; position: static !important; }
# .ui-webframe pre, .ui-webframe code { white-space: pre-wrap !important; word-wrap: break-word !important; max-width: 100% !important; }
# .ui-webframe img { max-width: 100% !important; height: auto !important; }
# """

	# # Pre-compile all CSS files in this doc source into one MSHTML-safe stylesheet
	# # Pre-compile all CSS files in this doc source into one MSHTML-safe stylesheet
	# raw_chunks = []
	# for css_file in sorted(root.rglob("*.css"), key=css_sort_key):
		# if css_file.name == "compiled_styles.css":
			# continue
		# try:
			# raw_css = css_file.read_text(encoding="utf-8", errors="ignore")
			# raw_chunks.append(f"/* {css_file.name} */\n" + raw_css)
		# except Exception:
			# pass

	# if raw_chunks:
		# combined_css = "\n\n".join(raw_chunks)
		# combined_css = resolve_css_variables(combined_css)
		# combined_css = sanitize_css_for_mshtml(combined_css)


		# # Guardrails for modern doc shells (MDN) inside .ui-webframe
		# mshtml_overrides = """
# /* MSHTML / IE11 Guardrails */
# .ui-webframe { font-family: Segoe UI, sans-serif; line-height: 1.5; padding: 12px; overflow-x: hidden; }
# .ui-webframe svg { max-width: 24px !important; max-height: 24px !important; width: auto; height: auto; }
# .ui-webframe img { max-width: 100%; height: auto; }
# .ui-webframe header,
# .ui-webframe nav,
# .ui-webframe aside,
# .ui-webframe footer,
# .ui-webframe .top-navigation,
# .ui-webframe .sidebar,
# .ui-webframe .page-footer { display: none !important; }
# .ui-webframe main,
# .ui-webframe article,
# .ui-webframe .main-page-content { display: block !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; }
# .ui-webframe pre { overflow-x: auto; padding: 10px; background: #f4f4f4; border: 1px solid #ddd; }

	# body > header, .page-header, nav, body > footer, .page-footer, .top-navigation, .main-menu, 
	# aside, .sidebar, .left-sidebar, .right-sidebar, .toc, .breadcrumbs, .breadcrumb-container, 
	# .article-actions-container, .language-menu, .metadata, 
	# mdn-placement-sidebar, mdn-placement-bottom, mdn-survey, mdn-sidebar { display: none !important; }

	# body, .page-wrapper, .main-wrapper, main, article, .main-page-content, .page-layout__main { 
	# display: block !important; position: static !important; float: none !important; 
	# width: 100% !important; max-width: 100% !important; 
	# margin: 0 !important; padding: 6px 10px !important; 
	# box-sizing: border-box !important; overflow-x: hidden !important; }

	# article header, article h1, article h2, article h3, .section-content { 
	# display: block !important; position: static !important; 
	# margin-top: 10px !important; margin-bottom: 10px !important; }

	# .external { padding-right: 0 !important; }
	# .external::after, .external:after { display: none !important; content: none !important; }

	# .code-example, .default-example, .example-container, .interactive, pre, 
	# [class*=interactive-example].code-example pre { 
	# display: block !important; position: static !important; float: none !important; 
	# width: 100% !important; max-width: 100% !important; height: auto !important; 
	# color: #24292f !important; font-weight: 400 !important; 
	# background: #f6f8fa !important; border: 1px solid #d0d7de !important; border-radius: 4px !important; 
	# padding: 10px !important; margin: 10px 0 !important; 
	# box-sizing: border-box !important; overflow-x: auto !important; }

	# pre code, .code-example pre code { 
	# display: block !important; white-space: pre !important; color: #24292f !important; 
	# font-family: Consolas, monospace !important; font-size: 13px !important; }

	# .table-container, table { 
	# display: block !important; max-width: 100% !important; 
	# overflow-x: auto !important; border-collapse: collapse !important; }

	# .notecard, .notecard.note, .notecard.warning, .notecard.experimental, .notecard.deprecated { 
	# display: block !important; position: static !important; clear: both !important; 
	# width: 100% !important; box-sizing: border-box !important; 
	# padding: 10px 14px !important; margin: 12px 0 !important; 
	# border-left: 4px solid #0060df !important; background: #f2f6ff !important; }
	# .notecard::before, .notecard::after { display: none !important; }
	# .notecard p, .notecard div { display: block !important; position: static !important; 
	# width: 100% !important; max-width: 100% !important; 
	# white-space: normal !important; word-break: normal !important; 
	# word-wrap: break-word !important; overflow-wrap: break-word !important; margin: 0 !important; }
# """
		# (root / "compiled_styles.css").write_text(combined_css + "\n" + mshtml_overrides, encoding="utf-8")

	# out_index = root / "compiled_index.json"
	# out_index.write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8")

if __name__ == "__main__":
	if len(sys.argv) < 2:
		sys.exit(1)
	compile_doc_folder(sys.argv[1])
