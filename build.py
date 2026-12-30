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


def repository_pages(source, groups):
    """Render the same paragraphs as unstyled HTML and as a plain text file."""
    paragraphs = []
    text = []

    def paragraph(lines, links=(), anchor=None):
        tag = f'<p id="{escape(anchor)}">' if anchor else "<p>"
        body = [escape(line) for line in lines]
        plain = list(lines)
        if links:
            body.append(" | ".join(f'<a href="{escape(url)}">{escape(label)}</a>' for label, url in links))
            plain.extend(f"{label}  {url}" for label, url in links)
        paragraphs.append("  " + tag + "<br>\n    ".join(body) + "</p>")
        text.append("\n".join(plain))

    managers = [
        ("Add to Sileo", f"sileo://source/{BASE}"),
        ("Add to Cydia", f"cydia://url/https://cydia.saurik.com/api/share#?source={CYDIA_URL}"),
    ]
    if source == CYDIA_URL:
        managers.reverse()
    paragraph(["mallerrr’s Repo", "iOStool for World of Goo on iOS", source], managers)

    paragraph(["Choose one build for your device and jailbreak. Back up your add-ins before switching builds."])
    for kind, files in groups.items():
        if not files:
            continue
        build = BUILDS[kind]
        downloads = [("Preview", f"{BASE}preview/#{build.path}")]
        for package in files:
            version = subprocess.check_output(["dpkg-deb", "-f", package, "Version"], text=True).strip()
            size = f"{package.stat().st_size / 1024:.0f} KiB"
            downloads.append((f"Download {version} .deb ({size})", f"{source}debs/{package.name}"))
        paragraph([build.name, f"iOS {build.ios} · {build.cpu} · {build.layout}"], downloads, build.path)

    paragraph(["Sileo", "Open Sources → + and paste the address below.", BASE])
    paragraph(["Cydia", "Open Sources → Edit → Add and paste the address below. On older versions, look under Manage → Sources.", CYDIA_URL])
    paragraph(["Refresh your sources and look for iOStool under World of Goo.",
               "Sileo may hide incompatible builds. The Cydia source includes both rootful builds."])
    if any(files and BUILDS[kind].path == "legacy-rootless" for kind, files in groups.items()):
        paragraph(["Use Legacy Rootless only for rootlessJB with the /var/Apps layout."])

    paragraph(["iOStool is an independent iOS adaptation of GooTool by David C. A. Croft.",
               "Each download includes the license. World of Goo is sold separately."])
    paragraph([], [("GitHub", "https://github.com/mallerrr/repo")])
    template = Path("page.html").read_text(encoding="utf-8")
    return template.replace("{{content}}", "\n".join(paragraphs)), "\n\n".join(text) + "\n"


def write_pages(folder, pages):
    html, text = pages
    (folder / "index.html").write_text(html, encoding="utf-8")
    (folder / "index.txt").write_text(text, encoding="utf-8")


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
    pages = repository_pages(BASE, groups)
    write_pages(SITE, pages)
    for kind, files in groups.items():
        if not files:
            continue
        build = BUILDS[kind]
        folder = SITE / build.path
        build_source(folder, f"{LABEL} ({build.title})", files)
        write_pages(folder, pages)

    # Legacy rootlessJB also uses iphoneos-arm, but installs to /var/Apps.
    # Cydia's rootful devices need the builds installed in /Applications.
    rootful = {kind: files for kind, files in groups.items() if BUILDS[kind].layout == "/Applications"}
    cydia = SITE / "cydia"
    build_source(cydia, f"{LABEL} (Cydia)", [file for files in rootful.values() for file in files])
    write_pages(cydia, repository_pages(CYDIA_URL, rootful))


if __name__ == "__main__":
    if SITE.exists():
        raise SystemExit("Build in a fresh directory without an existing _site folder.")
    with tempfile.TemporaryDirectory() as staging:
        publish(Path(staging))
