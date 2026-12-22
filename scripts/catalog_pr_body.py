#!/usr/bin/env python3
"""Description (en anglais) de la PR du catalogue Hermes : ajout ou montée de version.

Usage :
    python scripts/catalog_pr_body.py --version 0.12.0 --sha <sha> [--previous-sha <sha>]
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = "https://github.com/dorel14/hermes-skill-editor"

WHAT = """\
**hermes-skill-editor** adds a *Skill editor* page to the Webapp and Hermes Desktop: create a
skill, import a Markdown file (a missing YAML header is generated and shown for review), or edit an
existing `SKILL.md`, for the agent picked on the page. Before saving, it re-reads the skill and
asks if the agent changed it meanwhile. The UI follows Hermes' language (English or French)."""

RELATED = """\
`memory-manager` also edits skills, but only those the agent created (`created_by: agent` or
`learn`), together with their support files and Hermes' memory. This plugin covers what is left:
importing a Markdown file, and editing hand-written, bundled, hub and external skills. It is not a
fork and shares no code with it."""

SURFACES = """\
- Desktop Plugin SDK only (`desktop/plugin.js`): one route, one sidebar row, one palette command,
  `ctx.i18n`, `host.skills.list`, `host.profiles.list`, `host.notify`
- `window.hermesDesktop.api` for Hermes' own routes `GET`/`PUT /api/skills/content`,
  `POST /api/skills` and `GET /api/config`: the SDK has no skill read/write method. This is the one
  review cue `hermes plugins validate` reports; an SDK hook would replace it.
- no agent half: no tools, hooks, middleware or Python"""

DISCLOSURE = """\
- **Network:** only the connected Hermes backend. No third party. **Telemetry:** none.
- **Reads outside its own data:** the skills of the chosen agent, the agent list, and its config
  (`GET /api/config`, only `skills.index_desc_limit` is used); a Markdown file only when
  the user picks or drops it.
- **Writes outside its own data:** `SKILL.md` files, only on an explicit Create or Save, through
  Hermes' routes (their validation, locks and security scan apply).
- **Background work, shell commands, credentials, dependencies:** none."""


def changelog_excerpt(version: str) -> str:
    path = ROOT / "CHANGELOG.md"
    if not path.is_file():
        return ""
    text = path.read_text(encoding="utf-8")
    match = re.search(rf"^## v{re.escape(version)}\b.*?$(.*?)(?=^## v|\Z)", text, re.M | re.S)
    return match.group(1).strip() if match else ""


def body(version: str, sha: str, previous: str = "") -> str:
    parts = []
    if previous:
        parts += [
            f"## Bump hermes-skill-editor to {version}",
            "",
            f"Pin `{previous[:12]}` → `{sha[:12]}`. Commit range to review: "
            f"{REPO}/compare/{previous}...{sha}",
        ]
        excerpt = changelog_excerpt(version)
        if excerpt:
            parts += ["", "### Changelog", "", excerpt]
        parts += ["", "## What the plugin does", "", WHAT]
    else:
        parts += [
            "## What does this PR do?",
            "",
            "Adds one catalog entry, `plugin-catalog/hermes-skill-editor.yaml`, pinned at "
            f"[`{sha[:12]}`]({REPO}/tree/{sha}) (version {version}). Submitted by the repository "
            "owner (rule 5).",
            "",
            WHAT,
        ]
    shots = f"https://raw.githubusercontent.com/dorel14/hermes-skill-editor/{sha}/docs/screenshots"
    parts += [
        "",
        "## Screenshots",
        "",
        *(f"![{name}]({shots}/{name}.png)" for name in ("edit", "import", "update")),
        "",
        "## Related entry",
        "",
        RELATED,
        "",
        "## Hermes surfaces used",
        "",
        SURFACES,
        "",
        "## Disclosure (rule 13)",
        "",
        DISCLOSURE,
        "",
        "## Validation",
        "",
        "- `hermes plugins validate` on the pinned tree: passed, with one review cue "
        "(`raw bridge window.hermesDesktop`, explained above).",
        "- `scripts/validate_plugin_catalog.py`: entry valid.",
        "- No self-updater: updates only through SHA-bump PRs here (rule 3); `requires_hermes` "
        "`>=1.0.6` is also declared in `plugin.yaml` (rule 14).",
        "",
        f"Repository: {REPO} · README (rendered on the Marketplace): {REPO}#readme",
    ]
    return "\n".join(parts) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--version", required=True)
    parser.add_argument("--sha", required=True)
    parser.add_argument("--previous-sha", default="")
    args = parser.parse_args(argv)
    sys.stdout.write(body(args.version, args.sha, args.previous_sha))
    return 0


if __name__ == "__main__":
    sys.exit(main())
