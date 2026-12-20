"""Turns a fragmented MP4 (as Chromium's MediaRecorder writes it: moov + moof/mdat pairs, no total length) into a
normal MP4 with a full sample table, so players show the length and can seek. Single video track. The video data is
copied unchanged; only the index boxes are rebuilt.
    python defrag-mp4.py <in.mp4> <out.mp4>
"""
import struct, sys


def boxes(buf, start=0, end=None):
    """Yield (type, payload_start, box_start, box_end) for the boxes in buf[start:end]."""
    i, end = start, len(buf) if end is None else end
    while i + 8 <= end:
        size, typ = struct.unpack(">I4s", buf[i:i + 8])
        hdr = 8
        if size == 1:
            size, hdr = struct.unpack(">Q", buf[i + 8:i + 16])[0], 16
        elif size == 0:
            size = end - i
        yield typ.decode("latin1"), i + hdr, i, i + size
        i += size


def find(buf, start, end, typ):
    for t, p, s, e in boxes(buf, start, end):
        if t == typ:
            return p, s, e
    return None


def box(typ, payload):
    return struct.pack(">I4s", 8 + len(payload), typ.encode("latin1")) + payload


def full(typ, version, flags, payload):
    return box(typ, struct.pack(">I", (version << 24) | flags) + payload)


