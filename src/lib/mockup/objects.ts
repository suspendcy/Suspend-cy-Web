// @ts-nocheck — diport apa adanya dari prototipe (artifact mock3d, sudah diuji). Hanya berjalan di browser.
/* Mockup 3D packaging & merchandise. three.js r128 dari cdnjs dimuat saat dibuka; model dari bentuk dasar (tanpa file 3D).
   Warna & logo dari locked_brand KLIEN. Desain final dari tim (design_url) menimpa area cetak. Tanpa WebGL → SVG 2D. */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** K = { col: {primary, secondary, accent, light, dark}, word, lines, font } */
function lum(h){h=String(h||"#000").replace("#","");if(h.length===3)h=h.split("").map(function(x){return x+x}).join("");var v=[0,2,4].map(function(i){var x=parseInt(h.substr(i,2),16)/255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]}
export function inkOn(bg,K){var opts=[K.col.dark,K.col.light,K.col.primary,K.col.accent,"#111111","#FFFFFF"];var lb=lum(bg);return opts.map(function(c){var l=lum(c),r=(Math.max(lb,l)+.05)/(Math.min(lb,l)+.05);return [c,r]}).sort(function(a,b){return b[1]-a[1]})[0][0]}
// ---------- registri objek ----------
// build(T,ctx) → THREE.Group, ctx: {base:hex, ink:hex, print:CanvasTexture (persegi, transparan), wrap:fn(w,h)→CanvasTexture penuh warna}
// svg(ctx) → markup SVG 200×200 untuk mockup 2D & thumbnail
export var MOCK_OBJS=[
 {key:"kaos",name:"T-shirt",icon:"👕",def:"primary",print:"Front chest",build:function(T,x){return apparel(T,x,false)},svg:function(x){return svgApparel(x,false)}},
 {key:"kemeja",name:"Shirt",icon:"👔",def:"light",print:"Left chest",build:function(T,x){return apparel(T,x,true)},svg:function(x){return svgApparel(x,true)}},
 {key:"box",name:"Box",icon:"📦",def:"primary",print:"Lid & front",build:function(T,x){var g=new T.Group(),side=new T.MeshStandardMaterial({color:x.base,roughness:.7}),front=new T.MeshStandardMaterial({map:x.wrap(512,358),roughness:.7}),top=new T.MeshStandardMaterial({map:x.wrap(512,512),roughness:.7});
   var m=new T.Mesh(new T.BoxGeometry(1.1,.75,.78),[side,side,top,side,front,side]);g.add(m);var lid=new T.Mesh(new T.BoxGeometry(1.13,.06,.81),new T.MeshStandardMaterial({color:x.base,roughness:.6}));lid.position.y=.36;g.add(lid);g.rotation.set(.35,-.6,0);return g},
   svg:function(x){return '<polygon points="100,38 168,66 100,94 32,66" fill="'+x.base+'" filter="url(#lt)"/><polygon points="32,66 100,94 100,170 32,142" fill="'+x.base+'" filter="url(#dk)"/><polygon points="100,94 168,66 168,142 100,170" fill="'+x.base+'"/>'+svgLogo(x,134,118,52)}},
 {key:"totebag",name:"Tote bag",icon:"👜",def:"light",print:"Front",build:function(T,x){var g=new T.Group(),mat=new T.MeshStandardMaterial({color:x.base,roughness:.95}),front=new T.MeshStandardMaterial({map:x.wrap(450,512),roughness:.95});
   g.add(new T.Mesh(new T.BoxGeometry(.9,1.02,.1),[mat,mat,mat,mat,front,mat]));[-1,1].forEach(function(z){var h=new T.Mesh(new T.TorusGeometry(.2,.022,10,32,Math.PI),mat);h.position.set(0,.5,z*.035);g.add(h)});g.position.y=-.1;return g},
   svg:function(x){return '<path d="M78 58 Q78 22 100 22 Q122 22 122 58" fill="none" stroke="'+x.base+'" stroke-width="7" filter="url(#dk)"/><rect x="44" y="56" width="112" height="128" rx="4" fill="'+x.base+'"/>'+svgLogo(x,100,122,74)}},
 {key:"tumbler",name:"Tumbler",icon:"🥤",def:"dark",print:"Wrap-around",build:function(T,x){var g=new T.Group(),body=new T.MeshStandardMaterial({map:x.wrap(1024,420,true),roughness:.35,metalness:.3}),cap=new T.MeshStandardMaterial({color:x.base,roughness:.35,metalness:.3});
   var cyl=new T.CylinderGeometry(.3,.25,1.1,48,1,false,Math.PI,Math.PI*2);g.add(new T.Mesh(cyl,[body,cap,cap]));var lid=new T.Mesh(new T.CylinderGeometry(.31,.31,.14,48),new T.MeshStandardMaterial({color:x.ink,roughness:.5}));lid.position.y=.62;g.add(lid);
   var tip=new T.Mesh(new T.CylinderGeometry(.08,.1,.06,24),new T.MeshStandardMaterial({color:x.ink,roughness:.5}));tip.position.y=.72;g.add(tip);return g},
   svg:function(x){return '<rect x="70" y="26" width="60" height="18" rx="4" fill="'+x.ink+'"/><path d="M66 44 H134 L128 184 H72 Z" fill="'+x.base+'"/><rect x="66" y="44" width="10" height="140" fill="#fff" opacity=".18"/>'+svgLogo(x,100,112,52)}},
 {key:"lanyard",name:"Lanyard",icon:"🪪",def:"primary",print:"Strap & ID card",build:function(T,x){var g=new T.Group(),strap=new T.MeshStandardMaterial({map:x.strap(),roughness:.8,side:T.DoubleSide});
   [-1,1].forEach(function(sd){var p=new T.Mesh(new T.PlaneGeometry(.09,1.25),strap);p.position.set(sd*.2,.48,0);p.rotation.z=sd*.16;g.add(p)});
   var clip=new T.Mesh(new T.TorusGeometry(.05,.012,8,20),new T.MeshStandardMaterial({color:"#B8BCC6",metalness:.8,roughness:.3}));clip.position.set(0,-.17,0);g.add(clip);
   var card=new T.Mesh(new T.BoxGeometry(.56,.78,.02),[new T.MeshStandardMaterial({color:"#fff"}),new T.MeshStandardMaterial({color:"#fff"}),new T.MeshStandardMaterial({color:"#fff"}),new T.MeshStandardMaterial({color:"#fff"}),new T.MeshStandardMaterial({map:x.card(),roughness:.4}),new T.MeshStandardMaterial({color:x.base})]);card.position.y=-.62;g.add(card);g.scale.setScalar(.8);g.position.y=.05;return g},
   svg:function(x){return '<path d="M64 12 L92 108 M136 12 L108 108" stroke="'+x.base+'" stroke-width="10" stroke-linecap="round"/><circle cx="100" cy="112" r="7" fill="none" stroke="#9AA3B2" stroke-width="3"/><rect x="62" y="118" width="76" height="76" rx="6" fill="#fff" stroke="#DCE2EE"/><rect x="62" y="118" width="76" height="20" rx="6" fill="'+x.base+'"/>'+svgLogo(Object.assign({},x,{ink:x.base}),100,160,40)}},
 {key:"mug",name:"Mug",icon:"☕",def:"light",print:"Front",build:function(T,x){var g=new T.Group(),body=new T.MeshStandardMaterial({map:x.wrap(1024,420,true),roughness:.25}),plain=new T.MeshStandardMaterial({color:x.base,roughness:.25});
   g.add(new T.Mesh(new T.CylinderGeometry(.36,.34,.82,48,1,false,Math.PI,Math.PI*2),[body,plain,plain]));var h=new T.Mesh(new T.TorusGeometry(.2,.05,12,32,Math.PI*1.3),plain);h.rotation.z=-Math.PI*.65;h.position.set(.4,0,0);g.add(h);g.rotation.y=-.5;return g},
   svg:function(x){return '<path d="M136 74 q34 0 34 34 t-34 34" fill="none" stroke="'+x.base+'" stroke-width="12" filter="url(#dk)"/><rect x="48" y="56" width="92" height="120" rx="10" fill="'+x.base+'"/><ellipse cx="94" cy="58" rx="46" ry="8" fill="#000" opacity=".12"/>'+svgLogo(x,94,116,58)}},
 {key:"paperbag",name:"Paper bag",icon:"🛍",def:"primary",print:"Front",build:function(T,x){var g=new T.Group(),mat=new T.MeshStandardMaterial({color:x.base,roughness:.9}),front=new T.MeshStandardMaterial({map:x.wrap(420,512),roughness:.9});
   g.add(new T.Mesh(new T.BoxGeometry(.82,1,.36),[mat,mat,mat,mat,front,mat]));var rope=new T.MeshStandardMaterial({color:x.ink,roughness:.8});[-.1,.1].forEach(function(z){var h=new T.Mesh(new T.TorusGeometry(.16,.012,8,24,Math.PI),rope);h.position.set(0,.5,z);g.add(h)});g.rotation.y=-.45;g.position.y=-.08;return g},
   svg:function(x){return '<path d="M84 52 Q84 26 100 26 Q116 26 116 52" fill="none" stroke="'+x.ink+'" stroke-width="3"/><polygon points="46,52 154,52 160,186 40,186" fill="'+x.base+'"/><polygon points="154,52 172,62 176,180 160,186" fill="'+x.base+'" filter="url(#dk)"/>'+svgLogo(x,100,122,70)}},
 {key:"topi",name:"Cap",icon:"🧢",def:"dark",print:"Front",build:function(T,x){var g=new T.Group(),mat=new T.MeshStandardMaterial({color:x.base,roughness:.9});var crown=new T.Mesh(new T.SphereGeometry(.5,40,24,0,Math.PI*2,0,Math.PI/2),mat);g.add(crown);
   var brim=new T.Mesh(new T.CylinderGeometry(.42,.46,.03,40,1,false,-Math.PI*.5,Math.PI),mat);brim.position.set(0,.01,.32);brim.scale.set(1,1,.9);g.add(brim);var pr=new T.Mesh(new T.PlaneGeometry(.34,.34),new T.MeshStandardMaterial({map:x.print(),transparent:true}));pr.position.set(0,.26,.41);pr.rotation.x=-.5;g.add(pr);g.rotation.set(.25,-.5,0);g.position.y=-.15;return g},
   svg:function(x){return '<path d="M44 132 Q44 52 104 52 Q164 52 164 132 Z" fill="'+x.base+'"/><path d="M100 132 Q150 126 186 146 Q150 156 100 146 Z" fill="'+x.base+'" filter="url(#dk)"/>'+svgLogo(x,104,98,46)}}
];
export function mockObj(k){return MOCK_OBJS.filter(function(o){return o.key===k})[0]||MOCK_OBJS[0]}
// ---------- tekstur dari Brand Kit / desain final ----------
var mockImgCache={};
function loadImg(u){if(!u)return Promise.resolve(null);if(mockImgCache[u])return mockImgCache[u];mockImgCache[u]=new Promise(function(res){var im=new Image();im.crossOrigin="anonymous";im.onload=function(){res(im)};im.onerror=function(){res(null)};im.src=u});return mockImgCache[u]}
function drawMark(g,K,ink,cx,cy,w,img){if(img){var r=Math.min(w/img.width,w/img.height);g.drawImage(img,cx-img.width*r/2,cy-img.height*r/2,img.width*r,img.height*r);return}
  var t=K.word,fs=w/Math.max(4,t.length*.62);fs=Math.min(fs,w*.34);g.fillStyle=ink;g.textAlign="center";g.textBaseline="middle";g.font="700 "+Math.round(fs)+"px "+K.font;g.fillText(t,cx,cy,w)}
function mockCtx(T,K,item,imgs){var base=K.col[item.color||mockObj(item.obj).def]||K.col.primary,ink=inkOn(base,K),art=imgs.design||imgs.logo;
  var cv=function(w,h){var c=document.createElement("canvas");c.width=w;c.height=h;return c},tex=function(c){var t=new T.CanvasTexture(c);t.anisotropy=4;if(T.sRGBEncoding)t.encoding=T.sRGBEncoding;return t};
  return {base:base,ink:ink,
    print:function(){var c=cv(512,512),g=c.getContext("2d");drawMark(g,K,ink,256,256,imgs.design?470:330,art);return tex(c)},
    wrap:function(w,h,cyl){var c=cv(w,h),g=c.getContext("2d");g.fillStyle=base;g.fillRect(0,0,w,h);var s=Math.min(w,h)*(imgs.design?.82:.5);if(cyl){drawMark(g,K,ink,w/2,h/2,Math.min(w*.32,s),art)}else drawMark(g,K,ink,w/2,h/2,s,art);return tex(c)},
    strap:function(){var c=cv(64,1024),g=c.getContext("2d");g.fillStyle=base;g.fillRect(0,0,64,1024);g.save();g.translate(32,512);g.rotate(-Math.PI/2);g.fillStyle=ink;g.textAlign="center";g.textBaseline="middle";g.font="700 34px "+K.font;var t=(K.word+"  •  ").repeat(6);g.fillText(t,0,2);g.restore();return tex(c)},
    card:function(){var c=cv(400,560),g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,400,560);g.fillStyle=base;g.fillRect(0,0,400,150);drawMark(g,K,ink,200,75,240,imgs.logo);g.fillStyle="#1A1A1A";g.textAlign="center";g.font="700 34px "+K.font;g.fillText("NAMA PESERTA",200,330);g.font="22px "+K.font;g.fillStyle="#5C6782";g.fillText(K.name||"",200,372);g.fillStyle=base;g.fillRect(0,520,400,40);return tex(c)}}}
