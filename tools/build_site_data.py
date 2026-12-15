# -*- coding: utf-8 -*-
"""Build the two data folders the website reads (docs/epw and docs/npz16).

GitHub Pages publishes at most 1 GB per site, so the site cannot hold the weather files as plain
text (4.3 GB) nor the full canyon-model output (0.7 GB).  This tool derives two compact folders,
both without recompressing or changing a single value:

  docs/epw/<id>/<id>_<scenario>_TCanyon.epw.zip
      one zip per EPW file.  The deflate stream of every file is copied as it is from the
      dataset archive published at figshare (SG_MSS_downscaled_EPW.zip,
      https://doi.org/10.6084/m9.figshare.35005411), so each zip unpacks to exactly the
      published file (same CRC-32).

  docs/npz16/<id>__<scenario>.npz
      the three series the "pre/post downscaling" chart draws (TCanyon, Qf_canyon, LE_canyon),
      copied as they are from data/npz16/<id>__<scenario>.npz (16 series).

Usage
  python tools/build_site_data.py epw   <SG_MSS_downscaled_EPW.zip> docs/epw
  python tools/build_site_data.py npz   data/npz16 docs/npz16
  python tools/build_site_data.py check <SG_MSS_downscaled_EPW.zip> docs/epw data/npz16 docs/npz16

Only the Python standard library is needed (numpy only for "check").
"""
import os
import struct
import sys
import zipfile

NPZ_KEYS = ("TCanyon", "Qf_canyon", "LE_canyon")          # read by docs/js/downscale_chart.js
LOCAL, CENTRAL, END = 0x04034B50, 0x02014B50, 0x06054B50


def raw_entry(fh, info):
    """(name, flags, method, dos time, dos date, crc, csize, usize, compressed bytes) of one archive member."""
    fh.seek(info.header_offset)
    h = fh.read(30)
    sig, _, _, _, _, _, _, _, _, nlen, xlen = struct.unpack("<IHHHHHIIIHH", h)
    if sig != LOCAL:
        raise ValueError("no local file header at %d (%s)" % (info.header_offset, info.filename))
    fh.seek(info.header_offset + 30 + nlen + xlen)
    data = fh.read(info.compress_size)
    if len(data) != info.compress_size:
        raise ValueError("truncated member " + info.filename)
    y, mo, d, hh, mi, ss = info.date_time
    return (info.filename, info.flag_bits, info.compress_type, hh << 11 | mi << 5 | ss // 2,
            (y - 1980) << 9 | mo << 5 | d, info.CRC, info.compress_size, info.file_size, data)


def write_zip(path, entries):
    """Write a plain (non-zip64) archive from raw entries; names are the given ones, streams are not touched."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out, central, offset = [], [], 0
    for name, flags, method, t, d, crc, csize, usize, data in entries:
        if flags & 0x1:
            raise ValueError("encrypted member " + name)
        if csize >= 0xFFFFFFFF or usize >= 0xFFFFFFFF:
            raise ValueError("member too large for a plain zip: " + name)
        nm = name.encode("utf-8")
        fl = (flags & 0x6) | 0x800                         # keep the deflate-option bits, names are UTF-8
        out += [struct.pack("<IHHHHHIIIHH", LOCAL, 20, fl, method, t, d, crc, csize, usize, len(nm), 0), nm, data]
        central += [struct.pack("<IHHHHHHIIIHHHHHII", CENTRAL, 20, 20, fl, method, t, d, crc, csize, usize,
                                len(nm), 0, 0, 0, 0, 0, offset), nm]
        offset += 30 + len(nm) + csize
    cd = b"".join(central)
    out += [cd, struct.pack("<IHHHHIIH", END, 0, 0, len(entries), len(entries), len(cd), offset, 0)]
    with open(path, "wb") as f:
        f.write(b"".join(out))


def build_epw(archive, dst):
    n = size = 0
    with zipfile.ZipFile(archive) as zf, open(archive, "rb") as fh:
        for info in zf.infolist():
            if info.is_dir() or not info.filename.lower().endswith(".epw"):
                continue
            base = os.path.basename(info.filename)
            sub = os.path.basename(os.path.dirname(info.filename))
            e = raw_entry(fh, info)
            out = os.path.join(dst, sub, base + ".zip")
            write_zip(out, [(base,) + e[1:]])
            n += 1
            size += os.path.getsize(out)
    print("epw: %d files -> %s (%.1f MB)" % (n, dst, size / 1e6))


def build_npz(src, dst):
    n = size = 0
    for f in sorted(os.listdir(src)):
        if not f.endswith(".npz"):
            continue
        p = os.path.join(src, f)
        with zipfile.ZipFile(p) as zf, open(p, "rb") as fh:
            entries = [raw_entry(fh, zf.getinfo(k + ".npy")) for k in NPZ_KEYS]
        out = os.path.join(dst, f)
        write_zip(out, entries)
        n += 1
        size += os.path.getsize(out)
    print("npz: %d files -> %s (%.1f MB)" % (n, dst, size / 1e6))


def check(archive, epw_dir, npz_src, npz_dst):
    import numpy as np
    bad = n = 0
    with zipfile.ZipFile(archive) as zf:
        members = [i for i in zf.infolist() if i.filename.lower().endswith(".epw")]
        for info in members:
            base = os.path.basename(info.filename)
            sub = os.path.basename(os.path.dirname(info.filename))
            with zipfile.ZipFile(os.path.join(epw_dir, sub, base + ".zip")) as one:
                (m,) = one.infolist()
                ok = m.filename == base and m.CRC == info.CRC and m.file_size == info.file_size and one.testzip() is None
            n += 1
            bad += not ok
    on_disk = sum(len([f for f in fs if f.endswith(".epw.zip")]) for _, _, fs in os.walk(epw_dir))
    print("epw: %d members checked (unpacked and CRC-tested), %d differ, %d zips on disk" % (n, bad, on_disk))
    bad2 = n2 = 0
    for f in sorted(os.listdir(npz_src)):
        if not f.endswith(".npz"):
            continue
        a, b = np.load(os.path.join(npz_src, f)), np.load(os.path.join(npz_dst, f))
        ok = tuple(b.files) == NPZ_KEYS and all(a[k].dtype == b[k].dtype and np.array_equal(a[k], b[k], equal_nan=True) for k in NPZ_KEYS)
        n2 += 1
        bad2 += not ok
    print("npz: %d files compared with the 16-series source, %d differ, %d on disk" % (
        n2, bad2, len([f for f in os.listdir(npz_dst) if f.endswith(".npz")])))
    return 1 if (bad or bad2 or on_disk != n) else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) == 3 and a[0] == "epw":
        build_epw(a[1], a[2])
    elif len(a) == 3 and a[0] == "npz":
        build_npz(a[1], a[2])
    elif len(a) == 5 and a[0] == "check":
        sys.exit(check(*a[1:]))
    else:
        sys.exit(__doc__)
