"""Cohérence des versions, de l'entrée du catalogue et des messages de commit."""

import sys
import tomllib
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import catalog_entry  # noqa: E402
import catalog_pr_body  # noqa: E402
import check_commits  # noqa: E402

SHA = "a" * 40


def test_versions_identiques():
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]
    manifest = yaml.safe_load((ROOT / "plugin.yaml").read_text(encoding="utf-8"))
    assert manifest["version"] == project["version"]


def test_entree_du_catalogue():
    assert catalog_entry.check() == []
    entry = yaml.safe_load(catalog_entry.render(SHA, "1.2.3"))
    assert (entry["sha"], entry["version"]) == (SHA, "1.2.3")
    for url in entry["screenshots"]:
        assert (ROOT / url.split(f"/{SHA}/")[1]).is_file()


def test_description_de_la_pr():
    assert "Adds one catalog entry" in catalog_pr_body.body("0.1.0", SHA)
    assert f"compare/{'b' * 40}...{SHA}" in catalog_pr_body.body("0.2.0", SHA, "b" * 40)


@pytest.mark.parametrize("header, ok", [
    ("feat(import): plusieurs fichiers", True),
    ("fix: description vide", True),
    ("Ajout d'un truc", False),
])
def test_messages_de_commit(header, ok):
    assert (check_commits.check_header(header) is None) is ok
