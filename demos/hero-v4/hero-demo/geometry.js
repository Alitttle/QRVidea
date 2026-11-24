import * as THREE from 'three';

function roundedPath(path, w, h, radius) {
  const x = -w / 2, y = -h / 2, r = Math.min(radius, w / 2, h / 2);
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function extrude(shape, depth, bevel, quality) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: quality, steps: 1,
    bevelEnabled: bevel > 0, bevelSegments: quality > 4 ? 3 : 2,
    bevelSize: bevel, bevelThickness: bevel
  });
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function plate(parent, w, h, r, depth, bevel, material, z, quality) {
  return mesh(parent, extrude(roundedPath(new THREE.Shape(), w, h, r), depth, bevel, quality), material, 0, 0, z);
}

function rim(parent, outer, inner, ro, ri, depth, bevel, material, z, quality) {
  const shape = roundedPath(new THREE.Shape(), outer, outer, ro);
  shape.holes.push(roundedPath(new THREE.Path(), inner, inner, ri));
  return mesh(parent, extrude(shape, depth, bevel, quality), material, 0, 0, z);
}

function basic(color, extra = {}) {
  return new THREE.MeshBasicMaterial({color, toneMapped: false, ...extra});
}

function paper(color) {
  return new THREE.MeshStandardMaterial({color, roughness: 0.66, metalness: 0});
}

function canvasTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A lit studio sphere baked into a matcap gives the bevels moving reflections
// without transmission buffers, shadow maps, or a separately downloaded HDRI.
function studioReflection() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(40, 0, 210, 255);
  const bands = [[0,'#203d36'],[.12,'#617971'],[.21,'#e7efdd'],[.24,'#ffffff'],
    [.29,'#c6d7c9'],[.45,'#92ae9d'],[.61,'#d3e0cf'],[.65,'#ffefc7'],
    [.69,'#ffffff'],[.73,'#c1d6c9'],[.82,'#466960'],[.93,'#88b0ab'],[1,'#d7ede4']];
  for (const [p, color] of bands) gradient.addColorStop(p, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const window = ctx.createRadialGradient(34, 84, 0, 34, 84, 67);
  window.addColorStop(0, '#ffffff');
  window.addColorStop(.53, '#ffffffb8');
  window.addColorStop(1, '#ffffff00');
  ctx.fillStyle = window;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(canvas);
}

// The clear perimeter is open behind the glass. It transmits the real CSS
// backdrop and picks up a softbox reflection along each curved bevel.
function opticalGlass(reflection) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {studioMap:{value:reflection},response:{value:0}},
    vertexShader: `
      varying vec3 surfacePoint;
      varying vec3 surfaceNormal;
      void main() {
        surfacePoint = position;
        surfaceNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 surfacePoint;
      varying vec3 surfaceNormal;
      uniform sampler2D studioMap;
      uniform float response;
      void main() {
        vec3 n = normalize(surfaceNormal);
        vec3 room = texture2D(studioMap,.5 + .485*n.xy).rgb;
        float f = pow(1.-abs(n.z),1.35);
        float band = surfacePoint.x*.72 + surfacePoint.y*.43 + n.x*.52 - n.y*.32;
        float window = exp(-6.*pow(band+.75,2.)) + .66*exp(-13.*pow(band-1.1,2.));
        float glint = exp(-170.*pow(band+.58,2.)) + .7*exp(-125.*pow(band-.98,2.));
        vec3 aqua = mix(vec3(.15,.40,.31),vec3(.49,.77,.68),room.g);
        vec3 colour = mix(aqua,room,.34+.30*f);
        colour += window*vec3(.19,.20,.17) + glint*vec3(.64,.56,.36);
        float alpha = clamp(.17 + .38*f + .23*window + .20*glint + .10*response,.1,.94);
        gl_FragColor = vec4(colour,alpha);
        #include <colorspace_fragment>
      }`
  });
}

function imagePlane(parent, image, w, h, z, qr = false) {
  const texture = new THREE.Texture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (qr) {
    // Keep each module sharp head-on. Mipmaps also keep the small angled
    // presentation stable on devices with a low pixel density.
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
  } else {
    const imageAspect = (image.naturalWidth || image.width) / (image.naturalHeight || image.height);
    const viewAspect = w / h;
    texture.repeat.set(Math.min(1, viewAspect / imageAspect), Math.min(1, imageAspect / viewAspect));
    texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
  }
  texture.needsUpdate = true;
  return mesh(parent, new THREE.PlaneGeometry(w, h), basic(0xffffff, {map: texture}), 0, 0, z);
}

