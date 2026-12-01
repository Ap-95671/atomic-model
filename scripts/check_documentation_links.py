"""Check local links in the project overview and maintainer guides."""

from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
ENTRY_POINTS = (
    "README.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "CHANGELOG.md",
    "docs/ARCHITECTURE.md",
    "docs/SCIENTIFIC_VALIDATION.md",
    "docs/USER_GUIDE.md",
    "docs/RELEASE_PROCESS.md",
    "docs/REPOSITORY_AUDIT.md",
    "docs/SCIENTIFIC_METHODS.md",
    "docs/DEVELOPMENT_PREVIEW.md",
    "docs/screenshots/README.md",
)
LINK_TARGET = re.compile(r"\]\(([^\s()]+)\)")


def anchors(path):
    headings = re.findall(r"^#{1,6} (.+)$", path.read_text(encoding="utf-8"), re.M)
    return {re.sub(r"[^\w -]", "", text.lower()).replace(" ", "-") for text in headings}


failed = []
for name in ENTRY_POINTS:
    source = ROOT / name
    for line_no, line in enumerate(source.read_text(encoding="utf-8").splitlines(), 1):
        for target in LINK_TARGET.findall(line):
            parsed = urlsplit(target)
            if parsed.scheme or parsed.netloc:
                continue
            path = source.parent / unquote(parsed.path) if parsed.path else source
            if not path.exists():
                failed.append(f"{name}:{line_no}: missing {target}")
            elif parsed.fragment and path.suffix == ".md" and unquote(parsed.fragment) not in anchors(path):
                failed.append(f"{name}:{line_no}: missing heading {target}")
if failed:
    raise SystemExit("\n".join(failed))
print(f"Verified local Markdown links in {len(ENTRY_POINTS)} entry points.")