function apparel(T,x,shirt){var g=new T.Group(),s=new T.Shape(),sl=shirt?[[.36,.22],[.52,-.52],[.68,-.48],[.5,.42]]:[[.36,.22],[.56,.12],[.7,.36],[.4,.6]];
  s.moveTo(-.38,-.66);s.lineTo(.38,-.66);s.lineTo(sl[0][0],sl[0][1]);s.lineTo(sl[1][0],sl[1][1]);s.lineTo(sl[2][0],sl[2][1]);s.lineTo(sl[3][0],sl[3][1]);s.lineTo(.4,.6);s.lineTo(.15,.64);s.quadraticCurveTo(0,shirt?.56:.5,-.15,.64);s.lineTo(-.4,.6);s.lineTo(-sl[3][0],sl[3][1]);s.lineTo(-sl[2][0],sl[2][1]);s.lineTo(-sl[1][0],sl[1][1]);s.lineTo(-sl[0][0],sl[0][1]);s.lineTo(-.38,-.66);
  var geo=new T.ExtrudeGeometry(s,{depth:.12,bevelEnabled:true,bevelThickness:.05,bevelSize:.04,bevelSegments:4,curveSegments:16});geo.translate(0,0,-.06);
  var mat=new T.MeshStandardMaterial({color:x.base,roughness:.92});g.add(new T.Mesh(geo,mat));
  var pr=new T.Mesh(new T.PlaneGeometry(shirt?.2:.44,shirt?.2:.44),new T.MeshStandardMaterial({map:x.print(),transparent:true,roughness:.9}));pr.position.set(shirt?.17:0,shirt?.3:.18,.115);g.add(pr);
  if(shirt){var acc=new T.MeshStandardMaterial({color:x.ink,roughness:.6});var pl=new T.Mesh(new T.BoxGeometry(.06,1.2,.01),new T.MeshStandardMaterial({color:x.base,roughness:.85}));pl.position.set(0,-.04,.113);g.add(pl);
    for(var i=0;i<5;i++){var bt=new T.Mesh(new T.CylinderGeometry(.014,.014,.01,12),acc);bt.rotation.x=Math.PI/2;bt.position.set(0,.45-i*.24,.12);g.add(bt)}
    [-1,1].forEach(function(sd){var cs=new T.Shape();cs.moveTo(0,0);cs.lineTo(sd*.17,.04);cs.lineTo(sd*.06,-.13);cs.lineTo(0,0);var cg=new T.ExtrudeGeometry(cs,{depth:.015,bevelEnabled:false});var cm=new T.Mesh(cg,new T.MeshStandardMaterial({color:x.base,roughness:.8}));cm.position.set(0,.6,.11);g.add(cm)})}
  return g}
