/* Online (GitHub Pages) build of Future weather.sg, City Syntax Lab (2026-12-15). Loaded before js/app.js; the local
   sites (web_mss / dist / Workshop) never load it.
   - EPW files: one zip per file next to the site (epw/<id>/<id>_<scenario>_TCanyon.epw.zip). Each zip holds the
     deflate stream of the published file as it is (tools/build_site_data.py), so it unpacks to exactly that file.
     Charts unpack it with JSZip and parse it with js/epw.js; a single download saves the unpacked .epw; several
     files go into one zip that reuses the deflate streams (nothing is recompressed, so a zip of 100 subzones x 7
     scenarios needs about 95 MB of memory);
   - "Download all EPW": the archive of the figshare record (ONLINE.all_url), one file;
   - no short-term forecast tab (WeatherNext V3 data are not redistributed online; data/wn3 is not deployed). */
(()=>{
  const ONLINE = {
    doi: "https://doi.org/10.6084/m9.figshare.35005411",
    all_url: "https://ndownloader.figshare.com/files/72425107",   // SG_MSS_downscaled_EPW.zip, version 5 of the record
    n_subzones: 332,
    part: 100,                                                    // subzones per zip of a multi-subzone download
    parallel: 6,                                                  // files read at a time
  };
  window.FW_ONLINE = ONLINE;
  try{ localStorage.setItem("mss.appMode", "lt"); }catch(e){}     // app.js restores the last tab: always long-term here

  const st = document.createElement("style"); st.textContent = "#app-mode{display:none!important}"; document.head.appendChild(st);

  Object.assign(I18N.zh, {
    dl_all_confirm: "将从 figshare 下载完整数据集的压缩包(332 subzone × 7 场景,共 2324 个 EPW,压缩包 315MB,解压后约 4.3GB)。确定继续吗?",
    on_fail: n=>`有 ${n} 个文件未能读取,请重试;完整数据集见 figshare(${ONLINE.doi})。`,
  });
  Object.assign(I18N.en, {
    dl_all_confirm: "This downloads the archive of the complete dataset from figshare (332 subzones × 7 scenarios, 2324 EPW files; 315MB, about 4.3GB unpacked). Continue?",
    on_fail: n=>`${n} file(s) could not be read, please try again; the complete dataset is at figshare (${ONLINE.doi}).`,
  });

  const isZip = url=>/\.epw\.zip(\?|$)/.test(url);
  const fname = (id, sc)=>`${id}_${sc}_TCanyon.epw`;
  async function fetchBuf(url){
    const r = await fetch(url); if(!r.ok) throw new Error("EPW not found: "+url);
    return r.arrayBuffer();
  }
  async function unpack(buf){                                     // the one file inside a per-file zip
    const zip = await JSZip.loadAsync(buf), f = Object.values(zip.files).find(x=>!x.dir);
    if(!f) throw new Error("empty zip");
    return f;
  }
  function save(blob, name){
    const a = document.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(u); a.remove(); }, 60000);
  }

  /* hourly curves: unpack, then the parser of js/epw.js (it fetches a URL, so it is given the text as a blob URL) */
  const load0 = EPW.load, cache = new Map();
  EPW.load = url=>{
    if(!isZip(url)) return load0(url);
    if(!cache.has(url)){
      const p = (async ()=>{
        const text = await (await unpack(await fetchBuf(url))).async("string");
        const u = URL.createObjectURL(new Blob([text], {type: "text/plain"}));
        try{ return await load0(u); } finally{ URL.revokeObjectURL(u); }
      })();
      p.catch(()=>cache.delete(url));                             // a failed read may be tried again
      cache.set(url, p);
    }
    return cache.get(url);
  };

  /* --- downloads --- */
  let onStatus = ()=>{};                                          // the status line app.js hands to Downloader.init
  const init0 = Downloader.init;
  Downloader.init = (tmpl, cb)=>{ if(cb) onStatus = cb; init0(tmpl, cb); };
  const note = (s, ms)=>{ onStatus(s); if(ms) setTimeout(()=>onStatus(""), ms); };

  /* local file header of a per-file zip -> the stored stream and what a zip needs to know about it */
  function rawEntry(buf, path){
    const dv = new DataView(buf);
    if(buf.byteLength < 30 || dv.getUint32(0, true) !== 0x04034b50) throw new Error("not a zip: "+path);
    const flags = dv.getUint16(6, true), csize = dv.getUint32(18, true), off = 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
    if((flags & 0x9) || !csize || off + csize > buf.byteLength) throw new Error("unsupported zip: "+path);
    return {path, flags, method: dv.getUint16(8, true), time: dv.getUint16(10, true), date: dv.getUint16(12, true),
            crc: dv.getUint32(14, true), csize, usize: dv.getUint32(22, true), data: new Uint8Array(buf, off, csize)};
  }
  /* plain zip (no zip64: a part stays far below 4 GB and 65535 files) from stored streams */
  function zipBlob(entries){
    const enc = new TextEncoder(), body = [], central = [];
    let off = 0, cdSize = 0;
    for(const e of entries){
      const name = enc.encode(e.path), fl = (e.flags & 0x6) | 0x800;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, fl, true); lh.setUint16(8, e.method, true);
      lh.setUint16(10, e.time, true); lh.setUint16(12, e.date, true); lh.setUint32(14, e.crc, true);
      lh.setUint32(18, e.csize, true); lh.setUint32(22, e.usize, true); lh.setUint16(26, name.length, true);
      body.push(lh.buffer, name, e.data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, fl, true);
      ch.setUint16(10, e.method, true); ch.setUint16(12, e.time, true); ch.setUint16(14, e.date, true); ch.setUint32(16, e.crc, true);
      ch.setUint32(20, e.csize, true); ch.setUint32(24, e.usize, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(ch.buffer, name);
      off += 30 + name.length + e.csize; cdSize += 46 + name.length;
    }
    const eo = new DataView(new ArrayBuffer(22));
    eo.setUint32(0, 0x06054b50, true); eo.setUint16(8, entries.length, true); eo.setUint16(10, entries.length, true);
    eo.setUint32(12, cdSize, true); eo.setUint32(16, off, true);
    return new Blob([...body, ...central, eo.buffer], {type: "application/zip"});
  }
  async function pool(items, n, fn){
    let i = 0; const out = new Array(items.length);
    await Promise.all(Array.from({length: Math.min(n, items.length)}, async ()=>{
      while(i < items.length){ const k = i++; out[k] = await fn(items[k]); }
    }));
    return out;
  }
  /* [id, scenario] pairs -> one zip (a folder per subzone when it holds more than one subzone); returns the misses */
  async function zipPairs(pairs, zipName, pre=""){
    const folders = pairs.length > 7;
    let done = 0, failed = 0;
    const entries = await pool(pairs, ONLINE.parallel, async ([id, sc])=>{
      let e = null;
      try{ e = rawEntry(await fetchBuf(Downloader.url(id, sc)), (folders ? id+"/" : "") + fname(id, sc)); }
      catch(err){ failed++; console.warn(err); }
      onStatus(`${pre}${t("dl_zip_building")} ${++done}/${pairs.length}`);
      return e;
    });
    const ok = entries.filter(Boolean);
    if(ok.length) save(zipBlob(ok), zipName);
    return failed;
  }
  const finish = failed=> failed ? note(t("on_fail")(failed), 15000) : note(t("dl_done"), 2500);
  const all = ()=>{ if(confirm(t("dl_all_confirm"))) window.open(ONLINE.all_url, "_blank", "noopener"); };

  Downloader.one = async (id, sc)=>{
    try{
      const f = await unpack(await fetchBuf(Downloader.url(id, sc)));
      save(new Blob([await f.async("uint8array")], {type: "application/octet-stream"}), fname(id, sc));
    }catch(e){ console.warn(e); finish(1); }
  };
  Downloader.subzoneAll = async (id, keys)=>{
    if(keys.length === 1) return Downloader.one(id, keys[0]);
    finish(await zipPairs(keys.map(sc=>[id, sc]), `${id}_EPW.zip`));
  };
  Downloader.selected = async (ids, keys)=>{
    if(!ids.length) return;
    if(ids.length === 1) return Downloader.subzoneAll(ids[0], keys);
    if(ids.length >= ONLINE.n_subzones && keys.length === 7) return all();          // everything: the published archive
    const tag = keys.length === 7 ? "all" : keys[0], name = `MSS_downscaled_${ids.length}subzones_${tag}.zip`;
    const parts = []; for(let i = 0; i < ids.length; i += ONLINE.part) parts.push(ids.slice(i, i + ONLINE.part));
    let failed = 0;
    for(let k = 0; k < parts.length; k++){
      const pairs = []; parts[k].forEach(id=>keys.forEach(sc=>pairs.push([id, sc])));
      failed += await zipPairs(pairs, parts.length > 1 ? name.replace(".zip", `_part${k+1}of${parts.length}.zip`) : name,
                               parts.length > 1 ? `${k+1}/${parts.length} · ` : "");
    }
    finish(failed);
  };
  document.addEventListener("click", e=>{                           // app.js binds btn-dl-all to the local server's /api/all_epw
    if(e.target.closest && e.target.closest("#btn-dl-all")){ e.preventDefault(); e.stopPropagation(); all(); }
  }, true);
})();
