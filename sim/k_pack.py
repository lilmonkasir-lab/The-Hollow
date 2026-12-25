#!/usr/bin/env python3
"""Bump manifests to the VERSION in scripts/constants.js and pack the .mcaddon + .zip.

Mirrors how 1.10.0 was built: fixed timestamps (2026-12-25 12:00), compression level 9,
no directory entries. Outputs land in the repo root:
  The-Hollow-<VERSION>.mcaddon   (TheHollowBP/ + TheHollowRP/ at the top level)
  The hollow.zip                 (the same tree under a "The hollow/" folder)
Only header/modules versions and the RP-uuid dependency move; the @minecraft/* dependency
version strings ("2.8.0" / "2.0.0") are never touched.
"""
import json, os, re, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACK = os.environ.get("PACK", "/home/user/hollowkit/pack")
BP = os.path.join(PACK, "TheHollowBP")
RP = os.path.join(PACK, "TheHollowRP")
RP_UUID = "16a02f8e-6464-536d-b056-b7dbba7b83b5"
STAMP = (2026, 12, 25, 12, 0, 0)


def version():
    src = open(os.path.join(BP, "scripts", "constants.js")).read()
    m = re.search(r'export const VERSION = "(\d+)\.(\d+)\.(\d+)"', src)
    if not m:
        raise SystemExit("VERSION not found in constants.js")
    return [int(x) for x in m.groups()]


def bump_manifests(ver):
    for path, is_bp in [(os.path.join(BP, "manifest.json"), True), (os.path.join(RP, "manifest.json"), False)]:
        man = json.load(open(path))
        man["header"]["version"] = ver
        for mod in man.get("modules", []):
            mod["version"] = ver
        if is_bp:
            for dep in man.get("dependencies", []):
                if dep.get("uuid") == RP_UUID:
                    dep["version"] = ver
        with open(path, "w") as f:
            json.dump(man, f, indent=4)
            f.write("\n")


def collect():
    out = []
    for base, prefix in [(BP, "TheHollowBP"), (RP, "TheHollowRP")]:
        for dirpath, _dirs, files in os.walk(base):
            for fn in files:
                full = os.path.join(dirpath, fn)
                rel = os.path.relpath(full, PACK)
                out.append((full, rel))
    return sorted(out, key=lambda t: t[1])


def write_zip(path, entries, arc_prefix=""):
    if os.path.exists(path):
        os.remove(path)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for full, rel in entries:
            info = zipfile.ZipInfo(arc_prefix + rel.replace(os.sep, "/"), date_time=STAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o600 << 16
            z.writestr(info, open(full, "rb").read())
    return os.path.getsize(path)


def main():
    ver = version()
    bump_manifests(ver)
    dotted = ".".join(str(x) for x in ver)
    entries = collect()
    mcaddon = os.path.join(ROOT, f"The-Hollow-{dotted}.mcaddon")
    for old in [os.path.join(ROOT, f) for f in os.listdir(ROOT) if f.startswith("The-Hollow-") and f.endswith(".mcaddon")]:
        if old != mcaddon:
            os.remove(old)
    size = write_zip(mcaddon, entries)
    zsize = write_zip(os.path.join(ROOT, "The hollow.zip"), entries, arc_prefix="The hollow/")
    print(f"{mcaddon}: {size} bytes, {len(entries)} files")
    print(f"The hollow.zip: {zsize} bytes, {len(entries)} files (version {dotted})")


if __name__ == "__main__":
    main()
