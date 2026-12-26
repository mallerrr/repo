"""Build flat APT sources for the different iOS installation layouts."""

import bz2
import gzip
import hashlib
from email.utils import formatdate
from html import escape
from pathlib import Path
import os
import shutil
import subprocess
import tempfile

from variants import BUILDS, package_for_source


BASE = os.environ.get("BASE_URL", "https://mallerrr.github.io/repo").rstrip("/") + "/"
SITE = Path("_site")
ICON = Path("CydiaIcon.png")
LABEL = "mallerrr's Repo"


def write_release(folder, title, architectures):
    indexes = [folder / name for name in ("Packages", "Packages.gz", "Packages.bz2")]
    lines = [
        f"Origin: {LABEL}", f"Label: {title}", "Suite: stable", "Codename: ios",
        "Version: 1.0", f"Architectures: {architectures}", "Components: main",
        "Description: World of Goo Mods for iOS", f"Date: {formatdate(usegmt=True)}",
    ]
    for field, algorithm in (("MD5Sum", "md5"), ("SHA256", "sha256"), ("SHA512", "sha512")):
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
    shutil.copyfile(ICON, folder / ICON)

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
            record += f"\nIcon: {BASE}{ICON}"
        records.append(record)

    data = ("\n\n".join(records) + "\n\n").encode()
    (folder / "Packages").write_bytes(data)
    (folder / "Packages.gz").write_bytes(gzip.compress(data, mtime=0))
    (folder / "Packages.bz2").write_bytes(bz2.compress(data))
    write_release(folder, title, " ".join(sorted(architectures)))


def package_row(build, files):
    links = []
    for package in files:
        version = subprocess.check_output(["dpkg-deb", "-f", package, "Version"], text=True).strip()
        size = f"{package.stat().st_size / 1024:.0f} KiB"
        label = f"Download {build.name} {escape(version)} ({size})"
        url = escape(f"{BASE}debs/{package.name}")
        links.append(
            f'<a class="download" href="{url}" aria-label="{label}" title="{label}" download>'
            f'<svg aria-hidden="true"><use xlink:href="#download"/></svg>'
            f'v{escape(version)} .deb</a>'
        )
    return f"""
    <section id="{build.path}" aria-labelledby="{build.path}-title">
      <img src="CydiaIcon.png" width="46" height="46" alt="">
      <div class="info">
        <h3 id="{build.path}-title">{build.name}</h3>
        <p>{build.description}</p>
      </div>
      <div class="actions">{''.join(links)}</div>
    </section>"""


def publish(staging):
    groups = {kind: [] for kind in BUILDS}
    all_files = []
    for package in sorted(Path(".").glob("*.deb")):
        if package.is_symlink() or not package.is_file():
            raise ValueError(f"Expected a regular file: {package}")
        if package.name.startswith("WorldOfGooMods_"):
            kind = package.stem.rsplit("_", 1)[-1]
            if kind not in BUILDS:
                raise ValueError(f"Unknown World of Goo Mods variant: {package}")
            package = package_for_source(package, BUILDS[kind], BASE + ICON.name, staging)
            groups[kind].append(package)
        all_files.append(package)

    build_source(SITE, LABEL, all_files)
    folders = [SITE]
    rows = []
    paths = []
    for kind, files in groups.items():
        if not files:
            continue
        build = BUILDS[kind]
        folder = SITE / build.path
        build_source(folder, f"{LABEL} ({build.title})", files)
        folders.append(folder)
        rows.append(package_row(build, files))
        paths.append(f"<li>{build.title} · {build.layout}</li>")

    page = Path("page.html").read_text().replace("<!-- builds -->", "".join(rows))
    page = page.replace("<!-- paths -->", "".join(paths)).replace("{{source}}", escape(BASE))
    for folder in folders:
        (folder / "index.html").write_text(page)


if __name__ == "__main__":
    if SITE.exists():
        raise SystemExit("Build in a fresh directory without an existing _site folder.")
    with tempfile.TemporaryDirectory() as staging:
        publish(Path(staging))
