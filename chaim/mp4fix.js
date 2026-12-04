// Browsers record MP4 in pieces (fragmented MP4: moof + mdat, again and again). Players read it whole, but some
// apps (WhatsApp among them) send or show only the first piece. This rewrites a recording (video, and audio when
// there is sound) as an ordinary MP4: one moov with the full sample tables, then all the data in one mdat. Returns null if the file is not one it
// knows, and the caller keeps the original. window.Mp4Fix.defrag(ArrayBuffer) -> Uint8Array | null
(function (root) {
  'use strict';
  function boxes(u8, start, end) {
    var out = [], dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), i = start;
    while (i + 8 <= end) {
      var size = dv.getUint32(i), type = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]), hdr = 8;
      if (size === 1) { size = dv.getUint32(i + 8) * 4294967296 + dv.getUint32(i + 12); hdr = 16; } else if (size === 0) size = end - i;
      if (size < hdr || i + size > end) break;
      out.push({ type: type, start: i, end: i + size, body: i + hdr });
      i += size;
    }
    return out;
  }
  var CONT = { moov: 1, trak: 1, mdia: 1, minf: 1, stbl: 1, moof: 1, traf: 1, mvex: 1, dinf: 1, edts: 1 };
  function find(u8, list, path) { var b = list.filter(function (x) { return x.type === path[0]; })[0]; if (!b) return null; if (path.length === 1) return b; return find(u8, boxes(u8, b.body, b.end), path.slice(1)); }
  function box(type, parts) {
    var len = 8; parts.forEach(function (p) { len += p.length; });
    var o = new Uint8Array(len), dv = new DataView(o.buffer); dv.setUint32(0, len); for (var k = 0; k < 4; k++) o[4 + k] = type.charCodeAt(k);
    var at = 8; parts.forEach(function (p) { o.set(p, at); at += p.length; }); return o;
  }
  function u32s(arr) { var o = new Uint8Array(arr.length * 4), dv = new DataView(o.buffer); arr.forEach(function (v, k) { dv.setUint32(k * 4, v >>> 0); }); return o; }
  function full(type, ver, flags, parts) { return box(type, [new Uint8Array([ver, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255])].concat(parts)); }

  function defrag(ab) {
    try {
      var u8 = new Uint8Array(ab), dv = new DataView(ab), top = boxes(u8, 0, u8.length);
      var ftyp = top.filter(function (b) { return b.type === 'ftyp'; })[0], moov = top.filter(function (b) { return b.type === 'moov'; })[0];
      if (!ftyp || !moov || !top.some(function (b) { return b.type === 'moof'; })) return null;
      var mv = boxes(u8, moov.body, moov.end), mvhd = find(u8, mv, ['mvhd']); if (!mvhd) return null;
      var mvTs = dv.getUint32(mvhd.body + (u8[mvhd.body] === 1 ? 20 : 12));
      var trexs = {}, mvex = find(u8, mv, ['mvex']);
      if (mvex) boxes(u8, mvex.body, mvex.end).forEach(function (x) { if (x.type === 'trex') trexs[dv.getUint32(x.body + 4)] = [dv.getUint32(x.body + 12), dv.getUint32(x.body + 16), dv.getUint32(x.body + 20)]; });
      // every track (video, and audio when there is sound), each with its own samples
      var T = mv.filter(function (b) { return b.type === 'trak'; }).map(function (trak) {
        var tk = boxes(u8, trak.body, trak.end), tkhd = find(u8, tk, ['tkhd']), mdhd = find(u8, tk, ['mdia', 'mdhd']), stsd = find(u8, tk, ['mdia', 'minf', 'stbl', 'stsd']);
        if (!tkhd || !mdhd || !stsd) return null;
        var id = dv.getUint32(tkhd.body + (u8[tkhd.body] === 1 ? 20 : 12));
        return { tk: tk, tkhd: tkhd, mdhd: mdhd, stsd: stsd, id: id, ts: dv.getUint32(mdhd.body + (u8[mdhd.body] === 1 ? 20 : 12)), d: trexs[id] || [0, 0, 0], sizes: [], durs: [], sync: [], ctts: [], hasCtts: false, chunks: [] };
      });
      if (!T.length || T.some(function (t) { return !t; })) return null;
      var byId = {}; T.forEach(function (t) { byId[t.id] = t; });
      top.forEach(function (b, bi) {
        if (b.type !== 'moof') return;
        boxes(u8, b.body, b.end).filter(function (x) { return x.type === 'traf'; }).forEach(function (traf) {
          var tb = boxes(u8, traf.body, traf.end), tfhd = tb.filter(function (x) { return x.type === 'tfhd'; })[0]; if (!tfhd) return;
          var t = byId[dv.getUint32(tfhd.body + 4)]; if (!t) return;
          var tf = dv.getUint32(tfhd.body) & 0xffffff, p = tfhd.body + 8, base = b.start, tDur = t.d[0], tSize = t.d[1], tFlags = t.d[2];
          if (tf & 1) { base = dv.getUint32(p) * 4294967296 + dv.getUint32(p + 4); p += 8; }
          if (tf & 2) p += 4;
          if (tf & 8) { tDur = dv.getUint32(p); p += 4; }
          if (tf & 0x10) { tSize = dv.getUint32(p); p += 4; }
          if (tf & 0x20) { tFlags = dv.getUint32(p); p += 4; }
          tb.filter(function (x) { return x.type === 'trun'; }).forEach(function (tr) {
            var v = u8[tr.body], fl = dv.getUint32(tr.body) & 0xffffff, n = dv.getUint32(tr.body + 4), q = tr.body + 8, off = base, first = null;
            if (fl & 1) { off = base + dv.getInt32(q); q += 4; } else { var md = top[bi + 1]; off = md && md.type === 'mdat' ? md.body : base; }
            if (fl & 4) { first = dv.getUint32(q); q += 4; }
            var at = off;
            for (var k = 0; k < n; k++) {
              var du = tDur, sz = tSize, sf = k === 0 && first != null ? first : tFlags, co = 0;
              if (fl & 0x100) { du = dv.getUint32(q); q += 4; }
              if (fl & 0x200) { sz = dv.getUint32(q); q += 4; }
              if (fl & 0x400) { sf = dv.getUint32(q); q += 4; }
              if (fl & 0x800) { co = v ? dv.getInt32(q) : dv.getUint32(q); q += 4; if (co) t.hasCtts = true; }
              t.durs.push(du); t.sizes.push(sz); t.ctts.push(co); if (!(sf & 0x10000)) t.sync.push(t.sizes.length);
              t.chunks.push([at, sz]); at += sz;
            }
          });
        });
      });
      T = T.filter(function (t) { return t.sizes.length; });
      if (!T.length) return null;
      var ftypB = u8.slice(ftyp.start, ftyp.end);
      function withDur(b, d, durAt0, durAt1) { var c = u8.slice(b.start, b.end), cd = new DataView(c.buffer), h = b.body - b.start, v1 = c[h] === 1; if (v1) { cd.setUint32(h + durAt1, Math.floor(d / 4294967296)); cd.setUint32(h + durAt1 + 4, d >>> 0); } else cd.setUint32(h + durAt0, d >>> 0); return c; }
      var movieDur = 0;
      T.forEach(function (t) {
        // a sample with no duration (the last of a piece, sometimes) would give two frames the same time
        var known = t.durs.filter(function (d) { return d > 0; }).sort(function (x, y) { return x - y; }), mid = known.length ? known[known.length >> 1] : 1;
        t.durs = t.durs.map(function (d) { return d > 0 ? d : mid; });
        t.total = 0; t.sizes.forEach(function (s) { t.total += s; });
        t.mediaDur = 0; t.durs.forEach(function (d) { t.mediaDur += d; });
        t.movieDur = Math.round(t.mediaDur * mvTs / t.ts); movieDur = Math.max(movieDur, t.movieDur);
        var stts = []; t.durs.forEach(function (d) { var l = stts[stts.length - 1]; if (l && l[1] === d) l[0]++; else stts.push([1, d]); });
        t.sttsB = full('stts', 0, 0, [u32s([stts.length]), u32s([].concat.apply([], stts))]);
        t.stszB = full('stsz', 0, 0, [u32s([0, t.sizes.length]), u32s(t.sizes)]);
        t.stscB = full('stsc', 0, 0, [u32s([1, 1, t.sizes.length, 1])]);
        t.stssB = t.sync.length && t.sync.length < t.sizes.length ? full('stss', 0, 0, [u32s([t.sync.length]), u32s(t.sync)]) : null;
        t.cttsB = null; if (t.hasCtts) { var cr = []; t.ctts.forEach(function (c) { var l = cr[cr.length - 1]; if (l && l[1] === c) l[0]++; else cr.push([1, c]); }); t.cttsB = full('ctts', 0, 0, [u32s([cr.length]), u32s([].concat.apply([], cr))]); }
        t.tkhdB = withDur(t.tkhd, t.movieDur, 20, 28); t.mdhdB = withDur(t.mdhd, t.mediaDur, 16, 24);
      });
      var mvhdB = withDur(mvhd, movieDur, 16, 24);
      // each track's data in one chunk, one after the other in a single mdat
      var build = function (offs) {
        var traks = T.map(function (t, i) {
          var mdia = find(u8, t.tk, ['mdia']), minf = find(u8, t.tk, ['mdia', 'minf']), mdiaKids = boxes(u8, mdia.body, mdia.end), minfKids = boxes(u8, minf.body, minf.end);
          var stbl = box('stbl', [u8.slice(t.stsd.start, t.stsd.end), t.sttsB].concat(t.cttsB ? [t.cttsB] : []).concat([t.stscB, t.stszB, full('stco', 0, 0, [u32s([1, offs[i]])])]).concat(t.stssB ? [t.stssB] : []));
          var minfB = box('minf', minfKids.filter(function (x) { return x.type !== 'stbl'; }).map(function (x) { return u8.slice(x.start, x.end); }).concat([stbl]));
          var mdiaB = box('mdia', mdiaKids.map(function (x) { return x.type === 'mdhd' ? t.mdhdB : x.type === 'minf' ? minfB : u8.slice(x.start, x.end); }));
          return box('trak', t.tk.filter(function (x) { return x.type !== 'edts'; }).map(function (x) { return x.type === 'tkhd' ? t.tkhdB : x.type === 'mdia' ? mdiaB : u8.slice(x.start, x.end); }));
        });
        return box('moov', mv.filter(function (x) { return x.type !== 'mvex' && x.type !== 'trak'; }).map(function (x) { return x.type === 'mvhd' ? mvhdB : u8.slice(x.start, x.end); }).concat(traks));
      };
      var moovB = build(T.map(function () { return 0; })), dataAt = ftypB.length + moovB.length + 8, offs = [], a = dataAt;
      T.forEach(function (t) { offs.push(a); a += t.total; });
      moovB = build(offs);
      var total = a - dataAt, out = new Uint8Array(ftypB.length + moovB.length + 8 + total), odv = new DataView(out.buffer);
      out.set(ftypB, 0); out.set(moovB, ftypB.length);
      var m = ftypB.length + moovB.length; odv.setUint32(m, 8 + total); out.set([109, 100, 97, 116], m + 4);
      var w = m + 8; T.forEach(function (t) { t.chunks.forEach(function (c) { out.set(u8.subarray(c[0], c[0] + c[1]), w); w += c[1]; }); });
      return out;
    } catch (e) { return null; }
  }
  root.Mp4Fix = { defrag: defrag };
})(typeof window !== 'undefined' ? window : globalThis);
