"""把公开版 web-src 打包成可离线双击运行的单文件 docs/index.html。"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "web-src"
OUT = ROOT / "docs" / "index.html"

html = (SRC / "index.html").read_text(encoding="utf-8")
css = (SRC / "styles.css").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="styles.css">', "<style>\n" + css + "\n</style>")
for name in ("xlsx.full.min.js", "banks.js", "core.js", "app.js"):
    script = (SRC / name).read_text(encoding="utf-8")
    script = re.sub(r"</script", r"<\\/script", script, flags=re.I)
    tag = f'<script src="{name}"></script>'
    if tag not in html:
        raise SystemExit("missing script tag: " + name)
    html = html.replace(tag, "<script>\n/* ---- " + name + " ---- */\n" + script + "\n</script>")
OUT.write_text(html, encoding="utf-8", newline="\n")
print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