function svgLogo(x,cx,cy,w){if(x.art)return '<image href="'+esc(x.art)+'" x="'+(cx-w/2)+'" y="'+(cy-w/2)+'" width="'+w+'" height="'+w+'" preserveAspectRatio="xMidYMid meet"/>';
  var L=(x.lines&&x.lines.length?x.lines:[x.word]).filter(Boolean),mx=Math.max.apply(null,L.map(function(t){return t.length}).concat([3])),fs=Math.min(w*.32,w/(mx*.62)),lh=fs*1.05,y0=cy-(L.length-1)*lh/2;
  return '<text text-anchor="middle" font-family="'+esc(x.font)+'" font-weight="700" font-size="'+fs.toFixed(1)+'" fill="'+x.ink+'">'+L.map(function(t,k){return '<tspan x="'+cx+'" y="'+(y0+k*lh).toFixed(1)+'" dominant-baseline="middle">'+esc(t)+'</tspan>'}).join("")+'</text>'}
function svgApparel(x,shirt){var p=shirt?"M62 34 L82 28 Q100 40 118 28 L138 34 L172 140 L156 146 L136 82 L136 186 L64 186 L64 82 L44 146 L28 140 Z":"M62 34 L82 28 Q100 46 118 28 L138 34 L172 66 L154 90 L136 76 L136 186 L64 186 L64 76 L46 90 L28 66 Z";
  return '<path d="'+p+'" fill="'+x.base+'"/>'+(shirt?'<path d="M100 40 V186" stroke="'+x.ink+'" stroke-width="1.2" opacity=".35"/><path d="M82 28 L96 50 L100 40 L104 50 L118 28" fill="'+x.base+'" stroke="'+x.ink+'" stroke-width="1" opacity=".8"/>'+svgLogo(x,118,72,22):svgLogo(x,100,84,62))}
