"use strict";
if (!window.CedarWebGL) {

// All geometry is procedural and expressed in an invented local grid.
const canvas = document.querySelector("#view");
const ctx = canvas.getContext("2d");
const lotSelect = document.querySelector("#lot-select");
const note = document.querySelector("#lot-note");
const toggles = [...document.querySelectorAll("[data-layer]")].filter(b => b.dataset.layer !== "homes");
const initial = { yaw: -.59, pitch: .91, zoom: 1 };
let camera = { ...initial };
const visible = { lots: true, road: true, drain: true };
const lots = Array.from({ length: 12 }, (_, i) => {
  const x = -54 + (i % 6) * 17.5;
  const z = i < 6 ? -31 : 2;
  return { id: i + 1, x, z, width: 16, depth: 23 };
});
for (const lot of lots) lotSelect.add(new Option("Lot " + String(lot.id).padStart(2, "0"), lot.id));
let selected = 9;
let hitRegions = [];
let drag;
let raf;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const ground = (x, z) =>
  5.2 + 0.052 * x - 0.07 * z + 4.4 * Math.sin((x - 2) / 26) +
  3.2 * Math.cos((z + 22) / 20) + 2.1 * Math.sin((x - z) / 18);

function selectLot(id) {
  selected = id;
  lotSelect.value = id;
  const lot = lots[id - 1];
  const change = ground(lot.x + lot.width / 2, lot.z + lot.depth) -
    ground(lot.x + lot.width / 2, lot.z);
  note.textContent = "368 m² concept parcel · " + Math.abs(change).toFixed(1) + " m modeled elevation change across depth";
  requestDraw();
}
function polygon(points, color, edge, weight = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.stroke(); }
}
function line(points, color, weight, dash = []) {
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.setLineDash(dash);
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.setLineDash([]);
}
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  const s = Math.min(w / 167, h / 141) * camera.zoom;
  const sin = Math.sin(camera.yaw), cos = Math.cos(camera.yaw);
  const sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
  const depth = (x, z) => x * sin + z * cos;
  const project = (x, y, z) => [w / 2 + (x * cos - z * sin) * s,
    h * .50 + (depth(x, z) * sp - (y - 2) * cp) * s];
  const p = (x, z, rise = 0.30) => project(x, ground(x, z) + rise, z);
  const cells = [];
  for (let x = -68; x < 68; x += 4) {
    for (let z = -44; z < 44; z += 4) {
      const midpoint = ground(x + 2, z + 2);
      const slope = ground(x - 1, z + 2) - ground(x + 5, z + 4);
      cells.push({ x, z, depth: depth(x + 2, z + 2), light: clamp(32 + midpoint * .45 + slope * 2, 27, 55) });
    }
  }
  const rims = [];
  for (let x = -68; x < 68; x += 4) {
    rims.push([x,-44,x+4,-44], [x,44,x+4,44]);
  }
  for (let z = -44; z < 44; z += 4) {
    rims.push([-68,z,-68,z+4], [68,z,68,z+4]);
  }
  rims.sort((a,b) => depth(a[0],a[1]) - depth(b[0],b[1]));
  for (const [x,z,u,v] of rims) polygon([p(x,z,0),p(u,v,0),project(u,-14,v),project(x,-14,z)], "#233b3b","#203636");
  cells.sort((a,b) => a.depth - b.depth);
  for (const {x,z,light} of cells) {
    const color = "hsl(147 23% " + light + "%)";
    polygon([p(x,z,0),p(x+4,z,0),p(x+4,z+4,0),p(x,z+4,0)],color,color,.75);
    line([p(x,z,.03),p(x+4,z,.03),p(x+4,z+4,.03)],"#d3f4e317",.7);
  }
  if (visible.road) {
    for (let x = -68; x < 60; x += 4) {
      polygon([p(x,-5),p(x+4,-5),p(x+4,1),p(x,1)],"#8e9084","#8e9084");
    }
    const route = Array.from({length:33},(_,i)=>p(-68+i*4,-2,.40));
    line(route,"#e1cf9b",1.5,[6,5]);
  }
  if (visible.drain) {
    const gx = Array.from({length:33},(_,i)=>-66 + i * 4);
    const route = gx.map(x=>p(x,30 + 3 * Math.sin(x / 18),.6));
    line(route,"#153939",5);
    line(route,"#72deea",2,[5,4]);
    for (const j of [4,13,23,31]) {
      const [x,y] = route[j];
      ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle="#a5eef1";ctx.fill();
    }
  }
  hitRegions = [];
  if (visible.lots) {
    const ordered = [...lots].sort((a,b)=>depth(a.x,a.z)-depth(b.x,b.z));
    for (const {id,x,z,width,depth:len} of ordered) {
      const active = id === selected;
      const pts = [p(x,z),p(x+width/2,z),p(x+width,z),p(x+width,z+len/2),p(x+width,z+len),p(x+width/2,z+len),p(x,z+len),p(x,z+len/2)];
      polygon(pts,active ? "#d4e7a87b" : "#a5d3863f",active ? "#e8ffad" : "#bbd99fa8",active ? 2 : 1);
      hitRegions.push({id,pts});
      const [cx,cy] = p(x+width/2,z+len/2,.8);
      ctx.font = "bold " + clamp(s*2.1,8,13) + "px system-ui";
      ctx.fillStyle = active ? "#f5ffc9" : "#e6f4dd";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(id).padStart(2,"0"),cx,cy);
    }
  }
}
function requestDraw() {
  if (raf !== undefined) return;
  raf = requestAnimationFrame(() => { raf = undefined; draw(); });
}
function contains(pts,x,y) {
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++) {
    const [a,b]=pts[i], [c,d]=pts[j];
    if ((b>y)!==(d>y) && x < (c-a)*(y-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
new ResizeObserver(requestDraw).observe(canvas);
canvas.addEventListener("pointerdown", e => {
  if (!e.isPrimary || e.button !== 0) return;
  drag = { id: e.pointerId, x:e.clientX, y:e.clientY, moved:false, ...camera };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", e => {
  if (drag?.id !== e.pointerId) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if (!drag.moved && Math.hypot(dx,dy)<5) return;
  drag.moved=true;
  camera.yaw=drag.yaw+dx/190;
  camera.pitch=clamp(drag.pitch+dy/300,.46,1.48);
  requestDraw();
});
canvas.addEventListener("pointerup", e => {
  if (drag?.id !== e.pointerId) return;
  if (!drag.moved) {
    const r=canvas.getBoundingClientRect();
    const match=[...hitRegions].reverse().find(({pts})=>contains(pts,e.clientX-r.left,e.clientY-r.top));
    if (match) selectLot(match.id);
  }
  drag=undefined;
});
canvas.addEventListener("pointercancel", ()=>{drag=undefined;});
canvas.addEventListener("wheel", e => {
  // Let the document scroll on narrow layouts; desktop users can zoom the view.
  if (window.matchMedia("(max-width: 860px)").matches) return;
  e.preventDefault();
  camera.zoom=clamp(camera.zoom*Math.exp(-e.deltaY/900),.65,1.9);
  requestDraw();
},{passive:false});
for (const btn of toggles) btn.addEventListener("click", () => {
  const key=btn.dataset.layer;
  visible[key]=!visible[key];
  btn.setAttribute("aria-pressed",String(visible[key]));
  requestDraw();
});
lotSelect.addEventListener("change",()=>selectLot(Number(lotSelect.value)));
document.querySelector("#reset").addEventListener("click",()=>{camera={...initial}; requestDraw();});
selectLot(selected);

}
