import {
  Scene, Color, PerspectiveCamera, WebGLRenderer, HemisphereLight,
  DirectionalLight, BufferGeometry, BufferAttribute, MeshStandardMaterial,
  Mesh, Group, Line, LineBasicMaterial, Vector2, Vector3, Raycaster,
  BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, SRGBColorSpace,
  PCFShadowMap, Fog, PlaneGeometry, CanvasTexture, Sprite, SpriteMaterial
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// This scene uses the original viewer's indexed height mesh, orbit controls,
// draped overlays and aerial/street camera pattern. All inputs below are invented.
const W = 200, D = 132, COLS = 121, ROWS = 81;
const h = (x,z) => 8 + .043*x - .065*z
  + 7*Math.exp(-((x + 57)**2 / 2300 + (z + 28)**2 / 1100))
  + 10*Math.exp(-((x - 66)**2 / 1400 + (z - 7)**2 / 1800))
  + 2.4*Math.sin(x/21)*Math.cos(z/18) + 1.25*Math.sin((x-z)/19);
const pathZ = x => -5 + 13*Math.sin((x-12)/55) + 4*Math.sin((x+12)/18);
const local = (x,z,offset=0) => new Vector3(x,h(x,z)+offset,z);
const material = color => new MeshStandardMaterial({color,roughness:1});
const palettes = ["#53754d","#607e51","#435e43","#6e8658"].map(x=>new Color(x));
const roadMat=material("#626966");
const shoulder=material("#9b9278");
const roof = ["#687879","#486062","#825a43","#504f4a"].map(material);
const wall = ["#e9e2c7","#cfbda3","#f0e9db"].map(material);
const padMat=material("#acaa90");
const wayMat=material("#a8aa9c");
const wood=material("#674c36");
const trees=["#426b4a","#345638","#6d8650"].map(material);
const box=new BoxGeometry(1,1,1);
const crown=new ConeGeometry(1,1,7);
const trunk=new CylinderGeometry(.7,1,1,5);
const seed=(()=>{let x=314159;return ()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296);})();
const makeMesh=(geometry,mat,group,x,y,z,width,height,depth)=>{
  const m=new Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(width,height,depth);
  m.castShadow=true; m.receiveShadow=true;group.add(m);return m;
};
function terrainGeometry() {
  const positions=new Float32Array(COLS*ROWS*3);
  const colors=new Float32Array(positions.length);
  const indices=[];
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const i=r*COLS+c,x=-W/2+c*W/(COLS-1),z=-D/2+r*D/(ROWS-1);
    positions.set([x,h(x,z),z],i*3);
    const blend=.5+.5*Math.sin(x*.072+Math.cos(z*.12))*Math.cos(z*.081);
    const slope=Math.hypot(h(x+1,z)-h(x-1,z),h(x,z+1)-h(x,z-1));
    const color=palettes[0].clone().lerp(palettes[1],blend).lerp(palettes[2],Math.min(.55,slope*.42))
      .lerp(palettes[3],.1+.1*Math.sin((z+x)*.71));
    color.toArray(colors,i*3);
    if(r<ROWS-1&&c<COLS-1){const a=i,b=i+1,d=i+COLS,e=i+COLS+1;indices.push(a,d,b,b,d,e);}
  }
  return geometry(positions,indices,colors);
}
function geometry(positions,indices,colors){
  const g=new BufferGeometry();
  g.setAttribute("position",new BufferAttribute(new Float32Array(positions),3));
  if(colors) g.setAttribute("color",new BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
function swath(x1,x2,z1,z2,offset,steps=70,across=5){
  const p=[],ind=[];
  for(let i=0;i<=steps;i++){
    const x=x1+(x2-x1)*i/steps;
    for(let j=0;j<=across;j++){
      const z=z1(x)+(z2(x)-z1(x))*j/across;
      p.push(x,h(x,z)+offset,z);
      if(i<steps&&j<across){const a=i*(across+1)+j,b=a+across+1;ind.push(a,a+1,b,b,a+1,b+1);}
    }
  }
  return geometry(p,ind);
}
function trace(group,points,color,opacity=1){
  const g=new BufferGeometry().setFromPoints(points);
  group.add(new Line(g,new LineBasicMaterial({color,transparent:opacity<1,opacity})));
}
const span=(a,b,n,fn)=>Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
function label(str){
  const c=document.createElement("canvas");c.width=128;c.height=64;
  const g=c.getContext("2d");g.fillStyle="#17251feb";g.beginPath();g.roundRect(13,8,102,48,13);g.fill();
  g.strokeStyle="#c8e5b1";g.lineWidth=2;g.stroke();
  g.font="bold 32px system-ui";g.textAlign="center";g.textBaseline="middle";
  g.fillStyle="#f4fff0";g.fillText(str,64,32);
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;
  const s=new Sprite(new SpriteMaterial({map:t,depthWrite:false}));s.scale.set(8.6,4.3,1);return s;
}
function init(){
  const canvas=document.querySelector("#view"), holder=document.querySelector("#scene");
  const renderer=new WebGLRenderer({canvas,antialias:true,powerPreference:"low-power",preserveDrawingBuffer:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
  renderer.outputColorSpace=SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;
  const scene=new Scene();
  scene.background=new Color("#203338");
  scene.fog=new Fog("#203338",230,520);
  const camera=new PerspectiveCamera(42,1,.2,600);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;
  controls.minDistance=27;controls.maxDistance=330;controls.zoomSpeed=.78;
  controls.mouseButtons.RIGHT=null;
  scene.add(new HemisphereLight("#eef8ff","#7d7966",2.0));
  const sun=new DirectionalLight("#fff1da",2.2);
  sun.position.set(-90,125,43);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-110,right:110,bottom:-100,top:100,near:2,far:280});
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias=.20;
  scene.add(sun);
  const land=new Mesh(terrainGeometry(),new MeshStandardMaterial({vertexColors:true,roughness:1}));
  land.receiveShadow=true;scene.add(land);
  const baseDepth=-1;
  const slab=makeMesh(box,material("#293b37"),scene,0,baseDepth-.7,0,W,1.4,D);slab.castShadow=false;
  const edge=[];
  const corners=[[-W/2,-D/2],[W/2,-D/2],[W/2,D/2],[-W/2,D/2]];
  for(let i=0;i<4;i++){
    const [a,b]=corners[i], [c,d]=corners[(i+1)%4];
    const points=span(0,1,80,v=>[a+(c-a)*v,b+(d-b)*v]);
    const p=[],idx=[];
    points.forEach(([x,z],j)=>{p.push(x,h(x,z),z,x,baseDepth,z);if(j<points.length-1){const k=2*j;idx.push(k,k+1,k+2,k+2,k+1,k+3);}});
    const side=new Mesh(geometry(p,idx),new MeshStandardMaterial({color:"#344744",side:DoubleSide,roughness:1}));
    scene.add(side);edge.push(...points.map(([x,z])=>local(x,z,.08)));
  }
  trace(scene,edge.concat([edge[0]]),"#799683",.64);
  const layers={lots:new Group(),road:new Group(),drain:new Group(),homes:new Group()};
  Object.values(layers).forEach(g=>scene.add(g));
  const ringMat = new MeshStandardMaterial({color:"#91b15f",transparent:true,opacity:.24,side:DoubleSide,depthWrite:false});
  const hiMat=new MeshStandardMaterial({color:"#d6f39c",transparent:true,opacity:.55,side:DoubleSide,depthWrite:false});
  const lotData=[], lotPicks=[];
  for(const [side,start] of [[-1,-73],[1,-63]]){
    for(let j=0;j<7;j++){
      const a=start+j*21.7,b=a+19.2;
      const front=x=>pathZ(x)+side*6;
      const back=x=>front(x)+side*(23+(j%3)*2.8);
      const lower=x=>Math.min(front(x),back(x)),upper=x=>Math.max(front(x),back(x));
      const id=lotData.length+1;
      const m=new Mesh(swath(a,b,lower,upper,.16,9,6),ringMat);
      m.userData.lot=id;layers.lots.add(m);lotPicks.push(m);
      const outline=[
        ...span(a,b,9,x=>local(x,front(x),.32)),
        ...span(front(b),back(b),6,z=>local(b,z,.32)),
        ...span(b,a,9,x=>local(x,back(x),.32)),
        ...span(back(a),front(a),6,z=>local(a,z,.32))
      ];
      trace(layers.lots,outline,side<0?"#d1e2a5":"#f5d597",.93);
      const x=(a+b)/2,z=front(x)+side*11;
      const s=label(String(id).padStart(2,"0"));
      s.position.copy(local(x,back(x)-side*2.4,2));layers.lots.add(s);
      lotData.push({id,area:Math.round((b-a)*Math.abs(back(x)-front(x))),delta:Math.abs(h(x,back(x))-h(x,front(x)))});
      const y=h(x,z)+.6;
      makeMesh(box,padMat,layers.homes,x,y,z,12.5,.48,10);
      makeMesh(box,wall[id%3],layers.homes,x,y+1.9,z,8.8,3.5,6.6);
      const houseRoof=makeMesh(new ConeGeometry(1,1,4),roof[id%4],layers.homes,x,y+4.1,z,7.5,2,5.8);
      houseRoof.rotation.y=Math.PI/4;
      makeMesh(box,material("#273d40"),layers.homes,x,y+1.7,z+side*3.31,3.6,1.2,.08);
      const entry=z-side*3;
      const lane=new Mesh(swath(x-1.5,x+1.5,()=>Math.min(front(x),entry),()=>Math.max(front(x),entry),.09,4,8),wayMat);
      layers.homes.add(lane);
    }
  }
  for(const [surface,width,offset] of [[shoulder,4.8,.075],[roadMat,3.8,.13]]){
    const strip=new Mesh(swath(-100,94,x=>pathZ(x)-width,x=>pathZ(x)+width,offset),surface);
    strip.receiveShadow=true;layers.road.add(strip);
  }
  for(let i=-96;i<91;i+=6){
    trace(layers.road,span(i,i+2.4,4,x=>local(x,pathZ(x),.20)),"#dfcc81");
  }
  const drain=z=>42+8*Math.sin((z+31)/33);
  trace(layers.drain,span(-94,88,85,x=>local(x,drain(x),.75)),"#74e1ef");
  for(const x of [-88,-54,-18,18,54,85]) {
    const z=drain(x);
    makeMesh(trunk,material("#4cabb2"),layers.drain,x,h(x,z)+.25,z,.95,.48,.95);
  }
  const basin=new Mesh(new PlaneGeometry(15,11,1,1),new MeshStandardMaterial({color:"#477d77",roughness:.36}));
  basin.rotation.x=-Math.PI/2; basin.position.copy(local(88,drain(88)+4,.35)); layers.drain.add(basin);
  for(let i=0;i<125;i++){
    const x=-95+190*seed(),z=-61+122*seed();
    if(Math.abs(z-pathZ(x))<36 && x>-82 && x<91)continue;
    const y=h(x,z),height=2.3+4.4*seed(),width=height*(.27+.13*seed());
    makeMesh(trunk,wood,scene,x,y+height*.18,z,.25,height*.36,.25);
    makeMesh(crown,trees[i%3],scene,x,y+height*.63,z,width,height*.77,width);
    makeMesh(crown,trees[(i+1)%3],scene,x,y+height*.83,z,width*.77,height*.67,width*.77);
  }

  const select=document.querySelector("#lot-select"), note=document.querySelector("#lot-note");
  for(const lot of lotData)select.add(new Option("Lot "+String(lot.id).padStart(2,"0"),lot.id));
  function choose(id){
    if(!lotData[id-1])return;
    select.value=id;
    lotPicks.forEach(m=>m.material=m.userData.lot===id?hiMat:ringMat);
    const lot=lotData[id-1];
    note.textContent=lot.area+" m² concept parcel · "+lot.delta.toFixed(1)+" m fictional elevation change";
    refresh();
  }
  let raf;
  function refresh(){if(raf===undefined)raf=requestAnimationFrame(()=>{
    raf=undefined;controls.update();renderer.render(scene,camera);
  });}
  function setCamera(mode){
    controls.target.set(-3,7,-2);
    if(mode==="street"){
      camera.position.copy(local(-82,pathZ(-82),5.7));
      controls.target.copy(local(12,pathZ(12),3.3));
    }else{
      const isNarrow=holder.clientWidth<530;
      camera.position.set(isNarrow?154:118,isNarrow?224:166,isNarrow?191:147);
    }
    controls.update();refresh();
  }
  function resize(){
    const w=holder.clientWidth,h=holder.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();refresh();
  }
  new ResizeObserver(resize).observe(holder);
  controls.addEventListener("change",refresh);
  const ray=new Raycaster(),cursor=new Vector2();
  let down;
  canvas.addEventListener("pointerdown",e=>{if(e.isPrimary)down={x:e.clientX,y:e.clientY};});
  canvas.addEventListener("pointerup",e=>{
    if(!e.isPrimary||!down||!layers.lots.visible||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;
    const bounds=canvas.getBoundingClientRect();
    cursor.set((e.clientX-bounds.left)/bounds.width*2-1,1-(e.clientY-bounds.top)/bounds.height*2);
    ray.setFromCamera(cursor,camera);
    const hit=ray.intersectObjects(lotPicks,false)[0];
    if(hit)choose(hit.object.userData.lot);
  });
  document.querySelectorAll("[data-layer]").forEach(btn=>btn.addEventListener("click",()=>{
    const layer=layers[btn.dataset.layer];
    layer.visible=!layer.visible;btn.setAttribute("aria-pressed",String(layer.visible));refresh();
  }));
  select.addEventListener("change",()=>choose(Number(select.value)));
  document.querySelector("#reset").addEventListener("click",()=>setCamera("aerial"));
  document.querySelector("#street-view").addEventListener("click",()=>setCamera("street"));
  setCamera("aerial");resize();choose(9);
  // Draw synchronously once before deciding whether to use the 2D fallback.
  renderer.render(scene,camera);
  holder.dataset.engine="webgl";
  window.CedarWebGL=true;
}
try { init(); } catch {
  // A WebGL canvas cannot switch to a 2D context; replace it before fallback.
  const holder=document.querySelector("#scene");
  const canvas=document.querySelector("#view");
  canvas.replaceWith(canvas.cloneNode(false));
  document.querySelector("#street-view").hidden=true;
  document.querySelector('[data-layer="homes"]').hidden=true;
  holder.dataset.engine="canvas";
}
