"""Build flat APT sources for the different iOS installation layouts."""

from base64 import b64encode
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
REPO_ICON = Path("CydiaIcon.png")
PACKAGE_ICON = Path("iOStool.png")
LABEL = "mallerrr's Repo"
CYDIA_URL = BASE + "cydia/"


def write_release(folder, title, architectures):
    indexes = [folder / name for name in ("Packages", "Packages.gz", "Packages.bz2")]
    lines = [
        f"Origin: {LABEL}", f"Label: {title}", "Suite: stable", "Codename: ios",
        "Version: 1.0", f"Architectures: {architectures}", "Components: main",
        "Description: iOStool for iOS", f"Date: {formatdate(usegmt=True)}",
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


def package_row(build, files, source):
    preview_url = escape(f"{BASE}preview/#{build.path}")
    links = [f'<a href="{preview_url}" aria-label="Preview {build.name}">Preview</a>']
    for package in files:
        version = subprocess.check_output(["dpkg-deb", "-f", package, "Version"], text=True).strip()
        size = f"{package.stat().st_size / 1024:.0f} KiB"
        label = f"Download {build.name} {escape(version)} ({size})"
        url = escape(f"{source}debs/{package.name}")
        links.append(
            f'<a class="download" href="{url}" aria-label="{label}" title="{label}" download>'
            f'<svg aria-hidden="true"><use xlink:href="#download"/></svg>'
            f'v{escape(version)} .deb</a>'
        )
    return f"""
    <section id="{build.path}" aria-labelledby="{build.path}-title">
      <img src="{PACKAGE_ICON}" width="46" height="46" alt="">
      <div class="info">
        <h3 id="{build.path}-title">{build.name}</h3>
        <p>{build.description}</p>
      </div>
      <div class="actions">{''.join(links)}</div>
    </section>"""


def render_page(source, groups):
    is_cydia = source == CYDIA_URL
    sileo_link = f'<a class="sileo" href="sileo://source/{escape(BASE)}">Add to Sileo</a>'
    cydia_link = f'<a href="cydia://url/https://cydia.saurik.com/api/share#?source={escape(CYDIA_URL)}">Add to Cydia</a>'
    rows = []
    paths = []
    for kind, files in groups.items():
        if files:
            build = BUILDS[kind]
            rows.append(package_row(build, files, source))
            paths.append(f"<li>{build.title} · {build.layout}</li>")

    page = Path("page.html").read_text()
    replacements = {
        "<!-- builds -->": "".join(rows),
        "<!-- paths -->": "".join(paths),
        "{{source}}": escape(source),
        "{{sileo}}": escape(BASE),
        "{{cydia}}": escape(CYDIA_URL),
        "<!-- managers -->": cydia_link + sileo_link if is_cydia else sileo_link + cydia_link,
        "{{category}}": "World of Goo · Cydia" if is_cydia else "World of Goo",
        "{{guidance}}": ("Choose Legacy Rootful for 32-bit devices or Rootful for 64-bit devices."
                         if is_cydia else "Install only the build that matches your device and jailbreak."),
    }
    for marker, value in replacements.items():
        page = page.replace(marker, value)
    return page


def build_preview():
    # Keep the same HTML usable from Pages and as an offline desktop preview.
    folder = Path("preview")
    html = (folder / "index.html").read_text(encoding="utf-8")
    mark = b64encode((folder / "Mark.png").read_bytes()).decode("ascii")
    return (html.replace("{{mark}}", "data:image/png;base64," + mark)
                .replace("{{styles}}", (folder / "preview.css").read_text(encoding="utf-8"))
                .replace("{{script}}", (folder / "preview.js").read_text(encoding="utf-8")))


def publish(staging):
    groups = {kind: [] for kind in BUILDS}
    all_files = []
    for package in sorted(Path(".").glob("*.deb")):
        if package.is_symlink() or not package.is_file():
            raise ValueError(f"Expected a regular file: {package}")
        if package.name.startswith("iOStool_"):
            kind = package.stem.rsplit("_", 1)[-1]
            if kind not in BUILDS:
                raise ValueError(f"Unknown iOStool variant: {package}")
            package = package_for_source(package, BUILDS[kind], BASE + PACKAGE_ICON.name, staging)
            groups[kind].append(package)
        all_files.append(package)

    build_source(SITE, LABEL, all_files)
    preview = SITE / "preview"
    preview.mkdir()
    (preview / "index.html").write_text(build_preview(), encoding="utf-8")
    page = render_page(BASE, groups)
    (SITE / "index.html").write_text(page)
    for kind, files in groups.items():
        if not files:
            continue
        build = BUILDS[kind]
        folder = SITE / build.path
        build_source(folder, f"{LABEL} ({build.title})", files)
        (folder / "index.html").write_text(page)

    # Legacy rootlessJB also uses iphoneos-arm, but installs to /var/Apps.
    # Cydia's rootful devices need the builds installed in /Applications.
    rootful = {kind: files for kind, files in groups.items() if BUILDS[kind].layout == "/Applications"}
    cydia = SITE / "cydia"
    build_source(cydia, f"{LABEL} (Cydia)", [file for files in rootful.values() for file in files])
    (cydia / "index.html").write_text(render_page(CYDIA_URL, rootful))


if __name__ == "__main__":
    if SITE.exists():
        raise SystemExit("Build in a fresh directory without an existing _site folder.")
    with tempfile.TemporaryDirectory() as staging:
        publish(Path(staging))