function qrFace(core, image, size, z, sideMaterial) {
  imagePlane(core, image, size, size, z, true);
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  const {width,height} = canvas;
  const pixels = ctx.getImageData(0,0,width,height).data;
  const dark = (x,y) => pixels[(y*width+x)*4+1] < 120;
  // The first black run belongs to the top-left seven-module finder. Keep
  // the source image underneath; only extrude the rows of its exact matrix.
  let left = -1, top = -1;
  for (let y=0; y<height && left<0; y++) {
    for (let x=0; x<width; x++) {
      if (dark(x,y)) {left=x; top=y; break;}
    }
  }
  if (left<0) return;
  let right = left;
  while (right<width && dark(right,top)) right++;
  const pitch = (right-left)/7;
  if (pitch<1) return;
  const count = Math.round((width-2*left)/pitch);
  if (count<21 || count>177 || count%4!==1) return;
  const runs = [];
  for (let row=0; row<count; row++) {
    const y = Math.floor(top+(row+.5)*pitch);
    let start = -1;
    for (let col=0; col<=count; col++) {
      const isInk = col<count && dark(Math.floor(left+(col+.5)*pitch),y);
      if (isInk && start<0) start=col;
      if (!isInk && start>=0) {
        runs.push([start,col,row]);
        start=-1;
      }
    }
  }
  const depth = .028, unit = size*pitch/width;
  const colorAtFinder = (top*width+left)*4;
  const ink = new THREE.Color().setRGB(pixels[colorAtFinder]/255,pixels[colorAtFinder+1]/255,
    pixels[colorAtFinder+2]/255,THREE.SRGBColorSpace);
  // Box sides catch the softbox reflection; a single instanced top surface
  // keeps the encoded pattern's original colour and its quiet zone intact.
  const geometry = new THREE.BoxGeometry(1,1,1);
  geometry.clearGroups();
  geometry.addGroup(0,24,0);
  geometry.addGroup(24,6,1);
  geometry.addGroup(30,6,0);
  const blocks = new THREE.InstancedMesh(geometry,[sideMaterial,basic(ink)],runs.length);
  const transform = new THREE.Object3D();
  runs.forEach(([start,end,row],i) => {
    transform.position.set(-size/2+size*left/width+(start+end)*unit/2,
      size/2-size*top/height-(row+.5)*unit,z+depth/2+.0002);
    transform.scale.set((end-start)*unit,unit,depth);
    transform.updateMatrix();
    blocks.setMatrixAt(i,transform.matrix);
  });
  core.add(blocks);
}

function triangle(parent, points, material, z) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  shape.lineTo(...points[1]);
  shape.lineTo(...points[2]);
  shape.closePath();
  return mesh(parent, new THREE.ShapeGeometry(shape), material, 0, 0, z);
}

function line(parent, w, h, color, x, y, z) {
  return mesh(parent, new THREE.PlaneGeometry(w, h), basic(color), x, y, z);
}

function textFace(parent, text, w, h, x, y, z) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 75px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#214e3c';
  ctx.fillText(text, 5, 53);
  mesh(parent, new THREE.PlaneGeometry(w, h),
    basic(0xffffff, {map: canvasTexture(canvas), transparent: true, depthWrite: false}), x, y, z);
}

