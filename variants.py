"""Metadata for the four iOS builds of iOStool."""

from dataclasses import dataclass
from pathlib import Path
import shutil
import subprocess
import tempfile


@dataclass(frozen=True)
class Variant:
    path: str
    title: str
    ios: str
    cpu: str
    layout: str
    firmware: str

    @property
    def identifier(self):
        return "io.github.mallerrr.worldofgoomods." + self.title.lower().replace(" ", "-")

    @property
    def name(self):
        return f"iOStool Beta ({self.title})"

    @property
    def description(self):
        target = "rootlessJB at /var/Apps" if self.path == "legacy-rootless" else self.title.lower()
        return (f"Manage World of Goo add-ins on iOS {self.ios} ({self.cpu}, {target}). "
                "Back up your add-ins and saves before testing this beta.")


# Preserve the existing URL paths for anyone who added a single-build source.
BUILDS = {
    "iphoneos-arm64": Variant("rootless", "Rootless", "15+", "arm64",
                               "/var/jb/Applications", "firmware (>= 15.0)"),
    "rootful-arm64": Variant("rootful", "Rootful", "8+", "arm64",
                             "/Applications", "firmware (>= 8.0)"),
    "iphoneos-arm": Variant("armv7", "Legacy Rootful", "5–10", "armv7",
                            "/Applications", "firmware (>= 5.0), firmware (<< 11.0)"),
    "legacy-rootless-arm64": Variant("legacy-rootless", "Legacy Rootless", "11–14", "arm64",
                                     "/var/Apps", "firmware (>= 11.0), firmware (<< 15.0)"),
}
ORIGINAL_ID = "local.gootool.legacy"


def package_for_source(package, build, icon_url, staging):
    """Change the Debian control archive only. Keep the signed app payload intact."""
    original_id = subprocess.check_output(["dpkg-deb", "-f", package, "Package"], text=True).strip()
    if original_id not in (ORIGINAL_ID, build.identifier):
        raise ValueError(f"Unexpected package ID for {package.name}: {original_id}")
    architecture = subprocess.check_output(["dpkg-deb", "-f", package, "Architecture"], text=True).strip()
    expected = "iphoneos-arm64" if build.path == "rootless" else "iphoneos-arm"
    if architecture != expected:
        raise ValueError(f"{package.name} needs architecture {expected}")

    # All builds use the same iOS bundle ID, even when the installation paths differ.
    conflicts = [ORIGINAL_ID] + [b.identifier for b in BUILDS.values() if b != build]
    fields = {
        "Package": build.identifier,
        "Name": build.name,
        "Section": "World of Goo",
        "Description": build.description,
        "Depends": build.firmware,
        "Icon": icon_url,
        "Conflicts": ", ".join(conflicts),
    }
    if build.path != "legacy-rootless":
        fields["Description"] += "\n Supports World of Goo for iPad 1.0, both 1.3 editions, HD 1.4, 1.5 and 1.6."

    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        control_dir = folder / "DEBIAN"
        subprocess.run(["dpkg-deb", "--control", package, control_dir], check=True)
        control = control_dir / "control"
        original = control.read_text()
        keep = False
        lines = []
        for line in original.splitlines():
            if line.startswith((" ", "\t")):
                if keep:
                    lines.append(line)
            elif line:
                keep = line.partition(":")[0] not in fields
                if keep:
                    lines.append(line)
        metadata = "\n".join(f"{name}: {value}" for name, value in fields.items())
        updated = metadata + "\n" + "\n".join(lines) + "\n"
        if updated == original:
            return package

        members = subprocess.check_output(["ar", "t", package], text=True).splitlines()
        if members != ["debian-binary", "control.tar.gz", "data.tar.gz"]:
            raise ValueError(f"Unexpected archive layout for {package.name}")
        control.write_text(updated)
        archive = folder / "control.tar.gz"
        subprocess.run(["tar", "--owner=0", "--group=0", "--mtime=@0", "--sort=name",
                        "-czf", archive, "-C", control_dir, "."], check=True)
        result = staging / package.name
        shutil.copyfile(package, result)
        subprocess.run(["ar", "rD", result, archive], check=True)
        return result
