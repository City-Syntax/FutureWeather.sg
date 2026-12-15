# -*- coding: utf-8 -*-
"""Fetch the UT&C source code into workflow/UTC_Model.

The downscaling workflow runs the urban ecohydrological model Urban Tethys-Chloris (UT&C) of
Naika Meili, Simone Fatichi and co-authors.  UT&C is third-party code and is not part of this
repository.  This script downloads it from its authors' repository,
https://github.com/NaikaMeili/UTC_ModelCode, at the commit the published weather files were
produced with, and copies the contents of its UTC_Model/ folder into workflow/UTC_Model/.
Files that already exist there are left as they are.

Usage
  python tools/fetch_utc.py                 fetch the pinned commit into workflow/UTC_Model
  python tools/fetch_utc.py --ref <commit>  another commit, branch or tag of the UT&C repository
  python tools/fetch_utc.py --dest <folder> another target folder

The downloaded code stays under the terms of its authors; workflow/.gitignore keeps it out of
version control.  Please cite UT&C when you use it (see workflow/README.md).
Only the Python standard library is needed.
"""
import argparse
import io
import os
import sys
import urllib.request
import zipfile

REPO = "NaikaMeili/UTC_ModelCode"
PINNED = "b7c4c0617133681b678ec066cbcd881a8fb97aae"      # 28 June 2024, UT&C before the building energy model
HERE = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(os.path.dirname(HERE), "workflow", "UTC_Model")


def main():
    ap = argparse.ArgumentParser(description="Fetch the UT&C source code into workflow/UTC_Model.")
    ap.add_argument("--ref", default=PINNED, help="commit, branch or tag of %s (default: the pinned commit)" % REPO)
    ap.add_argument("--dest", default=DEST, help="target folder (default: workflow/UTC_Model)")
    a = ap.parse_args()

    url = "https://github.com/%s/archive/%s.zip" % (REPO, a.ref)
    print("downloading", url)
    req = urllib.request.Request(url, headers={"User-Agent": "fetch_utc"})
    with urllib.request.urlopen(req, timeout=120) as r:
        blob = r.read()
    print("  %.1f MB" % (len(blob) / 1e6))

    dest = os.path.abspath(a.dest)
    copied = kept = 0
    with zipfile.ZipFile(io.BytesIO(blob)) as zf:
        members = [m for m in zf.infolist() if not m.is_dir()]
        roots = {m.filename.split("/")[0] for m in members}
        if len(roots) != 1:
            sys.exit("unexpected archive layout: %s" % sorted(roots)[:3])
        prefix = roots.pop() + "/UTC_Model/"
        inside = [m for m in members if m.filename.startswith(prefix)]
        if not inside:
            sys.exit("the archive has no UTC_Model/ folder")
        for m in inside:
            rel = m.filename[len(prefix):]
            out = os.path.abspath(os.path.join(dest, *rel.split("/")))
            if os.path.commonpath([dest, out]) != dest:      # never write outside the target folder
                sys.exit("unsafe path in the archive: " + m.filename)
            if os.path.exists(out):
                kept += 1
                continue
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with zf.open(m) as src, open(out, "wb") as dst:
                dst.write(src.read())
            copied += 1
    print("UT&C %s -> %s" % (a.ref[:12], dest))
    print("  %d files copied, %d already there and left as they are" % (copied, kept))
    print("UT&C is third-party code (Meili, Fatichi and co-authors) and stays under the terms of its authors.")
    print("Next: workflow/README.md, \"Third-party code: UT&C\" and \"NUS example without the project data\".")


if __name__ == "__main__":
    main()