function headphones(root, {mobile, polished}) {
  const parent = new THREE.Group();
  parent.rotation.y = .26;
  root.add(parent);
  const brass = polished('#d9bd85');
  const enamel = polished('#e5eadd');
  const green = paper('#245443');
  const leather = paper('#263e34');
  const grille = paper('#142b22');
  const radial = mobile ? 24 : 40;

  // These are curved ribbons with real front-to-back width. A narrow metal
  // spine peeks out above the padded underside of the headband.
  function band(radiusX, radiusY, thickness, width, material, y) {
    const shape = new THREE.Shape();
    shape.absellipse(0,0,radiusX,radiusY,0,Math.PI,false,0);
    shape.lineTo(-radiusX+thickness,0);
    shape.absellipse(0,0,radiusX-thickness,radiusY-thickness,Math.PI,0,true,0);
    shape.closePath();
    return mesh(parent,extrude(shape,width,.022,mobile ? 14 : 28),material,0,y,-width/2);
  }
  band(.835,.754,.062,.218,brass,.145);
  band(.809,.728,.090,.26,green,.134);
  band(.76,.668,.054,.237,leather,.135);

  function stem(points,radius,material) {
    const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return mesh(parent,new THREE.TubeGeometry(curve,mobile ? 7 : 12,radius,mobile ? 6 : 9,false),material);
  }
  function earpieceLayer(cup, profile, material) {
    const geometry = new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),radial);
    geometry.rotateX(Math.PI/2);
    const layer = mesh(cup,geometry,material);
    layer.scale.x = .79;
  }
  for (const side of [-1,1]) {
    const cup = new THREE.Group();
    cup.position.set(side*.67,-.385,.014);
    cup.rotation.set(-.025,side*1.39,side*-.135,'ZYX');
    parent.add(cup);
    // A domed shell, an inset acoustic grille and a hollow cushion. The
    // opening faces the head and remains visible on the far earpiece.
    earpieceLayer(cup,[[0,-.085],[.36,-.085],[.425,-.047],[.447,.015],
      [.429,.088],[.375,.149],[.287,.19],[.13,.214],[0,.218]],enamel);
    earpieceLayer(cup,[[.185,-.105],[.182,-.203],[.20,-.267],[.262,-.302],
      [.333,-.295],[.39,-.252],[.421,-.184],[.414,-.122],[.375,-.073],
      [.276,-.075],[.185,-.105]],leather);
    earpieceLayer(cup,[[0,-.134],[.20,-.134],[.23,-.105]],grille);
    earpieceLayer(cup,[[.423,-.052],[.439,-.036],[.445,-.012]],brass);
    // The crown's slider splits into a pair of curved metal yokes at the
    // hinge, leaving the ear pads detached from one another.
    stem([[side*.803,.18,0],[side*.806,.040,0],[side*.816,-.102,0]],.050,brass);
    for (const front of [-1,1]) {
      stem([[side*.816,-.075,0],[side*.856,-.128,front*.123],
        [side*.872,-.224,front*.193],[side*.83,-.357,front*.228]],.027,brass);
    }
    if (side===-1) {
      // A recessed sound mark on the outer cap is visible at desktop scale.
      for (const [i,h] of [.088,.148,.201,.136,.074].entries()) {
        const mark = mesh(cup,new THREE.CapsuleGeometry(.010,h-.02,2,6),green,
          (i-2)*.041,.005,.219-(i-2)**2*.002);
        mark.rotation.z = -.015;
      }
    }
  }
  // Raycasts cover the negative space beneath the headband, including the
  // natural tap point in the middle. Its mesh never submits a draw call.
  const target = mesh(parent,new THREE.PlaneGeometry(1.48,1.42),basic(0xffffff),0,0,-.32);
  target.visible = false;
}

