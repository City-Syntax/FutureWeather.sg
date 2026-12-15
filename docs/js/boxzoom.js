/* Zoom to a box (user 2026-12-08: "测距下方添加一个放大镜工具，可以对指定范围进行缩放"): the magnifier button under
   Measure in #map-tools, the same on UBEM.sg and Future weather (identical file in web/js and web_mss/js). With the
   button on, drag a rectangle on the map: the map zooms to it (bearing and tilt kept) and the tool turns itself off;
   Esc or the button again cancels. While it is on the maps' own click / hover actions pause, through Measure.busy(),
   which asks ZoomBox.busy() too. Several camera-locked maps can take part (the Future weather swipe adds its observed
   map with addMap / removeMap). Mouse only. One zoom per press is my choice. */
const ZoomBox = (()=>{
  const MIN=8;                                         // px: a smaller drag is a slip of the hand, not a box
  let maps=[], on=false, btn=null, endedAt=0, drag=null;   // drag: {m, el, x0, y0, box}
  const H=new Map();                                   // map -> its mousedown listener

  const mark=()=>maps.forEach(m=>m.getContainer().classList.toggle("zb-on", on));
  function start(){ if(typeof Measure!=="undefined" && Measure.stop) Measure.stop();
    on=true; if(btn) btn.classList.add("active"); mark(); }
  function stop(){ if(!on) return; on=false; endedAt=Date.now(); if(btn) btn.classList.remove("active"); mark(); drop(); }
  function drop(){ if(!drag) return; drag.box.remove(); window.removeEventListener("mousemove", move, true); window.removeEventListener("mouseup", up, true); drag=null; }

  const at=e=>{ const r=drag.m.getContainer().getBoundingClientRect();   // not the canvas container: it has no height
    return [Math.max(0, Math.min(r.width, e.clientX-r.left)), Math.max(0, Math.min(r.height, e.clientY-r.top))]; };
  function move(e){ if(!drag) return; const [x, y]=at(e); drag.x1=x; drag.y1=y;
    const s=drag.box.style; s.left=Math.min(drag.x0, x)+"px"; s.top=Math.min(drag.y0, y)+"px";
    s.width=Math.abs(x-drag.x0)+"px"; s.height=Math.abs(y-drag.y0)+"px"; e.preventDefault(); }
  function up(e){ if(!drag) return; move(e); const d=drag; drop();
    // the click that follows the drag is not the map's
    const el=d.el, eat=c=>{ c.stopPropagation(); c.preventDefault(); }; el.addEventListener("click", eat, true); setTimeout(()=>el.removeEventListener("click", eat, true), 60);
    if(Math.abs(d.x1-d.x0)<MIN || Math.abs(d.y1-d.y0)<MIN) return;          // no box: the tool stays on
    stop();
    d.m.fitScreenCoordinates([d.x0, d.y0], [d.x1, d.y1], d.m.getBearing(), {duration:500});
  }
  function down(m, e){
    if(!on || e.button!==0 || (e.target.closest && e.target.closest(".maplibregl-marker, .maplibregl-popup"))) return;
    e.preventDefault(); e.stopPropagation();           // capture phase: the map's own drag does not start
    const el=m.getCanvasContainer(), r=m.getContainer().getBoundingClientRect(), box=document.createElement("div"); box.className="zb-box";
    m.getContainer().appendChild(box);
    drag={m, el, box, x0:e.clientX-r.left, y0:e.clientY-r.top}; drag.x1=drag.x0; drag.y1=drag.y0;
    window.addEventListener("mousemove", move, true); window.addEventListener("mouseup", up, true); move(e);
  }
  function addMap(m){ if(!m || maps.includes(m)) return; maps.push(m);
    const h=e=>down(m, e); H.set(m, h); m.getCanvasContainer().addEventListener("mousedown", h, true); mark(); }
  function removeMap(m){ const i=maps.indexOf(m); if(i<0) return; maps.splice(i, 1); if(drag && drag.m===m) drop();
    try{ m.getCanvasContainer().removeEventListener("mousedown", H.get(m), true); m.getContainer().classList.remove("zb-on"); }catch(e){} H.delete(m); }
  function init(map, button){
    addMap(map); btn=button;
    if(btn) btn.onclick=()=>{ if(on) stop(); else start(); };
    document.addEventListener("keydown", e=>{ if(on && e.key==="Escape" && !/input|select|textarea/i.test(e.target.tagName)){ e.stopPropagation(); stop(); } }, true);
  }
  // busy a little past the end too, as Measure: a subzone click acts after a 250 ms double-click wait
  return {init, addMap, removeMap, stop, busy:()=>on || Date.now()-endedAt<350};
})();
