#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import zipfile
from pathlib import Path, PurePosixPath

EXPECTED_NAME = "Aviation-Learning-Platform-iPad-Local-1.2.6.zip"
EXPECTED_SHA256 = "0aae1a0a01ff2f9cccfda078f585b1a07166117dea52aa51037a7012ecf51c30"
EXPECTED_RELEASE = "1.2.6"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def safe_member(name: str) -> bool:
    path = PurePosixPath(name)
    if path.is_absolute() or ".." in path.parts:
        return False
    return not any(part.startswith("\\") for part in path.parts)


def find_web_root(stage: Path) -> Path:
    candidates = [stage]
    candidates.extend(path for path in stage.iterdir() if path.is_dir())
    for candidate in candidates:
        if (candidate / "platform.html").is_file() and (candidate / "js").is_dir() and (candidate / "data").is_dir():
            return candidate
    raise RuntimeError("platform.html/js/data를 포함한 1.2.6 web root를 찾지 못했습니다.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify and extract the canonical ALP 1.2.6 iPad payload for the 1.2.7 release.")
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--output", type=Path, default=Path("dist/release-1.2.7/base-1.2.6"))
    args = parser.parse_args()

    artifact = args.artifact.resolve()
    if not artifact.is_file():
        raise FileNotFoundError(artifact)

    actual_sha = sha256_file(artifact)
    if actual_sha != EXPECTED_SHA256:
        raise RuntimeError(
            f"1.2.6 canonical base hash mismatch: expected {EXPECTED_SHA256}, got {actual_sha}. "
            "Do not build 1.2.7 from a reconstructed or development payload."
        )

    output = args.output.resolve()
    if output.exists():
        shutil.rmtree(output)
    output.mkdir(parents=True)

    with zipfile.ZipFile(artifact) as archive:
        bad = [info.filename for info in archive.infolist() if not safe_member(info.filename)]
        if bad:
            raise RuntimeError(f"unsafe ZIP member: {bad[0]}")
        archive.testzip()
        archive.extractall(output)

    web_root = find_web_root(output)
    required = [
        "platform.html",
        "local-bank-manager.html",
        "manifest.json",
        "sw.js",
        "js",
        "css",
        "data",
    ]
    missing = [name for name in required if not (web_root / name).exists()]
    if missing:
        raise RuntimeError("canonical base is incomplete: " + ", ".join(missing))

    report = {
        "result": "PASS",
        "release": EXPECTED_RELEASE,
        "artifact": artifact.name,
        "sha256": actual_sha,
        "expectedArtifactName": EXPECTED_NAME,
        "webRoot": str(web_root),
        "files": sum(1 for path in web_root.rglob("*") if path.is_file()),
        "nextRelease": "1.2.7",
    }
    report_path = output.parent / "base-verification.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