export function buildObjects(scene, {qrImage, assets, mobile, onLoad}) {
  const q = mobile ? 4 : 8;
  const matcap = studioReflection();
  function polished(color, opacity = 1) {
    return new THREE.MeshMatcapMaterial({matcap, color, transparent: opacity < 1, opacity});
  }
  const glass = opticalGlass(matcap);
  const emerald = polished('#84ac9c');
  const silver = polished('#ffffff');
  const porcelain = paper('#fffdf7');
  const ink = polished('#466354');
  const objects = {};
  for (const id of ['qr', 'video', 'photo', 'audio', 'pdf']) {
    const group = new THREE.Group();
    group.userData.id = id;
    scene.add(group);
    objects[id] = group;
  }

  const core = objects.qr;
  // Four actual concentric optical surfaces surround a matte, readable face.
  plate(core, 2.58, 2.58, .19, .20, .06, emerald, -.21, q);
  rim(core, 3.025, 2.61, .295, .18, .27, .055, glass, -.18, q);
  rim(core, 2.97, 2.94, .275, .255, .010, .007, silver, .106, q);
  plate(core, 2.58, 2.58, .17, .075, .045, basic('#fdfbf4'), .076, q);
  rim(core, 2.65, 2.57, .188, .145, .022, .012, silver, .137, q);
  qrFace(core, qrImage, 2.46, .204, ink);

  let alive = true;
  const pending = [];
  function photoSurface(parent, uri, w, h, z) {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (!alive) return;
      imagePlane(parent, image, w, h, z);
      onLoad();
    };
    image.src = uri;
    pending.push(image);
  }
  const video = objects.video;
  plate(video, 1.83, 1.21, .105, .13, .042, ink, -.10, q);
  plate(video, 1.78, 1.16, .078, .018, .016, polished('#a5c4b4'), .057, q);
  photoSurface(video, assets.videoPoster, 1.68, 1.025, .104);
  mesh(video, new THREE.CircleGeometry(.223, mobile ? 24 : 36),
    basic('#12372a', {transparent:true, opacity:.68}), 0, .012, .128);
  triangle(video, [[-.056,-.089],[.095,0],[-.056,.089]], basic('#fffdef'), .134);
  line(video, 1.40, .018, '#d8e9dd', 0, -.434, .131);
  line(video, .39, .024, '#fffaf0', -.505, -.434, .135);

  const photo = objects.photo;
  const rear = new THREE.Group();
  rear.position.set(.10,.12,-.095);
  rear.rotation.z = -.145;
  photo.add(rear);
  plate(rear, 1.49, 1.51, .034, .030, .018, paper('#c8d7c9'), 0, q);
  plate(photo, 1.51, 1.50, .031, .056, .022, porcelain, -.028, q);
  const print = new THREE.Group();
  print.position.y = .077;
  photo.add(print);
  photoSurface(print, assets.photo, 1.365, 1.19, .061);

  headphones(objects.audio,{mobile,polished});

  const pdf = objects.pdf;
  const page = new THREE.Shape();
  page.moveTo(-.595,-.78);
  page.quadraticCurveTo(-.64,-.78,-.64,-.731);
  page.lineTo(-.64,.72);
  page.quadraticCurveTo(-.64,.78,-.58,.78);
  page.lineTo(.21,.78); page.lineTo(.64,.36); page.lineTo(.64,-.73);
  page.quadraticCurveTo(.64,-.78,.595,-.78); page.closePath();
  const back = mesh(pdf, extrude(page,.035,.012,q), polished('#94af9d'), .04,-.027,-.10);
  back.rotation.z = -.055;
  mesh(pdf, extrude(page,.07,.015,q), porcelain, 0,0,-.043);
  triangle(pdf, [[.201,.771],[.628,.350],[.191,.314]], paper('#d3d5c4'), .050);
  const fold = new THREE.BufferGeometry();
  fold.setAttribute('position',new THREE.Float32BufferAttribute([
    .205,.773,.050, .220,.351,.114, .632,.354,.054
  ],3));
  fold.computeVertexNormals();
  mesh(pdf,fold,polished('#d7e1d1'));
  textFace(pdf, 'PDF', .75, .272, -.100,.012,.057);
  for (const [row, width] of [.78,.65,.47].entries()) {
    line(pdf, width,.023, '#97a899', -.39 + width / 2, -.271-row*.118,.050);
  }

  // Packed under the art rather than the whole page: one soft contact shadow
  // grounds the group without a continuous shadow-rendering pass.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'rgba(47,73,63,.22)');
  fade.addColorStop(.40,'rgba(47,73,63,.14)');
  fade.addColorStop(1,'rgba(47,73,63,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,128,128);
  const shadow = mesh(scene, new THREE.PlaneGeometry(3.4,.42),
    basic(0xffffff,{map:canvasTexture(canvas),transparent:true,depthWrite:false}), .05,-1.96,-1);
  shadow.renderOrder = -2;

  const orbit = new THREE.Group();
  orbit.position.z = -.70;
  orbit.rotation.z = .22;
  scene.add(orbit);
  const track = new THREE.LineBasicMaterial({color:'#90ac99',transparent:true,opacity:.44});
  for (const [start,end] of [[.15,2.71],[3.26,5.80]]) {
    const points = [];
    for (let i = 0; i <= 48; i++) {
      const angle = THREE.MathUtils.lerp(start,end,i/48);
      points.push(new THREE.Vector3(2.78*Math.cos(angle),1.04*Math.sin(angle),0));
    }
    orbit.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),track));
  }
  return {objects, shadow, orbit, glass, cancelLoads() {
    alive = false;
    for (const image of pending) image.onload = null;
  }};
}