// ---------- viewer 3D ----------
var THREE_URL="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
var threeP=null;
function loadThree(){if(window.THREE)return Promise.resolve(window.THREE);if(threeP)return threeP;threeP=new Promise(function(res,rej){var s=document.createElement("script");s.src=THREE_URL;s.async=true;var to=setTimeout(function(){rej(new Error("timeout"))},12000);s.onload=function(){clearTimeout(to);window.THREE?res(window.THREE):rej(new Error("no THREE"))};s.onerror=function(){clearTimeout(to);threeP=null;rej(new Error("load"))};document.head.appendChild(s)});return threeP}
export function weakDevice(){try{var c=document.createElement("canvas");if(!(c.getContext("webgl")||c.getContext("experimental-webgl")))return "This device does not support WebGL"}catch(e){return "WebGL is not available"}
  var n=navigator,cn=n.connection||{};if(cn.saveData)return "Data saver mode is on";if(n.deviceMemory&&n.deviceMemory<=2)return "Limited device memory";if(n.hardwareConcurrency&&n.hardwareConcurrency<=2)return "Limited device processor";return ""}
var mockView=null;
export function stopMockView(){if(!mockView)return;var v=mockView;mockView=null;v.alive=false;cancelAnimationFrame(v.raf);try{v.scene.traverse(function(o){if(o.geometry)o.geometry.dispose();var ms=o.material?[].concat(o.material):[];ms.forEach(function(m){if(m.map)m.map.dispose();m.dispose()})});v.renderer.dispose();if(v.renderer.forceContextLoss)v.renderer.forceContextLoss()}catch(e){}if(v.ro)v.ro.disconnect()}
export function mockCtl(a){var v=mockView;if(!v)return;if(a==="in")v.z=Math.max(1.6,v.z-.4);if(a==="out")v.z=Math.min(5.5,v.z+.4);if(a==="reset"){v.ry=0;v.rx=0;v.z=3.2}if(a==="spin")v.auto=!v.auto}
export function mount3D(host,K,item,urls){stopMockView();host.innerHTML='<div class="mk-loading">Loading 3D model…</div>';
  return loadThree().then(function(T){return Promise.all([loadImg(urls.logo||""),loadImg(urls.design||"")]).then(function(im){
    if(!host.isConnected)return;host.innerHTML="";var w=host.clientWidth||520,h=host.clientHeight||380;
    var renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(w,h);if(T.sRGBEncoding)renderer.outputEncoding=T.sRGBEncoding;
    var cnv=renderer.domElement;cnv.setAttribute("tabindex","0");cnv.setAttribute("role","img");cnv.setAttribute("aria-label","Mockup 3D "+mockObj(item.obj).name+". Seret untuk memutar, gulir atau cubit untuk zoom, panah dan +/− di keyboard juga bisa.");host.appendChild(cnv);
    var scene=new T.Scene(),cam=new T.PerspectiveCamera(35,w/h,.1,50);cam.position.set(0,0,3.2);
    scene.add(new T.HemisphereLight(0xffffff,0x8899aa,.75));var dl=new T.DirectionalLight(0xffffff,.85);dl.position.set(2,3,4);scene.add(dl);var bl=new T.DirectionalLight(0xffffff,.35);bl.position.set(-3,1,-2);scene.add(bl);
    var obj=mockObj(item.obj).build(T,mockCtx(T,K,item,{logo:im[0],design:im[1]}));var root=new T.Group();root.add(obj);scene.add(root);
    var v={renderer:renderer,scene:scene,cam:cam,root:root,alive:true,auto:!matchMedia("(prefers-reduced-motion: reduce)").matches,ry:0,rx:0,z:3.2,raf:0};mockView=v;
    var ptrs={},last=null,pinch=0;
    cnv.addEventListener("pointerdown",function(e){cnv.setPointerCapture(e.pointerId);ptrs[e.pointerId]={x:e.clientX,y:e.clientY};v.auto=false});
    cnv.addEventListener("pointermove",function(e){var p=ptrs[e.pointerId];if(!p)return;var ids=Object.keys(ptrs);
      if(ids.length===2){var a=ptrs[ids[0]],b=ptrs[ids[1]];p.x=e.clientX;p.y=e.clientY;var d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)v.z=Math.max(1.6,Math.min(5.5,v.z*pinch/d));pinch=d;return}
      v.ry+=(e.clientX-p.x)*.012;v.rx=Math.max(-.7,Math.min(.7,v.rx+(e.clientY-p.y)*.008));p.x=e.clientX;p.y=e.clientY});
    var up=function(e){delete ptrs[e.pointerId];pinch=0};cnv.addEventListener("pointerup",up);cnv.addEventListener("pointercancel",up);
    cnv.addEventListener("wheel",function(e){e.preventDefault();v.z=Math.max(1.6,Math.min(5.5,v.z+e.deltaY*.002))},{passive:false});
    cnv.addEventListener("keydown",function(e){var k=e.key;if(k==="ArrowLeft")v.ry-=.2;else if(k==="ArrowRight")v.ry+=.2;else if(k==="ArrowUp")v.rx=Math.max(-.7,v.rx-.15);else if(k==="ArrowDown")v.rx=Math.min(.7,v.rx+.15);else if(k==="+"||k==="=")v.z=Math.max(1.6,v.z-.3);else if(k==="-")v.z=Math.min(5.5,v.z+.3);else return;e.preventDefault();v.auto=false});
    if(window.ResizeObserver){v.ro=new ResizeObserver(function(){var W=host.clientWidth,H=host.clientHeight;if(!W||!H)return;renderer.setSize(W,H);cam.aspect=W/H;cam.updateProjectionMatrix()});v.ro.observe(host)}
    var tick=function(){if(!v.alive)return;if(!cnv.isConnected){stopMockView();return}if(v.auto)v.ry+=.006;root.rotation.y+=(v.ry-root.rotation.y)*.15;root.rotation.x+=(v.rx-root.rotation.x)*.15;cam.position.z+=(v.z-cam.position.z)*.15;renderer.render(scene,cam);v.raf=requestAnimationFrame(tick)};tick();
    return v})})}

export function mockSvg(K, item, artUrl, label) {
  var o = mockObj(item.obj), base = K.col[item.color || o.def] || K.col.primary, x = { base: base, ink: inkOn(base, K), art: artUrl || "", word: K.word, lines: K.lines || [], font: K.font };
  return '<svg viewBox="0 0 200 200" role="img" aria-label="' + esc(label || ("Mockup " + o.name)) + '"><defs><filter id="lt"><feComponentTransfer><feFuncR type="linear" slope="1.12"/><feFuncG type="linear" slope="1.12"/><feFuncB type="linear" slope="1.12"/></feComponentTransfer></filter><filter id="dk"><feComponentTransfer><feFuncR type="linear" slope=".78"/><feFuncG type="linear" slope=".78"/><feFuncB type="linear" slope=".78"/></feComponentTransfer></filter></defs><ellipse cx="100" cy="192" rx="62" ry="6" fill="#000" opacity=".12"/>' + o.svg(x) + '</svg>';
}
