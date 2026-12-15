import sys
import re
import json
import html
from pathlib import Path
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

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

def sanitize_css_for_mshtml(css_text: str) -> str:
	"""Strip modern CSS at-rules/pseudo-classes that abort IE11's CSS parser."""
	# Remove @layer blocks
	css_text = re.sub(r"@layer\s+[^{;]+;", "", css_text)
	css_text = re.sub(r"@layer[^{]*\{", "@media all {", css_text)
	# Replace :is(...) and :where(...) with their inner selector list
	for _ in range(3):
		css_text = re.sub(r":(?:is|where)\(([^()]+)\)", r"\1", css_text)
	# Map :root, html, and body to .ui-webframe
	css_text = re.sub(r"(^|[},\s])(?::root|html|body)(?=[\s{,:])", r"\1.ui-webframe", css_text, flags=re.IGNORECASE)
	return css_text

def parse_single_html(html_file: Path, root: Path) -> dict | None:
	try:
		raw = html_file.read_text(encoding="utf-8", errors="ignore")
		parser = DocContentParser()
		parser.feed(raw)

		title = html.unescape(" ".join(parser.title_parts)).strip() or html_file.name
		headings = html.unescape(" ".join(parser.heading_parts)).strip()
		body_snippet = html.unescape(" ".join(parser.text_parts))[:2000]
		rel_path = str(html_file.relative_to(root))

		search_blob = f"{title} {rel_path} {headings} {body_snippet}".lower()
		return {
			"title": title,
			"relPath": rel_path,
			"fullPath": str(html_file),
			"searchText": search_blob
		}
	except Exception:
		return None

def css_sort_key(p: Path):
	n = p.name.lower()
	if "reset" in n:
		return (0, n)
	if "basic" in n:
		return (1, n)
	return (2, n)

def compile_doc_folder(doc_dir_str: str):
	root = Path(doc_dir_str).resolve()
	if not root.is_dir():
		sys.exit(1)

	html_files = [
		p for p in root.rglob("*")
		if p.is_file() and p.suffix.lower() in (".html", ".htm")
	]

	pages = []
	with ThreadPoolExecutor(max_workers=8) as pool:
		futures = [pool.submit(parse_single_html, f, root) for f in html_files]
		for fut in futures:
			res = fut.result()
			if res:
				pages.append(res)

	pages.sort(key=lambda p: p["title"].lower())

	# Pre-compile all CSS files in this doc source into one MSHTML-safe stylesheet
	css_chunks = []
	for css_file in sorted(root.rglob("*.css"), key=css_sort_key):
		if css_file.name == "compiled_styles.css":
			continue
		try:
			raw_css = css_file.read_text(encoding="utf-8", errors="ignore")
			css_chunks.append(f"/* {css_file.name} */\n" + sanitize_css_for_mshtml(raw_css))
		except Exception:
			pass

	if css_chunks:
		(root / "compiled_styles.css").write_text("\n\n".join(css_chunks), encoding="utf-8")

	out_index = root / "compiled_index.json"
	out_index.write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8")

if __name__ == "__main__":
	if len(sys.argv) < 2:
		sys.exit(1)
	compile_doc_folder(sys.argv[1])