def main(src, dst):
    f = open(src, "rb").read()
    top = list(boxes(f))
    ftyp = next(f[s:e] for t, p, s, e in top if t == "ftyp")
    _, moov_p, moov_s, moov_e = next(x for x in top if x[0] == "moov")

    # Defaults from trex (mvex).
    trex = {"dur": 0, "size": 0, "flags": 0}
    mvex = find(f, moov_p, moov_e, "mvex")
    if mvex:
        tx = find(f, mvex[0], mvex[2], "trex")
        if tx:
            _, _, _, d, sz, fl = struct.unpack(">IIIIII", f[tx[0]:tx[0] + 24])
            trex = {"dur": d, "size": sz, "flags": fl}

    # Walk the fragments and collect the samples.
    samples = []  # (offset, size, duration, sync, cto)
    for t, p, s, e in top:
        if t != "moof":
            continue
        moof_start = s
        for tt, tp, ts, te in boxes(f, p, e):
            if tt != "traf":
                continue
            d_dur, d_size, d_flags = trex["dur"], trex["size"], trex["flags"]
            base = moof_start
            tf = find(f, tp, te, "tfhd")
            vf = struct.unpack(">I", f[tf[0]:tf[0] + 4])[0]
            flags, q = vf & 0xFFFFFF, tf[0] + 8  # skip version/flags + track_ID
            if flags & 0x1:
                base = struct.unpack(">Q", f[q:q + 8])[0]; q += 8
            if flags & 0x2:
                q += 4
            if flags & 0x8:
                d_dur = struct.unpack(">I", f[q:q + 4])[0]; q += 4
            if flags & 0x10:
                d_size = struct.unpack(">I", f[q:q + 4])[0]; q += 4
            if flags & 0x20:
                d_flags = struct.unpack(">I", f[q:q + 4])[0]; q += 4
            for rt, rp, rs, re_ in boxes(f, tp, te):
                if rt != "trun":
                    continue
                vf = struct.unpack(">I", f[rp:rp + 4])[0]
                ver, fl = vf >> 24, vf & 0xFFFFFF
                count = struct.unpack(">I", f[rp + 4:rp + 8])[0]
                q = rp + 8
                off = 0
                if fl & 0x1:
                    off = struct.unpack(">i", f[q:q + 4])[0]; q += 4
                first_flags = None
                if fl & 0x4:
                    first_flags = struct.unpack(">I", f[q:q + 4])[0]; q += 4
                pos = base + off
                for k in range(count):
                    dur, size, sflags, cto = d_dur, d_size, d_flags, 0
                    if fl & 0x100:
                        dur = struct.unpack(">I", f[q:q + 4])[0]; q += 4
                    if fl & 0x200:
                        size = struct.unpack(">I", f[q:q + 4])[0]; q += 4
                    if fl & 0x400:
                        sflags = struct.unpack(">I", f[q:q + 4])[0]; q += 4
                    elif k == 0 and first_flags is not None:
                        sflags = first_flags
                    if fl & 0x800:
                        cto = struct.unpack(">i" if ver else ">I", f[q:q + 4])[0]; q += 4
                    samples.append((pos, size, dur, not (sflags & 0x10000), cto))
                    pos += size
    if not samples:
        sys.exit("No samples found: is this a fragmented MP4?")
    media_dur = sum(x[2] for x in samples)

    # Rebuild moov: patch durations, new sample tables, drop mvex.
    def ts_dur(p):  # (version, timescale offset, duration offset) for mvhd / mdhd payloads
        v = f[p]
        return (v, p + 20, p + 24) if v == 1 else (v, p + 12, p + 16)

    mvhd = find(f, moov_p, moov_e, "mvhd")
    v, tso, duo = ts_dur(mvhd[0])
    movie_ts = struct.unpack(">I", f[tso:tso + 4])[0]
    trak = find(f, moov_p, moov_e, "trak")
    mdia = find(f, trak[0], trak[2], "mdia")
    mdhd = find(f, mdia[0], mdia[2], "mdhd")
    mv, mtso, mduo = ts_dur(mdhd[0])
    media_ts = struct.unpack(">I", f[mtso:mtso + 4])[0]
    movie_dur = media_dur * movie_ts // media_ts

    def patched(b_s, b_e, dur_off, version, value):
        b = bytearray(f[b_s:b_e])
        o = dur_off - b_s
        if version == 1:
            b[o:o + 8] = struct.pack(">Q", value)
        else:
            b[o:o + 4] = struct.pack(">I", value)
        return bytes(b)

    def stbl(chunk_base):
        stsd = find(f, *find_stbl())
        out = f[stsd[1]:stsd[2]]
        # stts (run-length durations)
        runs = []
        for x in samples:
            if runs and runs[-1][1] == x[2]:
                runs[-1][0] += 1
            else:
                runs.append([1, x[2]])
        out += full("stts", 0, 0, struct.pack(">I", len(runs)) + b"".join(struct.pack(">II", c, d) for c, d in runs))
        if any(x[4] for x in samples):
            neg = any(x[4] < 0 for x in samples)
            out += full("ctts", 1 if neg else 0, 0, struct.pack(">I", len(samples)) +
                        b"".join(struct.pack(">Ii" if neg else ">II", 1, x[4]) for x in samples))
        syncs = [i + 1 for i, x in enumerate(samples) if x[3]]
        if len(syncs) < len(samples):
            out += full("stss", 0, 0, struct.pack(">I", len(syncs)) + b"".join(struct.pack(">I", i) for i in syncs))
        out += full("stsc", 0, 0, struct.pack(">IIII", 1, 1, 1, 1))
        out += full("stsz", 0, 0, struct.pack(">II", 0, len(samples)) + b"".join(struct.pack(">I", x[1]) for x in samples))
        offs, o = [], chunk_base
        for x in samples:
            offs.append(o); o += x[1]
        if o < 2 ** 32:
            out += full("stco", 0, 0, struct.pack(">I", len(offs)) + b"".join(struct.pack(">I", x) for x in offs))
        else:
            out += full("co64", 0, 0, struct.pack(">I", len(offs)) + b"".join(struct.pack(">Q", x) for x in offs))
        return box("stbl", out)

    def find_stbl():
        minf = find(f, mdia[0], mdia[2], "minf")
        st = find(f, minf[0], minf[2], "stbl")
        return st[0], st[2], "stsd"

    def rebuild(chunk_base):
        tr = b""
        for t, p, s, e in boxes(f, trak[0], trak[2]):
            if t == "tkhd":
                v_ = f[p]
                tr += patched(s, e, p + (28 if v_ == 1 else 20), v_, movie_dur)
            elif t == "mdia":
                md = b""
                for t2, p2, s2, e2 in boxes(f, p, e):
                    if t2 == "mdhd":
                        md += patched(s2, e2, mduo, mv, media_dur)
                    elif t2 == "minf":
                        mi = b""
                        for t3, p3, s3, e3 in boxes(f, p2, e2):
                            mi += stbl(chunk_base) if t3 == "stbl" else f[s3:e3]
                        md += box("minf", mi)
                    else:
                        md += f[s2:e2]
                tr += box("mdia", md)
            else:
                tr += f[s:e]
        mo = b""
        for t, p, s, e in boxes(f, moov_p, moov_e):
            if t == "mvhd":
                mo += patched(s, e, duo, v, movie_dur)
            elif t == "trak":
                mo += box("trak", tr)
            elif t != "mvex":
                mo += f[s:e]
        return box("moov", mo)

    data_size = sum(x[1] for x in samples)
    big = data_size + 16 > 2 ** 32 - 1
    mdat_hdr = 16 if big else 8
    moov = rebuild(0)
    moov = rebuild(len(ftyp) + len(moov) + mdat_hdr)  # same size the second time: offsets are fixed-width
    with open(dst, "wb") as o:
        o.write(ftyp)
        o.write(moov)
        o.write(struct.pack(">I4sQ", 1, b"mdat", data_size + 16) if big else struct.pack(">I4s", data_size + 8, b"mdat"))
        for x in samples:
            o.write(f[x[0]:x[0] + x[1]])
    print("%d frames, %.1f s" % (len(samples), media_dur / media_ts))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
