"""Build flat APT sources for the different iOS installation layouts."""

import bz2
import gzip
import hashlib
from email.utils import formatdate
from pathlib import Path
import os
import shutil
import subprocess
import tempfile

from variants import BUILDS, package_for_source


BASE = os.environ.get("BASE_URL", "https://mallerrr.github.io/repo").rstrip("/") + "/"
SITE = Path("_site")
REPO_ICON = Path("CydiaIcon.png")
PACKAGE_ICON = Path("iOStool.png")
LABEL = "mallerrr's Repo"


def write_release(folder, title, architectures):
    indexes = [folder / name for name in ("Packages", "Packages.gz", "Packages.bz2")]
    lines = [
        f"Origin: {LABEL}", f"Label: {title}", "Suite: stable", "Codename: ios",
        "Version: 1.0", f"Architectures: {architectures}", "Components: main",
        "Description: iOStool Beta for iOS", f"Date: {formatdate(usegmt=True)}",
    ]
    for field, algorithm in (("MD5Sum", "md5"), ("SHA1", "sha1"), ("SHA256", "sha256"), ("SHA512", "sha512")):
        lines.append(field + ":")
        for index in indexes:
            data = index.read_bytes()
            checksum = hashlib.new(algorithm, data).hexdigest()
            lines.append(f" {checksum} {len(data)} {index.name}")
    (folder / "Release").write_text("\n".join(lines) + "\n")


def build_source(folder, title, files):
    debs = folder / "debs"
    debs.mkdir(parents=True)
    for package in files:
        shutil.copyfile(package, debs / package.name)
    for icon in (REPO_ICON, PACKAGE_ICON):
        shutil.copyfile(icon, folder / icon)

    packages = subprocess.check_output(
        ["dpkg-scanpackages", "--multiversion", "debs"], cwd=folder, text=True
    )
    seen = set()
    architectures = set()
    records = []
    for record in packages.strip().split("\n\n"):
        fields = dict(line.split(": ", 1) for line in record.splitlines()
                      if ": " in line and not line.startswith((" ", "\t")))
        key = fields["Package"], fields["Version"], fields["Architecture"]
        if key in seen:
            raise ValueError(f"Duplicate package in {folder}: {key}")
        seen.add(key)
        architectures.add(fields["Architecture"])
        if "Icon" not in fields:
            record += f"\nIcon: {BASE}{PACKAGE_ICON}"
        records.append(record)

    data = ("\n\n".join(records) + "\n\n").encode()
    (folder / "Packages").write_bytes(data)
    (folder / "Packages.gz").write_bytes(gzip.compress(data, mtime=0))
    (folder / "Packages.bz2").write_bytes(bz2.compress(data))
    write_release(folder, title, " ".join(sorted(architectures)))


def publish(staging):
    groups = {kind: [] for kind in BUILDS}
    all_files = []
    for package in sorted(Path(".").glob("*.deb")):
        if package.is_symlink() or not package.is_file():
            raise ValueError(f"Expected a regular file: {package}")
        if package.name.startswith("iOStool_"):
            raise ValueError(f"Remove the old release package before publishing the beta: {package}")
        if package.name.startswith("iOStoolBeta_"):
            kind = package.stem.rsplit("_", 1)[-1]
            if kind not in BUILDS:
                raise ValueError(f"Unknown iOStool variant: {package}")
            package = package_for_source(package, BUILDS[kind], BASE + PACKAGE_ICON.name, staging)
            groups[kind].append(package)
        all_files.append(package)

    build_source(SITE, LABEL, all_files)
    for kind, files in groups.items():
        if not files:
            continue
        build = BUILDS[kind]
        folder = SITE / build.path
        build_source(folder, f"{LABEL} ({build.title})", files)

    # Legacy rootlessJB also uses iphoneos-arm, but installs to /var/Apps.
    # Cydia's rootful devices need the builds installed in /Applications.
    rootful = {kind: files for kind, files in groups.items() if BUILDS[kind].layout == "/Applications"}
    cydia = SITE / "cydia"
    build_source(cydia, f"{LABEL} (Cydia)", [file for files in rootful.values() for file in files])


if __name__ == "__main__":
    if SITE.exists():
        raise SystemExit("Build in a fresh directory without an existing _site folder.")
    with tempfile.TemporaryDirectory() as staging:
        publish(Path(staging))
