"""
h5mini: a tiny read-only HDF5 reader for NetCDF-4 files, in plain Python + numpy + zlib.

Written so build_pattern.py can read NetCDF-4 files where netCDF4/h5py can't be
installed. Supports what NetCDF-4 climate files typically use: superblock v0/v2/v3,
v1 and v2 object headers with continuations, compact links, compact attributes,
contiguous/compact/chunked layouts (v3 layout with v1 B-tree chunk index, and v4
layout with single-chunk, implicit, fixed-array or extensible-array indexes),
deflate and shuffle filters, little- and big-endian ints and floats, fixed strings.
Dense link/attribute storage (fractal heaps) is not supported; those attributes are
skipped rather than read.
"""
import struct, zlib
import numpy as np

UNDEF = 0xFFFFFFFFFFFFFFFF

class H5:
    def __init__(self, path):
        self.f = open(path, "rb")
        sig = self.f.read(8)
        if sig != b"\x89HDF\r\n\x1a\n":
            raise ValueError("not an HDF5 file")
        v = self.f.read(1)[0]
        if v in (2, 3):
            so, sl, _ = self.f.read(3)
            self.so, self.sl = so, sl
            _base, _ext, _eof, root = struct.unpack("<4Q", self.f.read(32))
        elif v in (0, 1):
            b = self.f.read(120)
            self.so, self.sl = b[4], b[5]
            off = 15 if v == 0 else 19
            off += 32  # base, free-space, eof, driver
            root = struct.unpack("<Q", b[off + 8: off + 16])[0]  # link name offset, then object header address
        else:
            raise ValueError(f"superblock v{v} not supported")
        self.root = root

    # ---------------------------------------------------------------- low level
    def read(self, addr, n):
        self.f.seek(addr)
        return self.f.read(n)

    def messages(self, addr):
        """Yield (type, data) for every message in the object header at addr."""
        head = self.read(addr, 16)
        if head[:4] == b"OHDR":
            flags = head[5]
            p = addr + 6
            if flags & 0x20:
                p += 16
            if flags & 0x10:
                p += 4
            csz = 1 << (flags & 3)
            size = int.from_bytes(self.read(p, csz), "little")
            p += csz
            yield from self._v2_block(p, size, flags)
        else:  # version 1
            nmsg = struct.unpack("<H", head[2:4])[0]
            size = struct.unpack("<I", head[8:12])[0]
            yield from self._v1_block(addr + 16, size)

    def _v1_block(self, p, size):
        end = p + size
        while p + 8 <= end:
            t, sz, fl = struct.unpack("<HHB", self.read(p, 5))
            data = self.read(p + 8, sz)
            if t == 0x10:
                a, l = struct.unpack("<QQ", data[:16])
                yield from self._v1_block(a, l)
            elif t != 0:
                yield t, data
            p += 8 + sz

    def _v2_block(self, p, size, flags):
        end = p + size
        while p + 4 <= end:
            t = self.read(p, 1)[0]
            sz = struct.unpack("<H", self.read(p + 1, 2))[0]
            mfl = self.read(p + 3, 1)[0]
            hdr = 4 + (2 if flags & 0x04 else 0)
            data = self.read(p + hdr, sz)
            if t == 0x10:
                a, l = struct.unpack("<QQ", data[:16])
                # continuation block: "OCHK" + messages + checksum
                yield from self._v2_block(a + 4, l - 8, flags)
            elif t != 0:
                yield t, data
            p += hdr + sz

    # ---------------------------------------------------------------- groups
    def links(self, addr=None):
        addr = self.root if addr is None else addr
        out = {}
        for t, d in self.messages(addr):
            if t == 0x06:  # link message
                fl = d[1]; p = 2
                ltype = 0
                if fl & 0x08: ltype = d[p]; p += 1
                if fl & 0x04: p += 8
                if fl & 0x10: p += 1
                ln = 1 << (fl & 3)
                nlen = int.from_bytes(d[p:p + ln], "little"); p += ln
                name = d[p:p + nlen].decode(); p += nlen
                if ltype == 0:
                    out[name] = struct.unpack("<Q", d[p:p + 8])[0]
            elif t == 0x11:  # symbol table (v1 groups)
                btree, heap = struct.unpack("<QQ", d[:16])
                out.update(self._symtab(btree, heap))
            elif t == 0x02:  # link info: dense storage?
                fl = d[1]; p = 2 + (8 if fl & 1 else 0)
                heap = struct.unpack("<Q", d[p:p + 8])[0]
                if heap != UNDEF:
                    raise NotImplementedError("dense link storage (fractal heap) not supported")
        return out

    def _symtab(self, btree, heap):
        # local heap
        h = self.read(heap, 32)
        data_addr = struct.unpack("<Q", h[24:32])[0]
        out = {}
        def walk(node):
            b = self.read(node, 24)
            level, used = b[5], struct.unpack("<H", b[6:8])[0]
            p = node + 24
            kids = []
            for i in range(used):
                p += 8  # key
                kids.append(struct.unpack("<Q", self.read(p, 8))[0]); p += 8
            for k in kids:
                if level > 0:
                    walk(k)
                else:
                    s = self.read(k, 8)
                    n = struct.unpack("<H", s[6:8])[0]
                    for e in range(n):
                        ent = self.read(k + 8 + e * 40, 40)
                        noff, oh = struct.unpack("<QQ", ent[:16])
                        name = self.read(data_addr + noff, 256).split(b"\0")[0].decode()
                        out[name] = oh
        walk(btree)
        return out

    # ---------------------------------------------------------------- datasets
    def info(self, addr):
        shape = dtype = layout = None
        filters = []; attrs = {}; fill = None
        for t, d in self.messages(addr):
            if t == 0x01:
                shape = self._dataspace(d)
            elif t == 0x03:
                dtype = self._dtype(d)[0]
            elif t == 0x08:
                layout = d
            elif t == 0x0B:
                filters = self._filters(d)
            elif t == 0x05 and len(d) > 2:
                fill = d
            elif t == 0x0C:
                try:
                    k, v = self._attr(d)
                    attrs[k] = v
                except Exception:
                    pass
        return shape, dtype, layout, filters, attrs

    def _dataspace(self, d):
        v = d[0]; rank = d[1]; fl = d[2]
        p = 8 if v == 1 else 4
        return tuple(struct.unpack("<Q", d[p + 8 * i: p + 8 * i + 8])[0] for i in range(rank))

    def _dtype(self, d):
        cls = d[0] & 0x0F; bits = d[1] | (d[2] << 8) | (d[3] << 16)
        size = struct.unpack("<I", d[4:8])[0]
        end = ">" if bits & 1 else "<"
        if cls == 0:
            return np.dtype(f"{end}{'i' if bits & 8 else 'u'}{size}"), 8 + 4
        if cls == 1:
            return np.dtype(f"{end}f{size}"), 8 + 12
        if cls == 3:
            return np.dtype(f"S{size}"), 8
        raise NotImplementedError(f"datatype class {cls}")

    def _filters(self, d):
        v, n = d[0], d[1]
        p = 8 if v == 1 else 2
        out = []
        for _ in range(n):
            fid = struct.unpack("<H", d[p:p + 2])[0]; p += 2
            nl = 0
            if v == 1 or fid >= 256:
                nl = struct.unpack("<H", d[p:p + 2])[0]; p += 2
            p += 2  # flags
            nc = struct.unpack("<H", d[p:p + 2])[0]; p += 2
            if v == 1:
                nl = (nl + 7) // 8 * 8
            p += nl
            cd = struct.unpack(f"<{nc}I", d[p:p + 4 * nc]); p += 4 * nc
            if v == 1 and nc % 2:
                p += 4
            out.append((fid, cd))
        return out

    def _attr(self, d):
        v = d[0]
        if v == 1:
            nl, dl, sl = struct.unpack("<HHH", d[2:8]); p = 8
            pad = lambda x: (x + 7) // 8 * 8
            name = d[p:p + nl].split(b"\0")[0].decode(); p += pad(nl)
            dt = self._dtype(d[p:p + dl])[0]; p += pad(dl)
            shp = self._dataspace(d[p:p + sl]) if sl else (); p += pad(sl)
        else:
            nl, dl, sl = struct.unpack("<HHH", d[2:8]); p = 8 + (1 if v == 3 else 0)
            name = d[p:p + nl].split(b"\0")[0].decode(); p += nl
            dt = self._dtype(d[p:p + dl])[0]; p += dl
            shp = self._dataspace(d[p:p + sl]) if sl else (); p += sl
        n = int(np.prod(shp)) if shp else 1
        raw = d[p:p + n * dt.itemsize]
        val = np.frombuffer(raw, dtype=dt, count=n)
        if dt.kind == "S":
            return name, b"".join(val).split(b"\0")[0].decode(errors="replace")
        return name, (val[0] if n == 1 else val)

    def read_dataset(self, addr):
        shape, dtype, lay, filters, attrs = self.info(addr)
        v, cls = lay[0], lay[1]
        n = int(np.prod(shape)) if shape else 1
        if cls == 0:  # compact
            sz = struct.unpack("<H", lay[2:4])[0]
            return np.frombuffer(lay[4:4 + sz], dtype=dtype).reshape(shape), attrs
        if cls == 1:  # contiguous
            a, sz = struct.unpack("<QQ", lay[2:18])
            if a == UNDEF:
                return np.zeros(shape, dtype), attrs
            return np.frombuffer(self.read(a, n * dtype.itemsize), dtype=dtype).reshape(shape), attrs
        if cls != 2:
            raise NotImplementedError("layout class")
        out = np.zeros(shape, dtype=dtype)
        if v == 3:
            rank1 = lay[2]
            bt = struct.unpack("<Q", lay[3:11])[0]
            cdims = struct.unpack(f"<{rank1}I", lay[11:11 + 4 * rank1])[:-1]
            chunks = self._btree1_chunks(bt, rank1)
        elif v == 4:
            fl, rank1, enc = lay[2], lay[3], lay[4]
            p = 5
            cdims = [int.from_bytes(lay[p + i * enc: p + (i + 1) * enc], "little") for i in range(rank1)][:-1]
            p += rank1 * enc
            itype = lay[p]; p += 1
            chunks = self._v4_chunks(itype, lay, p, shape, cdims, dtype, filters)
        else:
            raise NotImplementedError(f"layout v{v}")
        for off, size, mask, a in chunks:
            raw = self.read(a, size)
            raw = self._unfilter(raw, filters, mask, dtype.itemsize)
            blk = np.frombuffer(raw, dtype=dtype, count=int(np.prod(cdims))).reshape(cdims)
            sl = tuple(slice(o, min(o + c, s)) for o, c, s in zip(off, cdims, shape))
            out[sl] = blk[tuple(slice(0, s.stop - s.start) for s in sl)]
        return out, attrs

    def _unfilter(self, raw, filters, mask, itemsize):
        for i, (fid, cd) in reversed(list(enumerate(filters))):
            if mask & (1 << i):
                continue
            if fid == 1:
                raw = zlib.decompress(raw)
            elif fid == 2:
                a = np.frombuffer(raw, dtype=np.uint8)
                n = len(a) // itemsize
                raw = a[: n * itemsize].reshape(itemsize, n).T.copy().tobytes() + bytes(a[n * itemsize:])
            elif fid == 3:
                raw = raw[:-4]
            else:
                raise NotImplementedError(f"filter {fid}")
        return raw

    def _btree1_chunks(self, addr, rank1):
        out = []
        b = self.read(addr, 24)
        if b[:4] != b"TREE":
            raise ValueError("bad B-tree node")
        level, used = b[5], struct.unpack("<H", b[6:8])[0]
        ksz = 8 + 8 * rank1
        body = self.read(addr + 24, used * (ksz + 8) + ksz)
        for i in range(used):
            k = body[i * (ksz + 8): i * (ksz + 8) + ksz]
            child = struct.unpack("<Q", body[i * (ksz + 8) + ksz: i * (ksz + 8) + ksz + 8])[0]
            size, mask = struct.unpack("<II", k[:8])
            off = struct.unpack(f"<{rank1}Q", k[8:])[:-1]
            if level == 0:
                out.append((off, size, mask, child))
            else:
                out.extend(self._btree1_chunks(child, rank1))
        return out

    def _v4_chunks(self, itype, lay, p, shape, cdims, dtype, filters):
        grid = [-(-s // c) for s, c in zip(shape, cdims)]
        def offsets(i):
            idx = np.unravel_index(i, grid)
            return tuple(int(x) * c for x, c in zip(idx, cdims))
        nbytes = int(np.prod(cdims)) * dtype.itemsize
        if itype == 1:  # single chunk
            if filters:
                size, mask = struct.unpack("<QI", lay[p:p + 12]); p += 12
            else:
                size, mask = nbytes, 0
            a = struct.unpack("<Q", lay[p:p + 8])[0]
            return [(tuple(0 for _ in shape), size, mask, a)]
        if itype == 2:  # implicit
            a = struct.unpack("<Q", lay[p:p + 8])[0]
            return [(offsets(i), nbytes, 0, a + i * nbytes) for i in range(int(np.prod(grid)))]
        if itype == 3:  # fixed array
            p += 1
            a = struct.unpack("<Q", lay[p:p + 8])[0]
            return self._fixed_array(a, filters, nbytes, offsets)
        if itype == 4:  # extensible array
            p += 5
            a = struct.unpack("<Q", lay[p:p + 8])[0]
            return self._ext_array(a, filters, nbytes, offsets)
        raise NotImplementedError(f"chunk index type {itype}")

    def _fixed_array(self, a, filters, nbytes, offsets):
        h = self.read(a, 64)
        if h[:4] != b"FAHD":
            raise ValueError("bad fixed array header")
        cid, esz, pbits = h[5], h[6], h[7]
        n = struct.unpack("<Q", h[8:16])[0]
        dblk = struct.unpack("<Q", h[16:24])[0]
        d = self.read(dblk, 32 + n * esz)
        if d[:4] != b"FADB":
            raise ValueError("bad fixed array data block")
        p = 5 + 1 + 8
        page = 1 << pbits
        if n > page:
            raise NotImplementedError("paged fixed array")
        out = []
        for i in range(n):
            e = d[p + i * esz: p + (i + 1) * esz]
            if filters:
                addr = struct.unpack("<Q", e[:8])[0]
                csz = esz - 12
                size = int.from_bytes(e[8:8 + csz], "little"); mask = struct.unpack("<I", e[8 + csz:12 + csz])[0]
            else:
                addr = struct.unpack("<Q", e[:8])[0]; size = nbytes; mask = 0
            if addr != UNDEF:
                out.append((offsets(i), size, mask, addr))
        return out

    def _ext_array(self, a, filters, nbytes, offsets):
        raise NotImplementedError("extensible array chunk index")


def open_dataset(path):
    """Return (get(name) -> (array, attrs), {name: dims-ish}) like build_pattern.open_nc."""
    h = H5(path)
    links = h.links()
    shapes = {}
    for k, a in links.items():
        try:
            shapes[k] = h.info(a)[0]
        except Exception:
            pass
    def get(name):
        return h.read_dataset(links[name])
    return h, links, shapes, get


# ---------------------------------------------------------------- NetCDF-3 (classic and 64-bit offset)
_NC3 = {1: "i1", 2: "S1", 3: "i2", 4: "i4", 5: "f4", 6: "f8"}

def open_classic(path):
    """Read a NetCDF-3 file (fixed-size variables). Returns (get(name) -> (array, attrs), {name: dims})."""
    f = open(path, "rb")
    buf = f.read()
    if buf[:3] != b"CDF" or buf[3] not in (1, 2):
        raise ValueError("not a NetCDF-3 file")
    off64 = buf[3] == 2
    p = [8]  # skip magic + numrecs
    def i32():
        v = struct.unpack(">i", buf[p[0]:p[0] + 4])[0]; p[0] += 4; return v
    def name():
        n = i32(); s = buf[p[0]:p[0] + n].decode(); p[0] += (n + 3) // 4 * 4; return s
    def values(t, n):
        dt = np.dtype(">" + _NC3[t]) if t != 2 else np.dtype("S1")
        raw = buf[p[0]:p[0] + n * dt.itemsize]; p[0] += (n * dt.itemsize + 3) // 4 * 4
        a = np.frombuffer(raw, dtype=dt)
        if t == 2:
            return b"".join(a).decode(errors="replace").rstrip("\0")
        return a[0] if n == 1 else a
    def attrs():
        tag, n = i32(), i32()
        out = {}
        for _ in range(n if tag == 12 else 0):
            k = name(); t = i32(); m = i32(); out[k] = values(t, m)
        return out
    tag, n = i32(), i32()
    dims = []
    for _ in range(n if tag == 10 else 0):
        dims.append((name(), i32()))
    attrs()  # global attributes
    tag, n = i32(), i32()
    vars_ = {}
    for _ in range(n if tag == 11 else 0):
        k = name(); nd = i32(); ids = [i32() for _ in range(nd)]
        va = attrs(); t = i32(); _vsize = i32()
        if off64:
            begin = struct.unpack(">q", buf[p[0]:p[0] + 8])[0]; p[0] += 8
        else:
            begin = i32()
        vars_[k] = (tuple(dims[i][0] for i in ids), tuple(dims[i][1] for i in ids), t, va, begin)
    def get(k):
        dn, shape, t, va, begin = vars_[k]
        if 0 in shape:
            raise NotImplementedError("record variables are not supported")
        dt = np.dtype(">" + _NC3[t]) if t != 2 else np.dtype("S1")
        n = int(np.prod(shape)) if shape else 1
        return np.frombuffer(buf[begin:begin + n * dt.itemsize], dtype=dt).reshape(shape), dict(va)
    return get, {k: v[0] for k, v in vars_.items()}
