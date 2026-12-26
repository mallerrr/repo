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


BASE = os.environ.get("BASE_URL", "https://mallerrr.github.io/repo").rstrip("/") + "/"
SITE = Path("_site")
ICON = Path("CydiaIcon.png")
LABEL = "mallerrr's Repo"

# Three builds are marked iphoneos-arm. APT cannot tell them apart by CPU or path.
BUILDS = {
    "iphoneos-arm64": ("rootless", "Rootless", "iOS 15+ · arm64", "/var/jb/Applications"),
    "rootful-arm64": ("rootful", "Rootful", "iOS 8+ · arm64", "/Applications"),
    "iphoneos-arm": ("armv7", "32-bit rootful", "iOS 5–10 · armv7", "/Applications"),
    "legacy-rootless-arm64": ("legacy-rootless", "Legacy rootless", "iOS 11–14 · arm64", "/var/Apps"),
}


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


def source_row(kind, files, versions):
    path, title, devices, _ = BUILDS[kind]
    source = escape(BASE + path + "/")
    cydia = ""
    if kind in ("iphoneos-arm", "rootful-arm64"):
        cydia = f'<a href="cydia://url/https://cydia.saurik.com/api/share#?source={source}">Add to Cydia</a>'
    downloads = []
    for file in files:
        version = escape(versions[file])
        size = f"{file.stat().st_size / 1024:.0f} KiB"
        label = f"Download {title} {version} ({size})"
        downloads.append(
            f'<a class="download" href="{source}debs/{escape(file.name)}" '
            f'aria-label="{label}" title="{label}" download>'
            f'<svg aria-hidden="true"><use xlink:href="#download"/></svg>'
            f'{"v" + version if len(files) > 1 else ".deb"}</a>'
        )
    return f"""
    <section id="{path}" aria-labelledby="{path}-title">
      <div class="info">
        <h3 id="{path}-title">{title}</h3>
        <span class="compatibility">{devices}</span>
        <div class="address">
          <span class="source">{source}</span>
          <button hidden type="button" aria-label="Copy {title} source URL" title="Copy source URL">
            <svg aria-hidden="true"><use xlink:href="#copy"/></svg>
          </button>
        </div>
      </div>
      <div class="actions">
        <a class="sileo" href="sileo://source/{source}">Add to Sileo</a>
        {cydia}
        {''.join(downloads)}
      </div>
    </section>"""


def main():
    if SITE.exists():
        raise SystemExit("Build in a fresh directory without an existing _site folder.")
    groups = {kind: [] for kind in BUILDS}
    other = []
    for package in sorted(Path(".").glob("*.deb")):
        if package.is_symlink() or not package.is_file():
            raise ValueError(f"Expected a regular file: {package}")
        kind = package.stem.rsplit("_", 1)[-1]
        if package.name.startswith("WorldOfGooMods_"):
            if kind not in BUILDS:
                raise ValueError(f"Unknown World of Goo Mods variant: {package}")
            groups[kind].append(package)
        else:
            other.append(package)

    # Keep the main address usable by both 64-bit jailbreak types.
    build_source(SITE, LABEL, groups["iphoneos-arm64"] + groups["rootful-arm64"] + other)
    folders = [SITE]
    versions = {}
    rows = []
    paths = []
    for kind, files in groups.items():
        if files:
            path, title, _, layout = BUILDS[kind]
            folder = SITE / path
            build_source(folder, f"{LABEL} ({title})", files)
            folders.append(folder)
            for file in files:
                versions[file] = subprocess.check_output(["dpkg-deb", "-f", file, "Version"], text=True).strip()
            rows.append(source_row(kind, files, versions))
            paths.append(f"<li>{title} · {layout}</li>")
    # A shared version label only applies when every download is the same release.
    releases = set(versions.values())
    version = f"v{escape(releases.pop())}" if len(releases) == 1 else ""
    page = Path("page.html").read_text().replace("<!-- builds -->", "".join(rows))
    page = page.replace("<!-- version -->", version).replace("<!-- paths -->", "".join(paths))
    for folder in folders:
        (folder / "index.html").write_text(page)


if __name__ == "__main__":
    main()
