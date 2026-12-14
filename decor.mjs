import * as THREE from 'three';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { Reflector } from './vendor/Reflector.js';

// Textura a partir de un lienzo ya dibujado, guardando los píxeles en memoria propia. No se usa
// CanvasTexture porque Chrome en Android vacía los lienzos 2D de una página que pasa a segundo
// plano; si después hay que volver a subir la textura a la gráfica, saldría negra (y con ella
// todas las telas). Las filas se guardan invertidas: equivale al `flipY` de una textura de lienzo.
export function bakeTexture(canvas) {
  const { width, height } = canvas,
    src = canvas.getContext('2d').getImageData(0, 0, width, height).data,
    data = new Uint8Array(src.length);
  for (let y = 0; y < height; y++)
    data.set(src.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Propuesta de muebles, en metros y en las mismas coordenadas que app.js.
// Orden del archivo: materiales y piezas auxiliares · salón · dormitorio 1 · dormitorio 2 · cocina · baño.
// Son piezas conceptuales para probar la distribución, no productos elegidos.
// `layout`: 'daily', 'tv', 'lounge', 'tvfull', 'guests' o 'bed' (lista LAYOUTS en app.js).
function weaveTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    ctx.fillStyle = i % 8 ? '#b5b5b5' : '#949494';
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillStyle = i % 8 ? '#999999' : '#c2c2c2';
    ctx.fillRect(0, i, 256, 1);
  }
  const t = bakeTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 7);
  return t;
}
const weave = weaveTexture();
// Veta de roble dibujada a partir de las fotos de producto (primer plano del tablero de la
// TONSTAD): veta recta y muy fina, de poco contraste, con un dibujo ancho y suave por encima y
// poros cortos algo más oscuros. Textura de 1 m × 1 m; la veta corre a lo largo de V (vertical
// en el lienzo) salvo con `alongU`.
//  · `figure`: fuerza del dibujo ancho (bandas suaves de tono).
//  · `contrast`: fuerza de la veta fina y de los poros.
function oakTexture({ figure = 1, contrast = 1, alongU = false, seed = 5 } = {}) {
  const N = 1024,
    c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  let s = seed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(0, 0, N, N);
  // Dibujo ancho: bandas difusas a lo largo de la veta, un poco más claras o más tostadas.
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N,
      w = 30 + rnd() * 110,
      g = ctx.createLinearGradient(x - w, 0, x + w, 0),
      tone = rnd() > 0.5 ? '255,252,244' : '196,160,112',
      a = (0.1 + rnd() * 0.16) * figure;
    g.addColorStop(0, `rgba(${tone},0)`);
    g.addColorStop(0.5, `rgba(${tone},${a})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - w, 0, 2 * w, N);
  }
  // Veta fina: muchísimas líneas delgadas, casi rectas; la ondulación es periódica en V.
  for (let i = 0; i < 2600; i++) {
    const x0 = rnd() * N,
      amp = rnd() * 2.2,
      phase = rnd() * 6.283,
      dark = rnd() > 0.4;
    ctx.strokeStyle = dark
      ? `rgba(150,108,62,${(0.03 + rnd() * 0.08) * contrast})`
      : `rgba(255,251,240,${0.05 + rnd() * 0.12})`;
    ctx.lineWidth = 0.5 + rnd() * 0.9;
    ctx.beginPath();
    for (let y = 0; y <= N; y += 32) {
      const x = x0 + amp * Math.sin(phase + (y / N) * 6.283);
      if (y) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  // Poros del roble: trazos cortos alineados con la veta.
  for (let i = 0; i < 7000 * contrast; i++) {
    const x = rnd() * N,
      y = rnd() * N,
      len = 3 + rnd() * 11;
    ctx.strokeStyle = `rgba(128,90,48,${0.08 + rnd() * 0.16})`;
    ctx.lineWidth = 0.6 + rnd() * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
  const t = bakeTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (alongU) {
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI / 2;
  }
  return t;
}
// TONSTAD: chapa de roble. La veta va a lo largo del tablero (el lado de 80 → 120 cm), a lo
// largo de cada faldón y a lo alto de las patas, como en las fotos. Una textura por tipo de
// pieza, porque cada geometría reparte sus coordenadas de forma distinta.
// (La losa del tablero reparte sus coordenadas con U a lo largo, de ahí `alongU`.)
const oakTop = oakTexture({ seed: 5, figure: 0.7, contrast: 0.8, alongU: true }),
  oakLeg = oakTexture({ seed: 9, figure: 0.6 }),
  oakApron = oakTexture({ seed: 13, figure: 0.8, alongU: true });
oakLeg.repeat.set(0.16, 0.75);
oakApron.repeat.set(0.08, 0.7);
// BISSA: lámina efecto roble, más pálida, con veta horizontal y bandas de tono en los frentes.
const foilFront = oakTexture({ seed: 21, figure: 1.3, contrast: 0.6, alongU: true }),
  foilBody = oakTexture({ seed: 27, figure: 0.8, contrast: 0.6 });
foilFront.repeat.set(0.4, 0.45);
foilBody.repeat.set(0.3, 0.9);
// Tela de espiga fina (como la Tibbleby de las sillas VIHALS): columnas estrechas de trazos en
// diagonal que cambian de sentido, con un jaspeado por encima. Vale de color y de relieve.
const herringbone = (() => {
  const N = 256,
    c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, 0, N, N);
  let seed = 31;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const col = 16;
  ctx.lineWidth = 2.2;
  for (let k = 0; k < N / col; k++)
    for (let y = -col; y < N + col; y += 6) {
      ctx.strokeStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '120,120,120'},${0.35 + rnd() * 0.3})`;
      ctx.beginPath();
      ctx.moveTo(k * col, y + (k % 2 ? col : 0));
      ctx.lineTo((k + 1) * col, y + (k % 2 ? 0 : col));
      ctx.stroke();
    }
  const t = bakeTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  t.anisotropy = 8;
  return t;
})();
// Tejido jaspeado: ruido fino claro/oscuro, para que el gris del sofá no se vea plano.
const melange = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d'),
    im = ctx.createImageData(256, 256);
  let seed = 77;
  for (let i = 0; i < im.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 222 + (seed % 34);
    im.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(im, 0, 0);
  ctx.globalAlpha = 0.1;
  for (let i = 0; i < 256; i += 3) {
    ctx.fillStyle = i % 6 ? '#ffffff' : '#8c8c8c';
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
  }
  const t = bakeTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
})();
const grain = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#999999';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 160; i++) {
    const x = i * 1.67;
    ctx.strokeStyle = `rgba(30,30,30,${0.08 + 0.06 * Math.sin(i * 2.3)})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 7, 160, x - Math.cos(i) * 6, 350, x, 512);
    ctx.stroke();
  }
  const t = bakeTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
})();
const shadowTexture = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 15, 64, 64, 64);
  g.addColorStop(0, 'rgba(35,24,14,.27)');
  g.addColorStop(0.65, 'rgba(35,24,14,.14)');
  g.addColorStop(1, 'rgba(35,24,14,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return bakeTexture(c);
})();
// `register(spec)`: da de alta una pieza que se abre al pulsarla (ver «Piezas que se abren» en app.js).
export function furnish(parent, mats, layouts = {}, register = () => {}) {
  const layout = layouts.living || 'daily',
    bed1Layout = layouts.bed1 || 'work';
  // Las estancias se amueblaron sobre el modelo anterior a las medidas del 02/12/2026. Al medir,
  // el salón quedó 24,5 cm más a la izquierda y el dormitorio 2, 8,5 cm más a la derecha: `at`
  // hace que lo que se dibuje a continuación (y sus obstáculos) vaya desplazado esa distancia.
  const root = parent,
    register0 = register;
  const at = (dx, dz) => {
    parent = root;
    register = register0;
    if (!dx && !dz) return;
    parent = new THREE.Group();
    parent.position.set(dx, 0, dz);
    root.add(parent);
    const move = (r) => r && [r[0] + dx, r[1] + dz, r[2] + dx, r[3] + dz];
    register = (spec) => {
      if (typeof spec.obstacle === 'function') {
        const original = spec.obstacle;
        spec.obstacle = (open) => move(original(open));
      } else if (spec.obstacle) spec.obstacle = move(spec.obstacle);
      if (spec.doorway) spec.doorway = move(spec.doorway);
      return register0(spec);
    };
  };
  const fabric = (color) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.96,
      bumpMap: weave,
      bumpScale: 0.006,
      sheen: 1,
      sheenRoughness: 0.85,
      sheenColor: 0xf4e8d9,
    });
  Object.assign(mats, {
    upholstery: fabric('#c9c0ae'),
    cream: fabric('#f3ece0'),
    // Acentos de la casa (japandi + mediterráneo): terracota suave y verde grisáceo, como la cocina.
    ochre: fabric('#b0714f'),
    moss: fabric('#8e9a8a'),
    linenRaw: fabric('#d8ccb8'),
    jute: fabric('#c2a57b'),
    rattan: new THREE.MeshStandardMaterial({ color: '#c49a64', roughness: 0.85, bumpMap: weave, bumpScale: 0.01, side: THREE.DoubleSide }),
    bamboo: new THREE.MeshStandardMaterial({ color: '#cfae7c', roughness: 0.55 }),
    rug: fabric('#d1c0a2'),
    walnut: new THREE.MeshStandardMaterial({
      color: '#805e40',
      roughness: 0.6,
      bumpMap: grain,
      bumpScale: 0.004,
    }),
    porcelain: new THREE.MeshStandardMaterial({ color: '#e5dbcd', roughness: 0.3 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#4c6844', roughness: 0.72, side: THREE.DoubleSide }),
    leafLight: new THREE.MeshStandardMaterial({ color: '#819568', roughness: 0.75, side: THREE.DoubleSide }),
    terracotta: new THREE.MeshStandardMaterial({ color: '#a76e51', roughness: 0.96 }),
    soil: new THREE.MeshStandardMaterial({ color: '#342c24', roughness: 1 }),
    brass: new THREE.MeshStandardMaterial({ color: '#9d8559', metalness: 0.72, roughness: 0.38 }),
    paper: new THREE.MeshStandardMaterial({ color: '#e9e0ce', roughness: 1 }),
    accent: new THREE.MeshStandardMaterial({ color: '#c0966f', roughness: 0.95 }),
    contact: new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  });
  // Cada malla recuerda a qué producto de la lista de la compra pertenece (para el clic en 3D).
  let product = null;
  const tag = (id) => {
    product = id;
  };
  const add = (geo, mat, x, y, z, solid = true, to = parent) => {
    const o = new THREE.Mesh(geo, mat);
    if (product) o.userData.product = product;
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    o.userData.nonSolid = !solid;
    to.add(o);
    return o;
  };
  const soft = (x, y, z, w, h, d, mat, r = 0.035, solid = true, to = parent) =>
    add(
      new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)),
      mat,
      x,
      y,
      z,
      solid,
      to,
    );
  // Cojín mullido: superelipsoide. w × d en planta y grosor t (en y). `e2` bajo = planta más
  // cuadrada; `e1` alto = canto más afilado, como una almohada; `e1` bajo = canto lleno, de asiento.
  // Lleva una costura perimetral fina, que es lo que hace que se lea como tela cosida.
  const SEAT = { e1: 0.38, e2: 0.17, solid: true },
    BACK = { e1: 0.72, e2: 0.27, solid: false };
  // Opciones de forma: `taper` ensancha el lado −z y estrecha el +z (asientos y respaldos en
  // trapecio); `bend` curva la pieza a lo ancho (respaldo envolvente); `seamAt` sube o baja la
  // costura (−1 … 1 del medio grosor) y `seam: false` la quita.
  const cushion = (
    x,
    y,
    z,
    w,
    d,
    t,
    mat,
    {
      e1 = 0.6,
      e2 = 0.25,
      solid = false,
      taper = 0,
      bend = 0,
      seam = true,
      seamAt = 0,
      seamMat = mats.seam,
    } = {},
    to = parent,
  ) => {
    const deform = (px, py, pz) => {
      const qx = px * (1 - (taper * pz) / (d / 2));
      return [qx, py - bend * (qx / (w / 2)) ** 2, pz];
    };
    const U = 22,
      V = 48,
      sp = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e),
      pos = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= U; i++) {
      const u = -Math.PI / 2 + (Math.PI * i) / U,
        cu = sp(Math.cos(u), e1),
        su = sp(Math.sin(u), e1);
      for (let j = 0; j < V; j++) {
        const v = -Math.PI + (2 * Math.PI * j) / V,
          px = (w / 2) * cu * sp(Math.cos(v), e2),
          pz = (d / 2) * cu * sp(Math.sin(v), e2);
        pos.push(...deform(px, (t / 2) * su, pz));
        // El grosor entra en las dos coordenadas para que la tela no se estire en los cantos.
        const h = (t / 2) * su * 2.2;
        uv.push(px * 2.2 + 0.5 + h, pz * 2.2 + 0.5 + h);
      }
    }
    for (let i = 0; i < U; i++)
      for (let j = 0; j < V; j++) {
        const a = i * V + j,
          b = i * V + ((j + 1) % V),
          c = (i + 1) * V + j,
          e = (i + 1) * V + ((j + 1) % V);
        idx.push(a, c, b, b, c, e);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = add(geo, mat, x, y, z, solid, to);
    if (seam) {
      const sinU = Math.sign(seamAt) * Math.pow(Math.abs(seamAt), 1 / e1),
        cu = Math.pow(Math.sqrt(Math.max(0, 1 - sinU * sinU)), e1) * 1.004,
        ring = [];
      for (let j = 0; j < 72; j++) {
        const v = (2 * Math.PI * j) / 72;
        ring.push(
          new THREE.Vector3(
            ...deform(
              (w / 2) * cu * sp(Math.cos(v), e2),
              (t / 2) * seamAt,
              (d / 2) * cu * sp(Math.sin(v), e2),
            ),
          ),
        );
      }
      const line = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 96, 0.0035, 5, true),
        seamMat,
      );
      line.userData.nonSolid = true;
      mesh.add(line);
    }
    return mesh;
  };
  // Losa con contorno redondeado (asientos, respaldos, tableros): w × d en planta, radio r, grosor t.
  const slab = (x, y, z, w, d, r, t, mat, solid = true, to = parent) => {
    const bevel = Math.min(0.012, t / 3),
      hw = w / 2 - bevel,
      hd = d / 2 - bevel,
      rr = Math.min(r, hw, hd),
      shape = new THREE.Shape();
    shape.moveTo(-hw + rr, -hd);
    shape.lineTo(hw - rr, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + rr);
    shape.lineTo(hw, hd - rr);
    shape.quadraticCurveTo(hw, hd, hw - rr, hd);
    shape.lineTo(-hw + rr, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - rr);
    shape.lineTo(-hw, -hd + rr);
    shape.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: t - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 10,
    });
    geo.translate(0, 0, -(t - 2 * bevel) / 2);
    geo.rotateX(-Math.PI / 2);
    return add(geo, mat, x, y, z, solid, to);
  };
  const cyl = (x, y, z, rt, rb, h, mat, solid = true, to = parent) =>
    add(new THREE.CylinderGeometry(rt, rb, h, 40), mat, x, y, z, solid, to);
  const ball = (x, y, z, w, h, d, mat, solid = false, to = parent) => {
    const m = add(new THREE.SphereGeometry(1, 32, 20), mat, x, y, z, solid, to);
    m.scale.set(w, h, d);
    return m;
  };
  const contact = (x, z, w, d, to = parent) => {
    const o = add(new THREE.PlaneGeometry(w, d), mats.contact, x, 0.008, z, false, to);
    o.rotation.x = -Math.PI / 2;
    o.castShadow = false;
    delete o.userData.product;
  };
  const rod = (a, b, r, mat, to = parent) => {
    const av = new THREE.Vector3(...a),
      bv = new THREE.Vector3(...b),
      o = add(new THREE.CylinderGeometry(r, r, av.distanceTo(bv), 12), mat, 0, 0, 0, false, to);
    o.position.copy(av).add(bv).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bv.sub(av).normalize());
    return o;
  };
  function vase(x, y, z, h, mat = mats.porcelain) {
    const pts = [
      [0.0, 0],
      [0.07, 0],
      [0.092, 0.05],
      [0.1, 0.13],
      [0.055, 0.23],
      [0.045, 0.28],
    ].map(([r, v]) => new THREE.Vector2((r * h) / 0.28, (v * h) / 0.28));
    return add(new THREE.LatheGeometry(pts, 40), mat, x, y, z, false);
  }
  function plant(x, z, h = 0.85, baseY = 0) {
    const r = h * 0.16;
    cyl(x, baseY + r * 0.65, z, r, r * 0.78, r * 1.3, mats.terracotta, baseY === 0);
    cyl(x, baseY + r * 1.3, z, r * 0.92, r * 0.92, 0.008, mats.soil, false);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        tip = new THREE.Vector3(
          x + Math.cos(a) * h * 0.24,
          baseY + h * (0.55 + (i % 4) * 0.11),
          z + Math.sin(a) * h * 0.24,
        );
      rod([x, baseY + r, z], tip.toArray(), 0.006, mats.leaf);
      const leaf = ball(
        tip.x,
        tip.y,
        tip.z,
        0.045 * h,
        0.18 * h,
        0.012 * h,
        i % 2 ? mats.leaf : mats.leafLight,
      );
      leaf.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.7);
    }
  }
  // Taza: cuerpo, café y un asa en D pegada al costado. El asa es medio aro vertical cuyo plano
  // pasa por el eje de la taza (antes era un aro entero girado 90°, de canto contra la taza).
  function mug(x, y, z, to = parent) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = (x * 7 + z * 3) % (Math.PI * 2); // cada taza con el asa hacia un lado distinto
    to.add(g);
    cyl(0, 0.045, 0, 0.035, 0.03, 0.09, mats.porcelain, false, g);
    const handle = add(
      new THREE.TorusGeometry(0.024, 0.0055, 10, 20, Math.PI),
      mats.porcelain,
      0.031,
      0.047,
      0,
      false,
      g,
    );
    handle.rotation.z = -Math.PI / 2;
    handle.scale.y = 1.15;
    // Café: un disco oscuro justo por encima de la tapa del cilindro, dejando ver el borde.
    cyl(0, 0.0906, 0, 0.0305, 0.0305, 0.002, mats.walnut, false, g);
  }
  function books(x, y, z, count = 4, to = parent) {
    for (let i = 0; i < count; i++) {
      const o = soft(
        x + (i - count / 2) * 0.035,
        y + 0.11,
        z,
        0.027,
        0.22 - (i % 3) * 0.018,
        0.13,
        [mats.moss, mats.ochre, mats.paper, mats.accent][i % 4],
        0.002,
        false,
        to,
      );
      o.rotation.z = i === 0 ? -0.1 : 0;
    }
  }
  function art(x, y, z, w, h, rot = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rot;
    parent.add(g);
    soft(0, 0, 0, w, h, 0.027, mats.walnut, 0.006, false, g);
    soft(0, 0, 0.019, w - 0.035, h - 0.035, 0.006, mats.paper, 0.001, false, g);
    const disc = add(
      new THREE.CircleGeometry(w * 0.2, 48),
      mats.accent,
      -w * 0.14,
      h * 0.13,
      0.024,
      false,
      g,
    );
    const arch = add(
      new THREE.CircleGeometry(w * 0.26, 48, 0, Math.PI),
      mats.moss,
      w * 0.08,
      -h * 0.2,
      0.026,
      false,
      g,
    );
    arch.rotation.z = -0.2;
    rod([-w * 0.25, -h * 0.22, 0.028], [w * 0.25, h * 0.26, 0.028], 0.003, mats.brass, g);
  }
  function curtain(x, z, width, height = 2.32) {
    const g = new THREE.PlaneGeometry(width, height, 24, 32),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i),
        py = p.getY(i);
      p.setZ(i, 0.015 * Math.sin((px / width) * Math.PI * 6 + py * 0.35) + 0.003 * Math.cos(py * 5));
      p.setY(i, py + 0.005 * Math.cos(px * 40));
    }
    g.computeVertexNormals();
    const cloth = mats.cream;
    const o = add(g, cloth, x, 2.37 - height / 2, z, false);
    o.material.side = THREE.DoubleSide;
    o.castShadow = false;
    o.userData.ceilingHung = true; // se oculta en maqueta: cuelga de una barra que el corte elimina
    return o;
  }
  at(-0.245, 0);
  // ── Salón, con los muebles reales elegidos (medidas de las fichas de producto, 16/11/2026) ──
  // Lista con enlaces y precios: README.md y panel lateral del visor.
  // Aquí solo se dibuja lo que está en esa lista: sin cuadros ni adornos inventados.
  // Reparto: la franja z 3,84–4,65 queda libre (paso entre dormitorios, cocina y baño).
  // Sofá cama en la pared del baño; tele y mesa en la pared de enfrente.
  // Disposiciones: 'daily', 'tv', 'lounge', 'tvfull', 'guests', 'bed' (lista LAYOUTS en app.js).
  const guests = layout === 'guests' || layout === 'alvinv' || layout === 'nalinv',
    bed = layout === 'bed',
    tvFull = layout === 'tvfull',
    lounge = layout === 'lounge',
    tv = layout === 'tv' || tvFull,
    // Idea que dibujó el comprador sobre el plano (05/12/2026), con muebles que caben: tele en la
    // misma pared, sofá exento frente a ella con el respaldo contra la mesa, que va en la pared
    // del baño con una silla en cada extremo. Se pasa por delante de la tele. Sin divisor (cerraría
    // ese paso) y sin mueble alto en la entrada (taparía el cuadro eléctrico).
    // El sofá es el sofá cama IKEA ÄLVDALEN de 3 plazas: 194 × 82 cm, sin brazos, y abierto solo
    // llega a 135 cm de fondo. Respaldo en x 3,635 del piso; de z 4,55 a 6,49.
    //  · 'exento': a diario. Delante de la tele quedan 1,10 m.
    //  · 'exentobed': de noche, cama de 135 × 194 abierta hacia la tele; quedan 57 cm de paso.
    //  · 'exentoinv': con invitados. El sofá se gira hacia la mesa y hace de banco, la mesa se
    //    extiende a 120 y se separa 55 cm de la pared: cinco sitios. Quedan 56 cm delante de la tele.
    //  · 'exentopaso': el dibujo al pie de la letra, con 70 cm de paso entre el sofá y la mesa:
    //    el sofá queda a 40 cm de la pared de la tele. Solo para verlo.
    islandGuests = layout === 'exentoinv',
    islandBed = layout === 'exentobed',
    islandPaso = layout === 'exentopaso',
    island = layout === 'exento' || islandGuests || islandBed || islandPaso,
    islandZ = 5.52,
    // El mismo ÄLVDALEN en la distribución de siempre, contra la pared del baño ('alv' a diario,
    // 'alvinv' con invitados, 'alvbed' de noche): al tener 23 cm menos de fondo, con invitados
    // quedan 57 cm detrás de las sillas y, abierto, 58 cm hasta la mesa.
    alvGuests = layout === 'alvinv',
    alvBed = layout === 'alvbed',
    // 'alvtv': tele con invitados, con los dos pufs de asiento en el rincón de la ventana.
    alvTv = layout === 'alvtv',
    alvWall = layout === 'alv' || alvGuests || alvBed || alvTv,
    // Prueba del 08/12/2026 (idea del comprador): sofá cama con chaise JYSK TEGLHUSE y, en vez de
    // la mesa bajo la tele, una mesa de centro elevable y extensible Voleró Ulisse con ruedas
    // delante del sofá. 'tg' a diario (mesa pequeña baja), 'tgcena' subida para comer dos viendo
    // la tele, 'tginv' abierta con invitados, 'tgmed' y 'tgmedinv' lo mismo con la mesa mediana,
    // 'tgbed' con la cama abierta.
    // 'tm…' (08/12/2026, tarde): lo mismo girado. El sofá va en la pared de la toma de la tele,
    // con la chaise en el extremo de la entrada, y la tele en la pared del baño (necesita un
    // enchufe nuevo en esa pared). Ni la cama abierta ni la mesa abierta tocan la puerta de entrada.
    tm = layout.startsWith('tm'),
    tg = layout.startsWith('tg'),
    // 'tr…' (08/12/2026, noche): la tele se queda en la pared de la toma (sin obra eléctrica).
    // Sofá cama recto de apertura italiana (Shiito TARANCÓN/FREE/ITALO, ~200 × 96–100) en la pared del baño,
    // un banco baúl de almacenaje y la mesa Ulisse Mediano. La cama se abre hacia la tele por el centro
    // del sofá y no llega a la puerta; con invitados se come por tres lados de la mesa y el lado de la tele queda de paso.
    tr = layout.startsWith('tr'),
    // 'ea…' (10/12/2026): Prueba E — IKEA ÄLVDALEN recto (194 × 82, abierto 135) + mesa elevable
    // Voleró Ulisse Mediano (110 × 60 → 110 × 120) + banco baúl tapizado HOMCOM 61 L (101 × 38,5 × 44,5)
    // + silla plegable FRÖSVI. Puerta 90° libre y pasos holgados en las cuatro situaciones.
    ea = layout.startsWith('ea'),
    // 'va…' (10/12/2026): Salón definitivo decidido — IKEA SALTSJÖBADEN Blekinge blanco (185 × 105 × 100,
    // brazos rectos de 13 cm → 161 cm libres entre brazos para 3 personas, asiento a 46 cm con muelles
    // ensacados, cama king 161 × 198 en ~208 cm de fondo, funda lavable, 699 €) + mesa elevable/extensible
    // Voleró Ulisse Mediano Roble claro (110 × 60 → 110 × 120) + banco baúl tapizado HOMCOM 61 L beige
    // (101 × 38,5 × 44,5) + silla plegable acolchada IKEA FRÖSVI.
    va = layout.startsWith('va'),
    vaTv = layout === 'vatv',
    ch = tg || tm || tr || ea || va,
    tgBed = layout === 'tgbed' || layout === 'tmbed' || layout === 'trbed' || layout === 'eabed' || layout === 'vabed',
    tgMed = layout === 'tgmed' || layout === 'tgmedinv' || tm || tr || ea || va,
    tgOpen = layout === 'tginv' || layout === 'tgmedinv' || layout === 'tminv' || layout === 'trinv' || layout === 'eainv' || layout === 'vainv',
    tgMeal = layout === 'tgcena' || layout === 'tmcena' || layout === 'trcena' || layout === 'eacena' || layout === 'vacena',
    // Sofá cama de arrastre Nalui Nest 3 en beige (211 × 86 × 88), el primero que se eligió, en la
    // distribución de siempre: 'nal' a diario, 'nallounge' con el arrastre sacado y el respaldo
    // puesto, 'naltv' tele con invitados, 'nalinv' comida con invitados y 'nalbed' de noche.
    nalGuests = layout === 'nalinv',
    nalBed = layout === 'nalbed',
    nalLounge = layout === 'nallounge',
    nalTv = layout === 'naltv',
    // Comer viendo la tele (07/12/2026): en la mesa bajo la tele no se puede (se está de lado, a
    // 30 cm de la pared, con la pantalla sobre el hombro). La mesa cerrada se arrima al sofá, que
    // hace de banco, y las sillas se quedan en la pared. 'cenatele' con el SALTSJÖBADEN y
    // 'nalcena' con el Nalui.
    nalMeal = layout === 'nalcena',
    mealTv = layout === 'cenatele' || nalMeal,
    nal = layout === 'nal' || nalGuests || nalBed || nalLounge || nalTv || nalMeal,
    // Frente del sofá cerrado en cada caso (x del piso).
    front = va ? 3.53 : tr ? 3.6 : tm ? 2.75 : tg ? 3.74 : alvWall || ea ? 3.76 : nal ? 3.74 : 3.555;
  // Colores calibrados: se ajustaron hasta que, con la luz de la maqueta, el color en pantalla
  // coincide con el color dominante de la foto de cada producto (16/11/2026).
  Object.assign(mats, {
    sofaGrey: Object.assign(fabric('#cbcecf'), { map: melange, bumpScale: 0.004 }),
    sofaGreyDark: fabric('#b4b7b5'),
    seam: new THREE.MeshStandardMaterial({ color: '#a9acaa', roughness: 1 }),
    sage: Object.assign(fabric('#8f9c8a'), { map: herringbone, bumpMap: herringbone, bumpScale: 0.004 }),
    sageSeam: new THREE.MeshStandardMaterial({ color: '#6f7b6a', roughness: 1 }),
    sageSteel: new THREE.MeshStandardMaterial({ color: '#9ba08e', roughness: 0.6 }),
    beigeWeave: Object.assign(fabric('#fffffa'), { map: melange, bumpScale: 0.009 }),
    beech: new THREE.MeshStandardMaterial({
      color: '#dcc097',
      roughness: 0.6,
      bumpMap: grain,
      bumpScale: 0.002,
    }),
    oak: new THREE.MeshStandardMaterial({ color: '#e9cfa6', roughness: 0.5, map: oakTop }),
    oakLeg: new THREE.MeshStandardMaterial({ color: '#e9cfa6', roughness: 0.5, map: oakLeg }),
    oakApron: new THREE.MeshStandardMaterial({ color: '#e9cfa6', roughness: 0.5, map: oakApron }),
    oakFoil: new THREE.MeshStandardMaterial({ color: '#f8edde', roughness: 0.6, map: foilBody }),
    oakFoilFront: new THREE.MeshStandardMaterial({ color: '#f8edde', roughness: 0.6, map: foilFront }),
    tvBody: new THREE.MeshStandardMaterial({ color: '#4c4f52', roughness: 0.5, metalness: 0.4 }),
    tvScreen: new THREE.MeshStandardMaterial({ color: '#0d0f10', roughness: 0.18, metalness: 0.2 }),
  });
  // Silla genérica del escritorio del dormitorio 2 (no es un producto elegido).
  function diningChair(x, z, rot = 0) {
    tag(null);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    parent.add(g);
    soft(0, 0.46, 0, 0.46, 0.07, 0.44, mats.moss, 0.035, true, g);
    soft(0, 0.74, 0.2, 0.46, 0.48, 0.065, mats.moss, 0.03, true, g);
    for (const dx of [-0.17, 0.17])
      for (const dz of [-0.16, 0.16]) rod([dx, 0.43, dz], [dx, 0.02, dz + 0.025], 0.016, mats.walnut, g);
  }
  // IKEA BERGMUND, efecto roble / Hallarp beige: 52 × 59 × 95 cm, asiento a 51 (52 × 41).
  // Asiento y respaldo alto tapizados (con apoyo lumbar) y cuatro patas de madera; las traseras
  // suben abiertas hacia atrás. Mira a −z con rot = 0 (respaldo en +z). Conserva el nombre
  // vihalsChair porque se llama desde todas las disposiciones del salón.
  function vihalsChair(x, z, rot = 0, id = 'chair') {
    tag(id);
    const g = new THREE.Group();
    g.userData.seat = { kind: 'chair' };
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    parent.add(g);
    const fab = mats.bergmund || (mats.bergmund = fabric('#d6c9b2'));
    soft(0, 0.465, -0.02, 0.5, 0.09, 0.44, fab, 0.04, true, g);
    const back = soft(0, 0.73, 0.215, 0.48, 0.46, 0.075, fab, 0.035, true, g);
    back.rotation.x = -0.12;
    for (const sx of [-0.21, 0.21]) {
      rod([sx, 0.42, -0.2], [sx * 1.05, 0.005, -0.23], 0.016, mats.oakLeg, g);
      rod([sx, 0.42, 0.17], [sx * 1.05, 0.005, 0.25], 0.016, mats.oakLeg, g);
    }
  }
  // IKEA FÖRLUNDA con almacenaje, beige: Ø44 × 41 cm. Tambor tapizado con tapa acolchada,
  // elevado sobre cuatro patas planas de haya que abrazan el lateral.
  // Son apilables (ficha de IKEA): las patas del de arriba bajan por fuera del tambor del de
  // abajo. `y0` levanta el puf para dibujarlo apilado; la altura de la pila es estimada.
  function pouf(x, z, y0 = 0) {
    tag('pouf');
    cyl(x, y0 + 0.24, z, 0.205, 0.205, 0.26, mats.beigeWeave);
    cushion(x, y0 + 0.385, z, 0.43, 0.43, 0.09, mats.beigeWeave, { e1: 0.5, e2: 1 });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2 + (y0 ? Math.PI / 4 : 0);
      const leg = soft(
        x + Math.cos(a) * 0.205,
        y0 + 0.15,
        z + Math.sin(a) * 0.205,
        0.035,
        0.3,
        0.07,
        mats.beech,
        0.016,
        false,
      );
      leg.rotation.y = -a;
    }
  }
  // IKEA TONSTAD, chapa de roble: 70 cm de ancho, 80 → 120 cm de largo, 75 de alto. Patas
  // redondas siempre en las esquinas y faldón liso de 8 cm (65 cm libres debajo).
  // `alongZ`: el largo va en z; el ancho de 70 siempre en x.
  function table(x, z, length) {
    tag('table');
    slab(x, 0.74, z, 0.7, length, 0.03, 0.022, mats.oak);
    soft(x, 0.69, z, 0.6, 0.08, length - 0.1, mats.oakApron, 0.006, false);
    for (const dx of [-0.32, 0.32])
      for (const dz of [-length / 2 + 0.03, length / 2 - 0.03])
        cyl(x + dx, 0.365, z + dz, 0.025, 0.025, 0.73, mats.oakLeg);
  }
  const setting = (x, z, mugX, mugZ) => {
    tag(null);
    cyl(x, 0.757, z, 0.12, 0.12, 0.012, mats.porcelain, false);
    mug(x + mugX, 0.751, z + mugZ);
  };

  // Sofá cama IKEA SALTSJÖBADEN, Vittangi beige claro: 185 × 105 cm, asiento a 46 (161 de ancho),
  // brazos de 13 cm (64 de alto) y respaldo a 100 con cojines. Cama de 161 × 198 que se despliega
  // hacia delante. Va desde el borde del paso (z 4,66) hacia la ventana: quedan ≈ 72 cm libres en
  // el rincón de la ventana para la lámpara de pie. `sofaZ` sigue siendo el centro de tele y mesa.
  const sofaZ = 5.715,
    sC = 4.66 + 0.925,
    open = bed;
  mats.sofaBeige = mats.sofaBeige || Object.assign(fabric('#e7dfd1'), { map: melange, bumpScale: 0.006 });
  const livingRoot = parent;
  // Sofá cama IKEA ÄLVDALEN de 3 plazas, Knisa beige grisáceo: 194 × 82 × 81 cm, sin brazos,
  // asiento a 42, arcón bajo el asiento y patas negras de 10 cm. Abierto, 135 cm de fondo (cama de
  // 135 × 194, se duerme a lo largo). En local, x va del respaldo (0) al frente y z a lo largo.
  // `backX`: plano del respaldo; `faceRight`: mira a +x (si no, a −x); `open`: cama abierta.
  const alvdalen = ({ backX, zc, faceRight = false, open: opened = false, loose = true }) => {
    const g = new THREE.Group(),
      greige = mats.sofaGreige || (mats.sofaGreige = Object.assign(fabric('#cfc8bb'), { map: melange, bumpScale: 0.006 }));
    g.position.set(backX, 0, zc);
    if (!faceRight) g.rotation.y = Math.PI;
    parent.add(g);
    tag('sofa3');
    const depth = opened ? 1.35 : 0.82;
    soft(0.43, 0.2, 0, 0.74, 0.2, 1.9, greige, 0.02, true, g);
    soft(0.065, 0.425, 0, 0.13, 0.65, 1.94, greige, 0.03, true, g);
    for (const lx2 of [0.1, 0.74])
      for (const lz2 of [-0.87, 0, 0.87]) cyl(lx2, 0.05, lz2, 0.02, 0.016, 0.1, mats.dark, false, g);
    if (opened) {
      soft(1.08, 0.2, 0, 0.5, 0.2, 1.9, greige, 0.02, true, g);
      for (const lz2 of [-0.87, 0.87]) cyl(1.28, 0.05, lz2, 0.02, 0.016, 0.1, mats.dark, false, g);
      soft(0.74, 0.36, 0, 1.22, 0.12, 1.94, greige, 0.03, true, g);
      const duvet = cushion(0.78, 0.47, 0.12, 1.5, 1.2, 0.1, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false }, g);
      duvet.rotation.y = Math.PI / 2;
      for (const px of [0.42, 1.02]) cushion(px, 0.47, -0.72, 0.56, 0.4, 0.13, mats.cream, { e1: 0.85, e2: 0.35, solid: false }, g);
    } else {
      soft(0.475, 0.36, 0, 0.69, 0.12, 1.94, greige, 0.03, true, g);
      for (const cz of [-0.63, 0, 0.63]) {
        const c = soft(0.24, 0.62, cz, 0.17, 0.4, 0.6, greige, 0.07, false, g);
        c.rotation.z = -0.16;
      }
      if (loose) {
        // Dos fundas DYTÅG de lino sin blanquear en los extremos.
        tag('cushions');
        [-0.72, 0.72].forEach((cz, k) => {
          const c = soft(0.36, 0.6, cz, 0.12, 0.42, 0.42, mats.linenRaw, 0.07, false, g);
          c.rotation.set(0, k ? 0.14 : -0.14, -0.3);
        });
      }
    }
    tag(null);
    contact(backX + (faceRight ? 1 : -1) * (depth / 2), zc, depth + 0.1, 2.04);
  };
  if (island) {
    // Exento: a diario mira a la tele con el respaldo contra la mesa (x 3,635 del piso); con
    // invitados se gira hacia la mesa; en 'exentopaso' se adelanta 70 cm para dejar paso detrás.
    if (islandGuests) alvdalen({ backX: 2.52, zc: islandZ, faceRight: true, loose: false });
    else alvdalen({ backX: islandPaso ? 3.19 : 3.88, zc: islandZ, open: islandBed });
  } else if (alvWall || ea) {
    // Contra la pared del baño (respaldo a 1 cm), de z 4,66 a 6,60.
    alvdalen({ backX: 4.58, zc: 5.63, open: alvBed || (ea && tgBed) });
  } else if (va) {
    // IKEA SALTSJÖBADEN (185 × 105 × 100 cm, asiento a 46 cm, brazos rectos de 13 cm → 161 cm libres
    // entre brazos para 3 personas). Funda Vittangi beige claro/blanco (desenfundable y lavable, 699 €).
    // Patas de madera maciza clara + ruedecillas delanteras ocultas. Colocado de z 4,76 a 6,61 (centro 5,685).
    // Desplegado hacia delante: cama king size de 161 × 198 cm (z 4,88–6,49, fondo abierto ~208 cm → x_local 2,50–4,58).
    // Puerta de entrada libre (90°) siempre y cajón de almacenaje bajo la cama.
    const sf = mats.sofaSalt || (mats.sofaSalt = Object.assign(fabric('#e6dfd2'), { map: melange, bumpScale: 0.005 })),
      zc = 5.685,
      backX = 4.58;
    tag('sofasalt');
    // Brazos rectos de 13 cm (altura total 64 cm sobre patas de madera maciza de 4 cm)
    for (const dz of [-0.86, 0.86]) {
      soft(backX - 0.525, 0.34, zc + dz, 1.05, 0.6, 0.13, sf, 0.025);
      for (const lx of [backX - 0.99, backX - 0.06])
        soft(lx, 0.02, zc + dz, 0.045, 0.04, 0.045, mats.beech, 0.004, false);
    }
    // Estructura trasera del respaldo (encajada limpiamente entre ambos brazos de ±0,795)
    soft(backX - 0.055, 0.42, zc, 0.11, 0.72, 1.59, sf, 0.03);
    contact(backX - 0.525, zc, 1.12, 1.92);
    if (tgBed) {
      // Cama desplegada frontalmente de 161 × 198 cm (fondo total 208 cm: x_local 2,50–4,58, altura 46 cm).
      const mx = backX - 2.08 + 0.99; // centro del colchón de 1,98 m (2,50..4,48)
      // Base frontal extensible con ruedecillas + cajón de almacenaje gris oscuro bajo el centro
      soft(backX - 1.56, 0.17, zc, 1.04, 0.26, 1.59, sf, 0.02);
      soft(backX - 0.68, 0.14, zc, 0.65, 0.2, 1.5, mats.dark, 0.015, false);
      for (const dz of [-0.75, 0.75])
        cyl(backX - 2.03, 0.02, zc + dz, 0.02, 0.02, 0.03, mats.dark, false).rotation.x = Math.PI / 2;
      // Colchón de muelles ensacados continuo (cara superior a 46 cm)
      soft(mx, 0.38, zc, 1.98, 0.16, 1.59, mats.cream, 0.04);
      for (const dz of [-0.42, 0.42]) {
        const p = cushion(backX - 0.4, 0.52, zc + dz, 0.42, 0.68, 0.14, mats.cream, { e1: 0.85, e2: 0.35, solid: false });
        p.rotation.y = Math.PI / 2;
      }
      const duvet = cushion(backX - 1.32, 0.5, zc, 1.38, 1.56, 0.11, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false });
      duvet.rotation.y = Math.PI / 2;
      contact(mx, zc, 2.04, 1.68);
    } else {
      // Bancada frontal extensible cerrada (y 0,04–0,30 bajo los asientos, sin solapar)
      soft(backX - 0.57, 0.17, zc, 0.92, 0.26, 1.59, sf, 0.02);
      for (const dz of [-0.75, 0.75])
        cyl(backX - 0.99, 0.02, zc + dz, 0.018, 0.018, 0.025, mats.dark, false).rotation.x = Math.PI / 2;
      // Dos amplios asientos de muelles ensacados (79 cm cada uno, cara superior a 46 cm)
      // + dos grandes cojines de respaldo hasta 98 cm, sin solapar entre sí ni con los brazos.
      const lean = [-0.13, -0.15];
      [-0.398, 0.398].forEach((dz, i) => {
        cushion(backX - 0.57, 0.38, zc + dz, 0.88, 0.788, 0.16, sf, SEAT);
        const back = cushion(backX - 0.22, 0.72, zc + dz, 0.52, 0.785, 0.2, sf, BACK);
        back.rotation.set(0, 0, Math.PI / 2 + lean[i]);
      });
      // Dos cojines de lino natural DYTÅG apoyados sobre el asiento y recostados contra el respaldo
      tag('cushions');
      for (const [k, dz] of [-0.56, 0.56].entries()) {
        const dc = cushion(backX - 0.365, 0.6, zc + dz, 0.36, 0.36, 0.1, mats.linenRaw, { e1: 0.75, e2: 0.35, solid: false });
        dc.rotation.set(0, k ? -0.16 : 0.16, Math.PI / 2 - 0.22);
      }
    }
    tag(null);
  } else if (tr) {
    // Shiito TARANCÓN: 200 × 98 × 106 cm, asiento a 48. Apertura italiana: cama de 140 × 190 con
    // colchón de 18 cm que sale perpendicular a la pared y ocupa 210 cm de fondo. De z 4,77 a 6,77.
    // Aspecto esquemático, en beige.
    const tf = mats.sofaTr || (mats.sofaTr = Object.assign(fabric('#d8cfbf'), { map: melange, bumpScale: 0.006 })),
      zc = 5.77;
    tag('sofatr');
    soft(4.09, 0.2, zc, 0.98, 0.28, 2.0, tf, 0.03);
    for (const dz of [-0.93, 0.93]) soft(4.09, 0.34, zc + dz, 0.98, 0.6, 0.14, tf, 0.05);
    soft(4.48, 0.66, zc, 0.2, 0.8, 1.72, tf, 0.06);
    contact(4.09, zc, 1.08, 2.1);
    if (tgBed) {
      soft(3.41, 0.27, zc, 1.84, 0.05, 1.4, mats.dark, 0.01);
      soft(3.41, 0.39, zc, 1.84, 0.18, 1.4, mats.cream, 0.05);
      for (const dz of [-0.66, 0.66]) for (const lx of [2.55, 3.3]) cyl(lx, 0.125, zc + dz, 0.015, 0.015, 0.25, mats.dark, false);
      for (const dz of [-0.35, 0.35]) {
        const p = cushion(4.08, 0.54, zc + dz, 0.4, 0.6, 0.13, mats.cream, { e1: 0.85, e2: 0.35, solid: false });
        p.rotation.y = Math.PI / 2;
      }
      const duvet = cushion(3.2, 0.52, zc, 1.3, 1.45, 0.1, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false });
      duvet.rotation.y = Math.PI / 2;
      contact(3.41, zc, 1.9, 1.5);
    } else {
      for (const dz of [-0.57, 0, 0.57]) {
        soft(3.99, 0.41, zc + dz, 0.76, 0.14, 0.56, tf, 0.05);
        const c = soft(4.3, 0.72, zc + dz, 0.2, 0.5, 0.55, tf, 0.08, false);
        c.rotation.z = 0.12;
      }
    }
    tag(null);
  } else if (ch) {
    // JYSK TEGLHUSE con chaise reversible: 220 × 84 (152 en la chaise) × 83 cm, asiento a 48 y
    // 54 de fondo, arcón en la chaise. Abierto ocupa 152 × 220 (cama de 140 × 197). Va de z 4,77
    // (la esquina del pasillo) a 6,97, con la chaise en el extremo del pasillo: en el de la
    // entrada taparía la puerta. El ancho de la chaise no está publicado: dibujado con 80 cm.
    // Aspecto esquemático (brazos y cojines supuestos), en gris claro.
    const tf = mats.sofaTg || (mats.sofaTg = Object.assign(fabric('#c9c6bf'), { map: melange, bumpScale: 0.006 })),
      z0 = 4.77,
      z1 = 6.97,
      zc = (z0 + z1) / 2,
      cz1 = z0 + 0.8;
    // Dibujado contra la pared del baño dentro de un grupo. De noche ('tgbed') el grupo se corre
    // 33 cm hacia el pasillo para que la cama abierta no tape la puerta de entrada. En 'tm…' el
    // grupo gira 180°: respaldo en la pared de la toma (z 4,31–6,51) y chaise en el extremo de la entrada.
    const sg = new THREE.Group();
    if (tm) {
      sg.rotation.y = Math.PI;
      sg.position.set(6.49, 0, 11.28);
    } else if (tgBed) sg.position.z = -0.33;
    parent.add(sg);
    tag('sofatg');
    soft(4.16, 0.17, zc, 0.84, 0.22, 2.2, tf, 0.03, true, sg);
    soft(3.82, 0.17, (z0 + cz1) / 2, 1.52, 0.22, 0.8, tf, 0.03, true, sg);
    soft(4.5, 0.55, zc, 0.16, 0.56, 2.0, tf, 0.05, true, sg);
    soft(4.16, 0.33, z1 - 0.05, 0.84, 0.54, 0.1, tf, 0.04, true, sg);
    soft(3.82, 0.33, z0 + 0.05, 1.52, 0.54, 0.1, tf, 0.04, true, sg);
    for (const lx of [3.12, 3.8, 4.5]) for (const lz of [z0 + 0.06, z1 - 0.06]) if (lx > 3.2 || lz < cz1) cyl(lx, 0.03, lz, 0.02, 0.02, 0.06, mats.dark, false, sg);
    contact(4.16, zc, 0.94, 2.3, sg);
    contact(3.82, (z0 + cz1) / 2, 1.62, 0.9, sg);
    if (tgBed) {
      // Arrastre sacado delante de los asientos hasta el fondo de la chaise y cama hecha.
      soft(3.4, 0.17, (cz1 + z1) / 2, 0.68, 0.22, z1 - cz1 - 0.1, tf, 0.03, true, sg);
      soft(3.78, 0.38, zc, 1.44, 0.2, 2.0, tf, 0.04, true, sg);
      const duvet = cushion(3.7, 0.52, zc + 0.2, 1.55, 1.3, 0.1, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false }, sg);
      duvet.rotation.y = Math.PI / 2;
      for (const px of [3.45, 4.05]) cushion(px, 0.52, z0 + 0.36, 0.56, 0.4, 0.13, mats.cream, { e1: 0.85, e2: 0.35, solid: false }, sg);
    } else {
      soft(3.76, 0.38, z0 + 0.45, 1.36, 0.2, 0.66, tf, 0.05, true, sg);
      for (const cz of [cz1 + 0.34, cz1 + 0.98]) soft(4.08, 0.38, cz, 0.7, 0.2, 0.62, tf, 0.05, true, sg);
      for (const cz of [z0 + 0.45, cz1 + 0.34, cz1 + 0.98]) {
        const c = soft(4.36, 0.66, cz, 0.18, 0.4, 0.6, tf, 0.07, false, sg);
        c.rotation.z = 0.14;
      }
      tag('cushions');
      const c = soft(4.26, 0.66, z1 - 0.3, 0.12, 0.42, 0.42, mats.linenRaw, 0.07, false, sg);
      c.rotation.set(0, -0.14, 0.3);
    }
    tag(null);
  } else if (nal) {
    // Nalui Nest 3, beige: 211 × 86 × 88 cm, asiento a 46 (53 de fondo, 190 entre brazos), brazos
    // de 10,5 cm (62 de alto). Arrastre con ruedas: abierto mide 140 cm de fondo y el respaldo se
    // queda puesto (112 cm de asiento); sin cojines de respaldo, cama de 128 × 190. De z 4,66 a 6,77.
    const nb = mats.sofaNalui || (mats.sofaNalui = Object.assign(fabric('#d3bca3'), { map: melange, bumpScale: 0.006 })),
      nbDark = mats.sofaNaluiDark || (mats.sofaNaluiDark = fabric('#b9a188')),
      inner = 1.9,
      out = nalLounge || nalBed;
    tag('sofanal');
    soft(4.53, 0.36, sofaZ, 0.14, 0.62, inner, nb, 0.05);
    for (const dz of [-1.0025, 1.0025]) soft(4.17, 0.335, sofaZ + dz, 0.86, 0.57, 0.105, nb, 0.05);
    soft(4.11, 0.175, sofaZ, 0.7, 0.25, inner, nb, 0.02);
    for (const x of [3.8, 4.54])
      for (const dz of [-1.0, 1.0]) cyl(x, 0.025, sofaZ + dz, 0.025, 0.025, 0.05, mats.beech, false);
    contact(4.17, sofaZ, 1.0, 2.25);
    if (out) {
      // Arrastre sacado: plataforma con ruedas hasta x = 3,20 (140 cm desde la pared).
      soft(3.48, 0.19, sofaZ, 0.56, 0.22, inner, nb, 0.02);
      for (const dz of [-0.85, 0.85])
        cyl(3.25, 0.04, sofaZ + dz, 0.035, 0.035, 0.03, mats.dark, false).rotation.x = Math.PI / 2;
    }
    for (const dz of [-0.55, 0.55]) soft(out ? 3.195 : 3.755, 0.21, sofaZ + dz, 0.012, 0.11, 0.035, nbDark, 0.005, false);
    if (nalBed) {
      // Noche: sin cojines de respaldo. La cama (128 × 190, a 46 cm) son los tres cojines de
      // asiento más los dos del arrastre; encima, almohada y nórdico.
      for (const dz of [-0.633, 0, 0.633]) cushion(4.11, 0.385, sofaZ + dz, 0.7, 0.63, 0.17, nb, SEAT);
      for (const dz of [-0.475, 0.475]) cushion(3.48, 0.385, sofaZ + dz, 0.56, 0.945, 0.17, nb, SEAT);
      const pillow = cushion(3.86, 0.52, 5.0, 0.66, 0.4, 0.15, mats.cream, { e1: 0.85, e2: 0.35, solid: false });
      pillow.rotation.y = 0.06;
      const duvet = cushion(3.84, 0.5, sofaZ + 0.28, 1.3, 1.32, 0.13, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false });
      duvet.rotation.y = -0.03;
    } else {
      const lean = [-0.15, -0.11, -0.17],
        yaw = [0.035, -0.02, 0.03];
      [-0.633, 0, 0.633].forEach((dz, i) => {
        cushion(4.11, 0.385, sofaZ + dz, 0.7, 0.63, 0.17, nb, SEAT);
        const back = cushion(4.335 - i * 0.004, 0.695, sofaZ + dz * 0.985, 0.48, 0.62, 0.21, nb, BACK);
        back.rotation.set(0, yaw[i], Math.PI / 2 + lean[i]);
      });
      for (const s2 of [-1, 1]) {
        const pillow = cushion(4.02, 0.575, sofaZ + s2 * 0.82, 0.54, 0.29, 0.13, nb, { e1: 0.85, e2: 0.3, solid: false });
        pillow.rotation.x = s2 * (Math.PI / 2 - 0.5);
      }
      if (nalLounge) {
        // Tele tumbados: respaldo puesto, 112 cm de asiento para estirar las piernas.
        for (const dz of [-0.475, 0.475]) cushion(3.48, 0.385, sofaZ + dz, 0.56, 0.945, 0.17, nb, SEAT);
        const throwBlanket = soft(3.5, 0.475, 6.2, 0.5, 0.03, 0.6, mats.knitThrow || (mats.knitThrow = fabric('#cbbca4')), 0.014, false);
        throwBlanket.rotation.y = 0.05;
      }
    }
  } else {
    tag('sofa');
    // Bancada, respaldo y brazos.
    soft(4.075, 0.205, sC, 1.0, 0.33, 1.83, mats.sofaBeige, 0.04);
    soft(4.52, 0.56, sC, 0.16, 0.62, 1.6, mats.sofaBeige, 0.05);
    for (const s2 of [-1, 1]) soft(4.075, 0.34, sC + s2 * 0.86, 1.04, 0.6, 0.13, mats.sofaBeige, 0.05);
    for (const x of [3.6, 4.52])
      for (const s2 of [-1, 1]) cyl(x, 0.02, sC + s2 * 0.85, 0.022, 0.018, 0.04, mats.beech, false);
    contact(4.075, sC, 1.15, 1.95);
    if (bed) {
      // Noche: cama de 161 × 198 desplegada hacia delante hasta x ≈ 2,6, pegada a la mesa (hay que
      // separarla unos centímetros). Encima, almohadas y nórdico.
      soft(3.605, 0.36, sC, 1.98, 0.16, 1.61, mats.cream, 0.04);
      for (const dz of [-0.4, 0.4]) {
        const pillow = cushion(4.3, 0.5, sC + dz, 0.4, 0.66, 0.14, mats.cream, { e1: 0.85, e2: 0.35, solid: false });
        pillow.rotation.y = Math.PI / 2;
      }
      const duvet = cushion(3.45, 0.47, sC, 1.5, 1.66, 0.12, mats.linenRaw, { e1: 0.55, e2: 0.16, solid: false });
      duvet.rotation.y = Math.PI / 2;
      soft(2.95, 0.535, sC, 0.5, 0.025, 1.6, mats.knitThrow || (mats.knitThrow = fabric('#cbbca4')), 0.012, false);
    } else {
      // Dos cojines de asiento y dos de respaldo, mullidos.
      const lean = [-0.14, -0.17];
      [-0.4025, 0.4025].forEach((dz, i) => {
        cushion(3.98, 0.43, sC + dz, 0.72, 0.8, 0.16, mats.sofaBeige, SEAT);
        const back = cushion(4.34, 0.74, sC + dz, 0.5, 0.8, 0.2, mats.sofaBeige, BACK);
        back.rotation.set(0, 0, Math.PI / 2 + lean[i]);
      });
      if (lounge) {
        const throwBlanket = soft(3.85, 0.53, sC + 0.45, 0.6, 0.03, 0.55, mats.knitThrow || (mats.knitThrow = fabric('#cbbca4')), 0.014, false);
        throwBlanket.rotation.y = 0.05;
      }
    }
  }
  parent = livingRoot;
  // Lámpara de pie IKEA LAUTERS, fresno / blanco: trípode de madera, pantalla de 37 cm, de 119 a
  // 151 cm de alto, en el rincón entre el brazo del sofá y la ventana.
  tag('floorlamp');
  // Con el sofá en la pared del baño no se pone: el rincón no tiene enchufe (07/12/2026).
  if (!nal && !alvWall && !ch) {
    // Delante de los pufs apilados del rincón (x 4,38), sin tocarlos. Con el sofá exento, a la
    // izquierda de la ventana, para no estorbar a la silla de ese lado de la mesa.
    const lx = island ? 3.765 : 3.86,
      lz = island ? 6.98 : 6.88;
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + 0.3;
      rod([lx + Math.cos(a) * 0.29, 0.01, lz + Math.sin(a) * 0.29], [lx, 1.22, lz], 0.013, mats.beech);
    }
    rod([lx, 1.22, lz], [lx, 1.3, lz], 0.008, mats.dark);
    cyl(lx, 1.42, lz, 0.17, 0.185, 0.27, new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.9, emissive: '#ffd9a8', emissiveIntensity: 0.25, side: THREE.DoubleSide }), false);
  }
  tag(null);

  tag('tv');
  // Tele Hisense 65U7S Pro de 65" (144,6 × 83,7 × 5,2 cm, borde inferior a 1,0 m) con soporte fijo Vogel's TVM 5405 (1,5 cm de la
  // pared). Centrada con el sofá; borde inferior a 1 m, por encima de la mesa.
  // Con el sofá exento la tele va centrada con él (z 4,73–6,17): sigue tapando la toma (z 5,49).
  // Decisión del 10/12/2026 (salón definitivo 'va…'): tele TCL 65Q6C de 65" QD-Mini LED con Google TV
  // (144,4 × 83,2 × 5,6 cm, ~18 kg, VESA 300 × 300; sirve el mismo soporte Vogel's TVM 5405).
  // A 2,17 m de los ojos ofrece 33° de campo visual (punto óptimo RTINGS/THX). Al no haber sillas bajo la tele,
  // baja a altura ergonómica de cine (borde inferior a 0,85 m, centro a 1,27 m). Centrada en z 5,66 (de 4,94 a 6,38):
  // tapa la toma (z 5,60, y 1,075 m), deja 25 cm hasta el perchero y 72 cm hasta el escalón para el convector.
  const big = nal || alvWall || (ch && !va),
    tvZ = island ? islandZ : tm ? 5.65 : big || va ? 5.66 : sofaZ,
    // En 'tm…' la tele va en la pared del baño: se refleja la x (1,90 ↔ 4,59).
    tvX = (x) => (tm ? 6.49 - x : x),
    tvW = big ? 1.668 : va ? 1.444 : 1.446,
    tvH = big ? 0.963 : va ? 0.832 : 0.837,
    tvY = big ? 1.0 + 0.963 / 2 : va ? 0.85 + 0.832 / 2 : 1.4185,
    tvSet = new THREE.Group();
  parent.add(tvSet);
  soft(tvX(1.941), tvY, tvZ, 0.056, tvH, tvW, mats.tvBody, 0.008, false, tvSet);
  soft(tvX(1.9705), tvY + 0.003, tvZ, 0.004, tvH - 0.022, tvW - 0.014, mats.tvScreen, 0.001, false, tvSet);
  if ((big || va) && !tm) {
    // En las disposiciones antiguas había consola colgada en el escalón (x 1,995, z 3,84–4,22);
    // en 'va' se deja esa pared limpia sin consola ni convector (decisión 10/12/2026).
    if (!va) {
      tag(null);
      soft(2.058, 1.2, 4.04, 0.096, 0.36, 0.216, mats.white, 0.02, false);
      soft(2.107, 1.2, 4.04, 0.002, 0.3, 0.035, mats.dark, 0.001, false);
    }
    if (va) {
      // Mueble volado IKEA BESTÅ 180 × 22 × 38 cm (blanco + 2 puertas laterales BJÖRKÖVIKEN de palillería
      // vertical de chapa de roble + módulo central ABIERTO para ventilación 100 % natural, 180 €).
      // Colgado a 25 cm del suelo (y 0,25–0,63 → 22 cm libres bajo la tele de 65"), de z 4,76 a 6,56.
      // El módulo central abierto (sin puerta ni trasera fina) aloja router, mini-PC y regleta sin calor ni taladros.
      tag('tvunit');
      const bw = 1.8,
        bd = 0.2,
        bh = 0.38,
        by0 = 0.25,
        byc = by0 + bh / 2,
        bz0 = tvZ - bw / 2;
      // Carcasa hueca (tapa superior, base inferior, laterales, 2 separadores internos y traseras laterales)
      soft(1.9 + bd / 2, by0 + 0.009, tvZ, bd, 0.018, bw, mats.white, 0.003);
      soft(1.9 + bd / 2, by0 + bh - 0.009, tvZ, bd, 0.018, bw, mats.white, 0.003);
      for (const lz of [bz0 + 0.009, bz0 + 0.6, bz0 + 1.2, bz0 + bw - 0.009])
        soft(1.9 + bd / 2, byc, lz, bd, bh - 0.036, 0.018, mats.white, 0.002);
      // Trasera cerrada en módulos laterales; el central queda abierto delante y atrás para ventilación y cables
      for (const cz of [bz0 + 0.3, bz0 + 1.5]) {
        soft(1.906, byc, cz, 0.012, bh - 0.036, 0.564, mats.white, 0.001, false);
        soft(1.9 + bd / 2 - 0.005, byc, cz, bd - 0.025, 0.016, 0.564, mats.white, 0.002, false);
      }
      // Interior del módulo central ABIERTO (z 5,36–5,96): balda blanca intermedia, router de pie, mini-PC y regleta
      {
        const plastic = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
          shell = plastic('#3a3d42', 0.55),
          gloss = plastic('#15171a', 0.12),
          led = new THREE.MeshBasicMaterial({ color: '#4fe08f' }),
          amber = new THREE.MeshBasicMaterial({ color: '#f0b23c' }),
          lan = plastic('#e3c02f', 0.6),
          silver = plastic('#c6c8ca', 0.4),
          floorY = by0 + 0.018;
        // Router en paralelo a la pared en la mitad derecha del hueco abierto (ventilación total)
        const rx = 1.98,
          rz = tvZ + 0.14;
        soft(rx, floorY + 0.007, rz, 0.09, 0.014, 0.13, shell, 0.004, false);
        soft(rx, floorY + 0.095, rz, 0.042, 0.165, 0.19, shell, 0.01, false);
        soft(rx + 0.0215, floorY + 0.095, rz, 0.002, 0.148, 0.174, gloss, 0.001, false);
        [-0.055, -0.03, -0.005, 0.02, 0.045].forEach((dz, i) =>
          soft(rx + 0.023, floorY + 0.048, rz + dz, 0.001, 0.004, 0.008, i === 4 ? amber : led, 0.0005, false),
        );
        for (const dz of [-0.072, 0.072])
          rod([rx - 0.018, floorY + 0.17, rz + dz], [rx - 0.022, floorY + 0.305, rz + dz * 1.15], 0.005, shell);
        // Mini-PC servidor al lado del router
        const px = 1.99,
          pz = tvZ - 0.08;
        soft(px, floorY + 0.024, pz, 0.125, 0.042, 0.125, silver, 0.008, false);
        soft(px + 0.0625, floorY + 0.024, pz, 0.002, 0.03, 0.115, gloss, 0.001, false);
        soft(px + 0.064, floorY + 0.024, pz - 0.035, 0.001, 0.005, 0.005, led, 0.0005, false);
        // Regleta blanca de 6 tomas pegada al fondo izquierdo + cable de red amarillo
        soft(1.93, floorY + 0.02, tvZ - 0.22, 0.045, 0.035, 0.26, mats.white, 0.005, false);
        rod([rx - 0.02, floorY + 0.012, rz - 0.05], [px - 0.04, floorY + 0.012, pz + 0.04], 0.003, lan);
      }
      // 2 puertas laterales clicables BJÖRKÖVIKEN (palillería vertical de chapa de roble, 60 × 38 cm);
      // el módulo central (k = 1) queda abierto por diseño para ventilación natural sin agujerear el mueble.
      const slatDark = mats.oakSlatGap || (mats.oakSlatGap = new THREE.MeshStandardMaterial({ color: '#6b553b', roughness: 0.9 }));
      [0, 2].forEach((k) => {
        const hingeRight = k === 0,
          hingeZ = bz0 + k * 0.6 + (hingeRight ? 0.004 : 0.596),
          dir = hingeRight ? 1 : -1,
          doorPivot = new THREE.Group();
        doorPivot.position.set(1.9 + bd + 0.01, byc, hingeZ);
        parent.add(doorPivot);
        soft(0, 0, dir * 0.296, 0.016, bh - 0.006, 0.592, slatDark, 0.002, false, doorPivot);
        for (let i = 0; i < 16; i++) {
          const sz = dir * (0.018 + i * 0.037);
          soft(0.008, 0, sz, 0.009, bh - 0.008, 0.026, mats.oak, 0.002, false, doorPivot);
        }
        register({
          id: `tvunit-door-${k}`,
          kind: 'custom',
          object: doorPivot,
          apply: (v) => {
            doorPivot.rotation.y = (hingeRight ? 1 : -1) * 1.65 * v;
          },
        });
      });
      contact(1.9 + bd / 2, tvZ, 0.26, bw + 0.08);
      tag(null);
      // Canaleta blanca discreta desde detrás de la tele hasta el módulo central
      soft(1.908, 0.75, 5.56, 0.014, 0.24, 0.032, mats.white, 0.002, false);
    } else {
      soft(1.93, 0.6, tvZ, 0.04, 0.05, 0.32, mats.white, 0.008, false);
      rod([1.912, 1.0, 5.49], [1.912, 0.625, 5.49], 0.004, mats.white);
    }
    tag('tv');
  }
  // Al pulsarla se enciende: la pantalla pasa de negro a una imagen azulada.
  register({
    id: 'tv',
    kind: 'custom',
    object: tvSet,
    apply: (v) => mats.tvScreen.emissive.setRGB(0.16 * v, 0.3 * v, 0.5 * v),
  });

  // Tira LED IKEA ORMANÄS (4 m, 640 lm, 5 W) pegada por detrás al contorno de la tele: no se
  // ve la tira, solo el resplandor en la pared. Se enciende y se apaga al pulsar ese resplandor
  // (el borde de la pared alrededor de la tele).
  {
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = glowCanvas.height = 256;
    const g2 = glowCanvas.getContext('2d'),
      halo = g2.createRadialGradient(128, 128, 40, 128, 128, 128);
    halo.addColorStop(0, 'rgba(255,224,178,1)');
    halo.addColorStop(0.55, 'rgba(255,214,160,0.55)');
    halo.addColorStop(1, 'rgba(255,205,150,0)');
    g2.fillStyle = halo;
    g2.fillRect(0, 0, 256, 256);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(tvW + 1.05, tvH + 0.91),
      new THREE.MeshBasicMaterial({
        map: bakeTexture(glowCanvas),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    glow.position.set(tvX(1.906), tvY, tvZ);
    glow.rotation.y = tm ? -Math.PI / 2 : Math.PI / 2;
    glow.userData.nonSolid = true;
    glow.userData.product = 'ledstrip';
    glow.castShadow = glow.receiveShadow = false;
    parent.add(glow);
    const wash = new THREE.PointLight(0xffd9a8, 0, 3.2, 2);
    wash.position.set(tvX(2.05), tvY + 0.08, tvZ);
    parent.add(wash);
    register({
      id: 'living-strip',
      kind: 'custom',
      dimmer: true,
      object: glow,
      apply: (v) => {
        glow.material.opacity = 0.85 * v;
        wash.intensity = 0.9 * v;
      },
    });
  }

  // Pufs: guardados uno encima de otro en la esquina de la ventana (ocupan Ø44 en vez de 88 cm);
  // en 'tv' son reposapiés de las plazas extremas.
  if (tv && !tvFull) {
    pouf(3.3, sC - 0.45);
    pouf(3.3, sC + 0.45);
  } else if (alvTv) {
    // Tele con invitados: el ÄLVDALEN acaba en z 6,60 y deja 63 cm hasta la pared de la entrada;
    // caben los dos pufs de asiento, fuera del giro de la puerta (a más de 1,05 m de la bisagra).
    pouf(4.3, 6.93);
    pouf(3.84, 6.96);
  } else if (ch) {
    // Sin pufs: con chaise no hacen falta de reposapiés y para comer se usan sillas plegables.
  } else if (nalTv) {
    // Tele con invitados: un puf es el asiento del rincón de la ventana (con un cojín contra la
    // pared); el otro, delante, le hace de reposapiés o de mesa.
    pouf(4.37, 7.0);
    pouf(3.9, 6.99);
  } else {
    pouf(4.38, 7.01);
    pouf(4.38, 7.01, 0.3);
  }
  // Mesitas nido delante del sofá (idea del comprador, 06/12/2026). Juego de 2 SONGMICS LET07WN:
  // tablero redondo blanco y tres patas de madera; la grande Ø45 × 50 y la pequeña Ø34,5 × 35,5,
  // que se guarda debajo. El hueco entre el sofá y la mesa del comedor es también el paso a los
  // dormitorios, así que no van centradas: van frente al último asiento, del lado de la ventana,
  // donde enfrente está la silla recogida y no la mesa, y el paso es más ancho.
  //  · a diario y viendo la tele: recogidas (la pequeña debajo), a 5 cm del frente del sofá;
  //  · 'lounge': la pequeña sacada hacia el centro del sofá;
  //  · con invitados y de noche: recogidas junto a la lámpara, a la derecha de la puerta de
  //    entrada (bajo la tele no: con la mesa extendida el paso va pegado a esa pared).
  if (!island && !ch) {
    const nest = (x, z, out = 0) => {
      tag('coffeetable');
      const one = (cx, cz, r, h, turn) => {
        cyl(cx, h - 0.009, cz, r, r, 0.018, mats.ikeaWhite || mats.white || mats.cream, true);
        for (let i = 0; i < 3; i++) {
          const a2 = turn + (i * 2 * Math.PI) / 3;
          rod(
            [cx + Math.cos(a2) * r * 0.55, h - 0.018, cz + Math.sin(a2) * r * 0.55],
            [cx + Math.cos(a2) * r * 0.82, 0.005, cz + Math.sin(a2) * r * 0.82],
            0.014,
            mats.beech,
          );
        }
        contact(cx, cz, r * 2.1, r * 2.1);
      };
      one(x, z, 0.225, 0.5, 0.5);
      one(x + (out ? 0.03 : 0.04), z - (out || 0.05), 0.1725, 0.355, 1.55);
      tag(null);
    };
    // Recogidas bajo la mesa del comedor (65 cm libres) cuando delante del sofá no hay sitio: de
    // noche, con el arrastre sacado y con gente sentada en el suelo. Con la mesa extendida para
    // comer se llevan a un dormitorio y no se dibujan. Junto a la puerta de entrada no pueden
    // quedarse: están dentro del giro de la hoja (corregido el 07/12/2026).
    if (guests) {
      // en un dormitorio
    } else if (bed || alvBed || nalBed || nalLounge || nalTv) nest(2.27, tvZ);
    else if (mealTv) nest(front - 0.05 - 0.225, 6.5);
    else nest(front - 0.05 - 0.225, alvWall || nal ? 6.3 : 6.5, lounge || alvWall || nal ? 0.42 : 0);
  }
  // Sillas de suelo plegables tectake (57 cm de ancho, respaldo regulable), apoyadas en el frente
  // del sofá entre las piernas de quienes están sentados. Cabeza a ≈ 85 cm, bajo la tele.
  if (tvFull || nalTv)
    for (const dz of [-0.316, 0.316]) {
      const fc = nalTv ? sofaZ : sC;
      tag('floorchair');
      // Colchoneta acolchada de dos tramos: asiento en el suelo y respaldo reclinado.
      cushion(front - 0.325, 0.07, fc + dz, 0.54, 0.56, 0.14, mats.beigeWeave, { e1: 0.5, e2: 0.2 });
      const back = cushion(front - 0.065, 0.36, fc + dz, 0.56, 0.56, 0.13, mats.beigeWeave, { e1: 0.5, e2: 0.2 });
      back.rotation.z = Math.PI / 2 - 0.2;
    }

  if (ch) {
    // Voleró Ulisse (Amazon): tablero en libro sobre tijera con pistón de gas y ruedas.
    //  · Small: 100 × 45 cerrada, 100 × 90 abierta, de 18 a 75 cm, 27 kg.
    //  · Mediano: 110 × 60 cerrada, 110 × 120 abierta, de 24 a 74 cm, 43 kg, 4 ruedas (2 con freno).
    // El largo va en z. Estructura dibujada de forma esquemática.
    const steel = mats.ulisseSteel || (mats.ulisseSteel = new THREE.MeshStandardMaterial({ color: '#4c4e50', roughness: 0.48, metalness: 0.55 }));
    const ulisse = (x, z, L, W, h, opened, lift = null) => {
      tag('ulisse');
      const ug = new THREE.Group(),
        topG = new THREE.Group();
      ug.position.set(x, 0, z);
      parent.add(ug);
      ug.add(topG);
      if (opened) slab(0, -0.011, 0, W * 2, L, 0.02, 0.022, mats.oak, true, topG);
      else {
        slab(0, -0.011, 0, W, L, 0.02, 0.022, mats.oak, true, topG);
        slab(0, -0.034, 0, W, L, 0.02, 0.022, mats.oak, true, topG);
      }
      const railOff = opened ? 0.03 : 0.05,
        hw = W * 0.42,
        dzs = [-(L / 2 - 0.14), L / 2 - 0.14],
        up = new THREE.Vector3(0, 1, 0),
        av = new THREE.Vector3(),
        bv = new THREE.Vector3(),
        dv = new THREE.Vector3(),
        dynRod = (r) => {
          const m = add(new THREE.CylinderGeometry(r, r, 1, 12), steel, 0, 0, 0, false, ug);
          return (a, b) => {
            av.set(...a);
            bv.set(...b);
            dv.copy(bv).sub(av);
            const len = dv.length();
            m.position.copy(av).add(bv).multiplyScalar(0.5);
            m.scale.set(1, len, 1);
            m.quaternion.setFromUnitVectors(up, dv.divideScalar(len));
          };
        };
      const legs = [];
      for (const dz of dzs) {
        soft(0, 0.055, dz, W * 0.92, 0.03, 0.04, steel, 0.008, false, ug);
        soft(0, -railOff, dz, W * 0.92, 0.025, 0.04, steel, 0.008, false, topG);
        legs.push([dz, dynRod(0.012), dynRod(0.012)]);
        for (const dx of [-hw, hw]) cyl(dx, 0.02, dz, 0.02, 0.02, 0.03, mats.dark, false, ug).rotation.x = Math.PI / 2;
      }
      const piston = dynRod(0.016);
      const setH = (hh) => {
        topG.position.y = hh;
        const top = hh - railOff;
        for (const [dz, r1, r2] of legs) {
          r1([-hw, 0.07, dz], [hw, top - 0.01, dz]);
          r2([hw, 0.07, dz + 0.02], [-hw, top - 0.01, dz + 0.02]);
        }
        piston([0, 0.07, 0], [0, top - 0.01, 0.12]);
      };
      contact(0, 0, (opened ? W * 2 : W) + 0.06, L + 0.06, ug);
      tag(null);
      if (lift) {
        const { low, high, startsOpen = false } = lift;
        setH(startsOpen ? high : low);
        register({
          id: 'ulisse-lift',
          kind: 'custom',
          object: ug,
          startsOpen,
          apply: (v) => setH(low + (high - low) * v),
        });
      } else setH(h);
      return topG;
    };
    const plate = (x, z, h, to = parent) => {
      cyl(x, h + 0.006, z, 0.12, 0.12, 0.012, mats.porcelain, false, to);
      mug(x - 0.19, h, z + 0.05, to);
    };
    // Silla plegable acolchada IKEA FRÖSVI (43 × 49 × 78, haya blanca y tejido gris claro).
    // Mira a −z con rot = 0 (respaldo en +z). A diario se guarda plegada (8 cm de grosor).
    const foldChair = (x, z, rot) => {
      tag('salonchair');
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      parent.add(g);
      const seatF = mats.sofaGrey || mats.beigeWeave;
      soft(0, 0.46, 0, 0.39, 0.04, 0.37, seatF, 0.018, true, g);
      soft(0, 0.72, 0.18, 0.39, 0.18, 0.035, seatF, 0.016, true, g);
      for (const sx of [-0.2, 0.2]) {
        rod([sx, 0.81, 0.2], [sx, 0.01, -0.2], 0.013, mats.white, g);
        rod([sx, 0.46, -0.18], [sx, 0.01, 0.21], 0.013, mats.white, g);
      }
      tag(null);
    };
    const L = tgMed ? 1.1 : 1.0,
      W = tgMed ? 0.6 : 0.45,
      dir = tm ? 1 : -1; // hacia dónde mira el sofá
    // Banco con almacenaje IKEA VALTORP Viarp beige/marrón (103 × 46 × 47 cm, patas de acero negras):
    // `alongX`, el largo en x; `rotY`, giro opcional.
    const bench = (x, z, alongX, len = 1.03, dep = 0.46, rotY = 0) => {
      tag('bench');
      const w = alongX ? len : dep,
        d = alongX ? dep : len,
        f = mats.benchBeige || (mats.benchBeige = Object.assign(fabric('#cfc4b3'), { map: melange, bumpScale: 0.006 })),
        legH = 0.14,
        boxH = 0.245,
        lidH = 0.085,
        bg = new THREE.Group();
      bg.position.set(x, 0, z);
      bg.rotation.y = rotY;
      parent.add(bg);
      soft(0, legH + boxH / 2, 0, w, boxH, d, f, 0.022, true, bg);
      soft(0, legH + boxH + lidH / 2, 0, w + 0.01, lidH, d + 0.01, f, 0.036, true, bg);
      for (const sx of [-(w / 2 - 0.06), w / 2 - 0.06])
        for (const sz of [-(d / 2 - 0.055), d / 2 - 0.055])
          rod([sx * 0.94, legH + 0.01, sz * 0.9], [sx, 0.005, sz], 0.011, mats.dark, bg);
      contact(x, z, w + 0.06, d + 0.06);
      tag(null);
    };
    if (va) {
      // Salón definitivo (14/12/2026): IKEA SALTSJÖBADEN Vittangi beige claro (front 3,53, z 4,76–6,61)
      // + Voleró Ulisse Mediano Roble claro (clicable) + banco IKEA VALTORP 103 × 46 × 47 cm (enrasado
      // con el sofá dejando 9 cm tras las cortinas y 7 cm al brazo) + 2× FRÖSVI acolchadas / TONSTAD dorm 1.
      if (tgBed) {
        ulisse(3.08, 4.55, W, L, 0.3, false, { low: 0.3, high: 0.66 });
        bench(4.055, 6.91, true, 1.03, 0.46);
      } else if (tgOpen) {
        const cx = front + 0.07 - 0.55,
          oz = 5.4,
          topG = ulisse(cx, oz, 1.2, 0.55, 0.66, true, { low: 0.4, high: 0.66, startsOpen: true });
        for (const dz of [-0.28, 0.06, 0.4]) plate(0.4, dz, 0, topG);
        for (const dx of [-0.32, 0.02]) plate(dx, -0.46, 0, topG);
        plate(-0.12, 0.46, 0, topG);
        bench(cx - 0.06, oz - 0.6 - 0.27, true, 1.03, 0.46);
        foldChair(cx, oz + 0.6 + 0.25, 0);
      } else if (tgMeal) {
        const cx = front - 0.05 - W / 2,
          topG = ulisse(cx, 5.69, L, W, 0.64, false, { low: 0.4, high: 0.64, startsOpen: true });
        for (const dz of [-0.26, 0.26]) plate(0.05, dz, 0, topG);
        bench(4.055, 6.91, true, 1.03, 0.46);
      } else if (vaTv) {
        ulisse(front - 0.12 - W / 2, 5.45, L, W, 0.38, false, { low: 0.38, high: 0.66 });
        bench(4.06, 6.9, true, 1.03, 0.46, 0.14);
      } else {
        ulisse(front - 0.12 - W / 2, 5.69, L, W, 0.4, false, { low: 0.4, high: 0.66 });
        bench(4.055, 6.91, true, 1.03, 0.46);
      }
    } else if (ea) {
      // Prueba E (10/12/2026): ÄLVDALEN (194 × 82, z 4,66–6,60) + Voleró Ulisse Mediano + banco baúl
      // HOMCOM 61 L (101 × 38,5 × 44,5 cm) + silla plegable.
      if (tgBed) {
        // Cama abierta (135 × 194, x_local 3,23–4,58). Mesa baja bajo la tele (x_local 1,94–2,54 → 69 cm de paso);
        // banco bajo la ventana, fuera del giro de la puerta.
        ulisse(2.24, 5.55, L, W, 0.4, false);
        bench(4.06, 7.01, true, 1.01, 0.385);
      } else if (tgOpen) {
        // Mesa abierta (110 × 120) a 62 cm (adaptada al asiento de 42–44,5 cm): tres en el sofá, dos en el
        // banco baúl de 101 cm en el lado del pasillo y uno en la silla plegable del lado de la entrada.
        // Paso junto a la tele: 71 cm; puerta de entrada libre (90°).
        const cx = front - 0.05 - 0.55,
          oz = 5.45;
        ulisse(cx, oz, 1.2, 0.55, 0.62, true);
        for (const dz of [-0.28, 0.06, 0.4]) plate(cx + 0.4, oz + dz, 0.62);
        for (const dx of [-0.32, 0.02]) plate(cx + dx, oz - 0.46, 0.62);
        plate(cx - 0.12, oz + 0.46, 0.62);
        bench(cx - 0.08, oz - 0.6 - 0.25, true, 1.01, 0.385);
        foldChair(cx - 0.04, oz + 0.6 + 0.25, 0);
      } else if (tgMeal) {
        // Comer dos viendo la tele: mesa subida a 59 cm (para el asiento de 42 cm) y arrimada al sofá.
        const cx = front - 0.05 - W / 2;
        ulisse(cx, 5.63, L, W, 0.59, false);
        for (const dz of [-0.24, 0.24]) plate(cx + 0.05, 5.63 + dz, 0.59);
        bench(4.06, 7.01, true, 1.01, 0.385);
      } else {
        // A diario: mesa baja centrada delante del sofá (1,14 m de paso junto a la tele); banco baúl bajo
        // la ventana dejando el pasillo 100 % libre (y se acerca como reposapiés cuando se quiere).
        ulisse(front - 0.12 - W / 2, 5.63, L, W, 0.4, false);
        bench(4.06, 7.01, true, 1.01, 0.385);
      }
    } else if (tr) {
      if (tgBed) {
        // Cama abierta por el centro del sofá. La mesa, baja y girada, al norte de la cama; el
        // banco, en el rincón de la ventana.
        ulisse(3.05, 4.7, W, L, 0.4, false);
        bench(4.16, 7.0, true);
      } else if (tgOpen) {
        // Mesa abierta (110 de ancho × 120 a lo largo del sofá) a 66 cm, a 5 cm del sofá: tres en
        // el sofá, el banco en el extremo del pasillo y una silla plegable en el de la entrada.
        // El lado de la tele queda libre para pasar.
        const cx = front - 0.05 - 0.55,
          oz = 5.45;
        ulisse(cx, oz, 1.2, 0.55, 0.66, true);
        for (const dz of [-0.4, 0, 0.4]) plate(cx + 0.33, oz + dz, 0.66);
        plate(cx - 0.05, oz - 0.42, 0.66);
        plate(cx + 0.05, oz + 0.42, 0.66);
        bench(cx, oz - 0.6 - 0.22, true);
        foldChair(cx + 0.1, oz + 0.6 + 0.27, 0);
      } else if (tgMeal) {
        const cx = front - 0.05 - W / 2;
        ulisse(cx, 5.98, L, W, 0.63, false);
        for (const dz of [-0.24, 0.24]) plate(cx + 0.05, 5.98 + dz, 0.63);
        bench(front - 0.02 - 0.2, 5.03, false);
      } else {
        // A diario: el banco delante del asiento del lado del pasillo, de chaise; la mesa, baja,
        // delante de los otros dos.
        ulisse(front - 0.05 - W / 2, 5.98, L, W, 0.4, false);
        bench(front - 0.02 - 0.2, 5.03, false);
      }
    } else if (tm) {
      // Sofá en la pared de la toma: asientos de z 4,41 a 5,71 y chaise de 5,71 a 6,51. La mesa
      // mediana cabe en el hueco entre los asientos y la chaise, lejos de la puerta.
      const cz = 5.06;
      if (tgBed) {
        // Recogida y baja contra la pared del baño, bajo la tele: quedan 50 cm hasta la cama.
        // Bajo la ventana no puede ir: cierra el paso desde la entrada.
        ulisse(4.53 - 0.02 - W / 2, 5.4, L, W, 0.4, false);
      } else if (tgOpen) {
        // Abierta (110 × 120, el lado de 120 a lo largo del sofá) a 66 cm: dos en el sofá, uno en
        // el borde de la chaise y dos sillas plegables en el extremo de las habitaciones.
        const cx = front + 0.05 + 0.55,
          oz = 5.1;
        ulisse(cx, oz, 1.2, 0.55, 0.66, true);
        for (const dz of [-0.3, 0.25]) plate(cx - 0.33, oz + dz, 0.66);
        plate(cx - 0.05, oz + 0.42, 0.66);
        for (const dx of [-0.27, 0.27]) {
          plate(cx + dx, oz - 0.42, 0.66);
          foldChair(cx + dx, oz - 0.6 - 0.27, Math.PI);
        }
      } else if (tgMeal) {
        const cx = front + 0.05 + W / 2;
        ulisse(cx, cz, L, W, 0.63, false);
        for (const dz of [-0.24, 0.24]) plate(cx - 0.05, cz + dz, 0.63);
      } else ulisse(front + 0.15 + W / 2, cz, L, W, 0.4, false);
    } else if (tgBed) ulisse(1.97 + 0.03 + W / 2, 5.2, L, W, 0.4, false);
    else if (tgOpen) {
      // Abierta y a 66 cm, pegada al frente del sofá: dos en el sofá, uno en el borde de la
      // chaise y dos sillas plegables del lado de la tele.
      const cx = front - 0.05 - W,
        cz = 6.15;
      ulisse(cx, cz, L, W, 0.66, true);
      for (const dz of [-0.26, 0.26]) {
        plate(cx + W - 0.2, cz + dz, 0.66);
        plate(cx - W + 0.2, cz + dz, 0.66);
        foldChair(cx - W - 0.27, cz + dz, -Math.PI / 2);
      }
      plate(cx + 0.1, cz - L / 2 + 0.17, 0.66);
    } else if (tgMeal) {
      // Subida a 63 cm y arrimada a 5 cm del frente del sofá: dos cubiertos, la tele de frente.
      const cx = front - 0.05 - W / 2;
      ulisse(cx, 6.15, L, W, 0.63, false);
      for (const dz of [-0.24, 0.24]) plate(cx + 0.05, 6.15 + dz, 0.63);
    } else ulisse(front - 0.15 - W / 2, tgMed ? 6.15 : 6.09, L, W, 0.4, false);
  } else if (mealTv) {
    // Mesa cerrada (80 × 70) a 3,5 cm del frente del sofá, centrada con la tele; dos cubiertos
    // en el lado del sofá (40 cm por persona). Las sillas no se mueven.
    const mx = front - 0.035 - 0.35;
    table(mx, tvZ, 0.8);
    for (const dz of [-0.2, 0.2]) setting(mx + 0.17, tvZ + dz, -0.19, 0.02);
    vihalsChair(2.27, tvZ - 0.68, Math.PI);
    vihalsChair(2.27, tvZ + 0.68, 0);
  } else if (guests) {
    // Invitados: mesa extendida a 120 cm y arrimada al sofá, que hace de banco; dos sillas
    // enfrente. Cinco personas; detrás de las sillas quedan 33 cm hasta la pared (medido en el modelo el 05/12/2026): con gente sentada no se pasa.
    // Con el ÄLVDALEN ('alvinv') todo va 22 cm más cerca de la pared del baño: quedan 57 cm.
    const gs = alvGuests ? 0.22 : nalGuests ? 0.19 : 0,
      gz = alvGuests ? 5.63 : nalGuests ? sofaZ : sC;
    table(3.17 + gs, gz, 1.2);
    for (const dz of [-0.4, 0, 0.4]) setting(3.34 + gs, gz + dz, -0.02, 0.17);
    for (const dz of [-0.3, 0.3]) {
      setting(3.0 + gs, gz + dz, 0.02, 0.17);
      vihalsChair(2.53 + gs, gz + dz, -Math.PI / 2);
    }
    cyl(3.17 + gs, 0.78, gz, 0.12, 0.09, 0.06, mats.porcelain, false);
  } else if (islandGuests) {
    // Con invitados: mesa extendida a 120, separada 55 cm de la pared; dos sillas en el lado de
    // la pared, una en el extremo de la ventana y el sofá, girado, de banco. Cinco sitios.
    table(3.69, islandZ, 1.2);
    for (const dz of [-0.3, 0.3]) {
      vihalsChair(4.295, islandZ + dz, Math.PI / 2);
      setting(3.86, islandZ + dz, -0.02, 0.17);
      setting(3.52, islandZ + dz, 0.02, 0.17);
    }
    vihalsChair(3.69, islandZ + 0.9, 0);
    setting(3.69, islandZ + 0.43, 0.17, 0.02);
    cyl(3.69, 0.78, islandZ - 0.05, 0.12, 0.09, 0.06, mats.porcelain, false);
  } else if (island) {
    // Mesa cerrada (80 × 70) contra la pared del baño, detrás del sofá, con una silla en cada
    // extremo: quedan encajonadas entre la pared y el respaldo (71 cm).
    table(4.24, islandZ, 0.8);
    vihalsChair(4.24, islandZ - 0.68, Math.PI);
    vihalsChair(4.24, islandZ + 0.68, 0);
    if (!islandBed) {
      setting(4.24, islandZ - 0.24, 0.17, 0.05);
      setting(4.24, islandZ + 0.24, -0.17, -0.05);
    }
  } else {
    // Resto de usos: mesa cerrada (80 × 70) contra la pared, bajo la tele, con dos sillas
    // enfrentadas. Con el sofá cerrado quedan 112 cm de paso; con el arrastre abierto, 58.
    table(2.27, tvZ, 0.8);
    // Hasta el 07/12/2026, en 'tvfull' una silla iba girada en el borde del paso como sexto
    // asiento: veía la pantalla a 46° de lado y a 1,3 m. Se quita; las sillas se quedan en la mesa.
    vihalsChair(2.27, tvZ - 0.68, Math.PI);
    vihalsChair(2.27, tvZ + 0.68, 0);
    if (layout === 'daily' || layout === 'nal' || layout === 'alv') {
      setting(2.27, tvZ - 0.24, 0.17, 0.05);
      setting(2.27, tvZ + 0.24, -0.17, -0.05);
    }
  }

  // Alfombra IKEA LOHALS de yute, 160 × 230: entre la mesa y el sofá, con las patas delanteras
  // del sofá encima. En la distribución definitiva (`va`) acaba en z 6,50 para que la hoja de la
  // puerta de entrada (barrido z 6,51–7,35) no roce nunca con el yute.
  tag('rug');
  if (va) soft(3.12, 0.006, 5.35, 1.6, 0.012, 2.3, mats.jute, 0.004, false);
  else if (tm) soft(3.04, 0.006, 5.4, 1.6, 0.012, 2.3, mats.jute, 0.004, false);
  else if (island) soft(2.825, 0.006, tvZ, 1.6, 0.012, 2.3, mats.jute, 0.004, false);
  else soft(3.45, 0.006, sofaZ, 1.6, 0.012, 2.3, mats.jute, 0.004, false);
  // Dos fundas DYTÅG de lino sin blanquear (50 × 50) sobre el sofá, un tono por debajo de la
  // tapicería. No con el sofá abierto en cama.
  if (!bed && !island && !alvWall && !nal && !ch) {
    tag('cushions');
    [-0.55, 0.55].forEach((dz, i) => {
      const c = soft(4.14, 0.74, sC + dz, 0.13, 0.46, 0.46, mats.linenRaw, 0.07, false);
      c.rotation.set(0, i ? -0.12 : 0.12, -0.32);
    });
  }
  tag(null);
  {
    // Perchero de pared IKEA HÖVOLM de roble (57 cm, 6 pomos) a 1,70 m en la pared de la tele,
    // entre la tele y la esquina de la entrada, detrás de la puerta abierta: los abrigos cuelgan
    // sin tapar el cuadro eléctrico ni el telefonillo, que están en la pared de la puerta. Con el
    // sofá exento hay más pared libre; en la distribución de siempre va pegado a la esquina y las
    // prendas quedan por encima de la silla y del zapatero (93 cm).
    const rz = island ? 6.62 : big || va ? 6.92 : 6.75;
    tag('coatrack');
    soft(1.925, 1.7, rz, 0.05, 0.05, 0.57, mats.oakLeg, 0.01, false);
    for (let k = 0; k < 6; k++) cyl(1.965, 1.7, rz - 0.235 + k * 0.094, 0.014, 0.014, 0.035, mats.oakLeg, false).rotation.z = Math.PI / 2;
    if (island) {
      soft(1.985, 1.3, 6.48, 0.09, 0.78, 0.2, mats.moss, 0.03, false);
      soft(1.985, 1.33, 6.74, 0.09, 0.72, 0.18, mats.linenRaw, 0.03, false);
    } else {
      // Con la tele de 75" o en 'va' el perchero va pegado a la esquina (z 6,92), bien lejos de la tele y del BESTÅ.
      soft(1.985, 1.38, rz - (big ? 0.2 : 0.14), 0.09, 0.62, 0.2, mats.moss, 0.03, false);
      soft(1.985, 1.4, rz + (big ? -0.01 : 0.1), 0.09, 0.58, 0.18, mats.linenRaw, 0.03, false);
    }
    tag(null);
  }
  {
    // Zapatero volado IKEA BESTÅ 60 × 22 × 64 cm en la pared junto a la puerta de entrada (tramo de 65 cm),
    // colgado a 25 cm del suelo (y 0,25–0,89, alineado con el mueble volado de la tele) con la misma
    // puerta de palillería vertical BJÖRKÖVIKEN chapa de roble (606.386.10, 60 × 64 cm).
    tag('shoe');
    if (va) {
      const sw = 0.6,
        sd = 0.2,
        sh = 0.64,
        sy0 = 0.25,
        syc = sy0 + sh / 2,
        sx = 2.225,
        szBack = 7.22,
        slatDark = mats.slatDark || (mats.slatDark = new THREE.MeshStandardMaterial({ color: '#4a3a28', roughness: 0.72 }));
      // Carcasa blanca hueca (tapa, base, laterales, trasera y 3 baldas interiores)
      soft(sx, sy0 + 0.009, szBack - sd / 2, sw, 0.018, sd, mats.white, 0.003);
      soft(sx, sy0 + sh - 0.009, szBack - sd / 2, sw, 0.018, sd, mats.white, 0.003);
      soft(sx - sw / 2 + 0.009, syc, szBack - sd / 2, 0.018, sh - 0.036, sd, mats.white, 0.003);
      soft(sx + sw / 2 - 0.009, syc, szBack - sd / 2, 0.018, sh - 0.036, sd, mats.white, 0.003);
      soft(sx, syc, szBack - 0.006, sw - 0.036, sh - 0.036, 0.008, mats.white, 0.002, false);
      for (const shY of [sy0 + 0.16, sy0 + 0.32, sy0 + 0.48])
        soft(sx, shY, szBack - sd / 2 + 0.01, sw - 0.038, 0.014, sd - 0.03, mats.white, 0.002, false);
      // Puerta abatible BJÖRKÖVIKEN chapa de roble (60 × 64 cm), bisagras en el lado de la puerta (x = sx + sw/2)
      // para abrir hacia el centro sin rozar nunca el mueble volado de la tele ni el perchero.
      const doorPivot = new THREE.Group();
      doorPivot.position.set(sx + sw / 2 - 0.004, syc, szBack - sd - 0.01);
      parent.add(doorPivot);
      soft(-sw / 2 + 0.004, 0, 0, sw - 0.008, sh - 0.006, 0.016, slatDark, 0.002, false, doorPivot);
      for (let i = 0; i < 16; i++) {
        const lx = -(0.018 + i * 0.037);
        soft(lx, 0, -0.008, 0.026, sh - 0.008, 0.009, mats.oak, 0.002, false, doorPivot);
      }
      register({
        id: 'shoe-front-0',
        kind: 'custom',
        object: doorPivot,
        apply: (v) => {
          doorPivot.rotation.y = 1.65 * v;
        },
      });
    } else {
      soft(2.195, 0.465, 7.08, 0.49, 0.93, 0.28, mats.oakFoil, 0.006);
      [0.3, 0.7].forEach((y, k) => {
        const front = new THREE.Group();
        front.position.set(2.195, y - 0.185, 6.936);
        parent.add(front);
        soft(0, 0.185, 0, 0.43, 0.37, 0.012, mats.oakFoilFront, 0.004, false, front);
        soft(0, 0.38, 0.002, 0.41, 0.012, 0.01, mats.dark, 0.003, false, front);
        soft(0, 0.12, 0.07, 0.4, 0.012, 0.13, mats.dark, 0.003, false, front);
        register({ id: `shoe-front-${k}`, kind: 'tilt', object: front, open: -0.6 });
      });
      soft(2.195, 0.03, 6.945, 0.45, 0.05, 0.006, mats.dark, 0.002, false);
    }
    tag(null);
    // Rincón de red encima del zapatero solo en las propuestas antiguas; en 'va' va oculto dentro
    // del módulo central del mueble volado BESTÅ 180 bajo la tele, dejando el zapatero despejado.
    if (!va) {
      const plastic = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
        shell = plastic('#3a3d42', 0.55),
        gloss = plastic('#15171a', 0.12),
        led = new THREE.MeshBasicMaterial({ color: '#4fe08f' }),
        amber = new THREE.MeshBasicMaterial({ color: '#f0b23c' }),
        lan = plastic('#e3c02f', 0.6),
        silver = plastic('#c6c8ca', 0.4),
        rx = 2.06,
        rz = 7.14;
      soft(rx, 0.945, rz, 0.13, 0.014, 0.09, shell, 0.005, false);
      soft(rx, 1.035, rz, 0.2, 0.17, 0.042, shell, 0.012, false);
      soft(rx, 1.035, rz - 0.0215, 0.184, 0.154, 0.002, gloss, 0.001, false);
      [-0.06, -0.036, -0.012, 0.012, 0.036].forEach((dx, i) =>
        soft(rx + dx, 0.985, rz - 0.0232, 0.008, 0.004, 0.001, i === 4 ? amber : led, 0.0005, false),
      );
      for (let dx = -0.07; dx < 0.075; dx += 0.014)
        soft(rx + dx, 1.1205, rz, 0.006, 0.002, 0.026, gloss, 0.0005, false);
      for (const dx of [-0.075, 0.075])
        rod([rx + dx, 1.11, rz + 0.026], [rx + dx * 1.25, 1.25, rz + 0.03], 0.006, shell);
      // Miniordenador: caja de aluminio de 12,5 cm con frente oscuro, botón y piloto.
      const px = 2.3,
        pz = 7.1;
      soft(px, 0.955, pz, 0.125, 0.042, 0.125, silver, 0.01, false);
      soft(px, 0.955, pz - 0.0625, 0.115, 0.03, 0.002, gloss, 0.001, false);
      soft(px + 0.04, 0.955, pz - 0.0642, 0.008, 0.008, 0.001, silver, 0.0005, false);
      soft(px - 0.04, 0.955, pz - 0.0642, 0.005, 0.003, 0.001, led, 0.0005, false);
      for (const [fx, fz] of [
        [-0.045, -0.045],
        [0.045, -0.045],
        [-0.045, 0.045],
        [0.045, 0.045],
      ])
        cyl(px + fx, 0.933, pz + fz, 0.008, 0.008, 0.006, gloss, false);
      // Cable de red amarillo entre los dos y cables de corriente hacia la pared.
      rod([rx + 0.03, 0.938, rz + 0.03], [px - 0.02, 0.938, pz + 0.07], 0.003, lan);
      rod([rx - 0.03, 0.938, rz + 0.03], [rx - 0.03, 0.938, 7.215], 0.003, gloss);
      rod([px + 0.03, 0.938, pz + 0.062], [px + 0.03, 0.938, 7.215], 0.003, gloss);
    }
  }
  at(0, 0);
  // Cortinas IKEA DYTÅG de lino con barra de madera a 2,37 m, enmarcando la ventana del salón
  // (hueco 3,55–4,175) sin tapar el interruptor de la luz (x 3,41) ni chocar con el banco (z ≤ 7,14).
  tag('curtains');
  const cRod = rod([3.45, 2.37, 7.185], [4.335, 2.37, 7.185], 0.01, mats.oakLeg);
  cRod.userData.ceilingHung = true;
  for (const bx of [3.48, 4.31]) {
    const br = rod([bx, 2.37, 7.23], [bx, 2.37, 7.185], 0.008, mats.dark);
    br.userData.ceilingHung = true;
  }
  curtain(3.56, 7.185, 0.2, 2.32);
  curtain(4.215, 7.185, 0.23, 2.32);
  // Espejo IKEA NISSEDAL, blanco, 65 × 150, en la pared de enfrente de la ventana, al fondo del
  // salón donde empieza el pasillo (tramo libre de 1,45 entre las puertas del dormitorio 2 y la
  // cocina): se ve desde la ventana y el sofá, la refleja y lleva su luz hacia el pasillo.
  tag('mirror');
  soft(4.12, 1.2, 3.856, 0.65, 1.5, 0.03, mats.white || new THREE.MeshStandardMaterial({ color: '#f3f1ec' }), 0.006, false);
  soft(4.12, 1.2, 3.873, 0.57, 1.42, 0.004, new THREE.MeshStandardMaterial({ color: '#dfe6e8', metalness: 0.35, roughness: 0.06 }), 0.002, false);
  tag(null);
  // ── Dormitorios ──
  // Paño de cortina que cuelga de una barra y se corre: `x0` es el extremo fijo, `dir` hacia
  // dónde se extiende, `gathered` el ancho recogido y `full` el ancho corrida. Devuelve la malla
  // y `set(v)` con v = 0 recogida … 1 corrida. Corrida da sombra: tapa el sol y la luz del hueco.
  const drape = ({ x0, dir, top, z, gathered, full, mat }) => {
    const height = top - 0.03,
      geo = new THREE.PlaneGeometry(1, height, 60, 1),
      base = geo.attributes.position.array.slice(),
      mesh = add(geo, mat, x0, top - height / 2, z, false);
    mesh.userData.ceilingHung = true; // se oculta en maqueta: la barra queda por encima del corte
    const set = (v) => {
      const width = gathered + (full - gathered) * v,
        depth = 0.045 - 0.027 * v,
        p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = base[i * 3] + 0.5;
        p.setXYZ(i, dir * u * width, base[i * 3 + 1], depth * Math.sin(u * 9 * 2 * Math.PI));
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      mesh.castShadow = v > 0.15;
    };
    set(0);
    return { mesh, set };
  };
  // Zona de trabajo replegable contra una pared izquierda (en x = wallX): mesa abatible de pared
  // IKEA NORBERG (74 × 60 cm, blanca) y silla plegable acolchada IKEA FRÖSVI.
  // Recogidas, la mesa cuelga pegada a la pared y la silla queda plana (`foldedAt`: centro x, z y
  // si va contra la pared del fondo). Al pulsar la mesa o la silla se abren o se recogen las dos;
  // abierta estorba al andar y recogida no.
  const foldingDesk = ({ id, wallX, zc, foldedAt: [fx, fz, onNorthWall] }) => {
    const top = new THREE.Group();
    top.position.set(wallX + 0.025, 0.74, zc);
    parent.add(top);
    tag('desk');
    soft(wallX + 0.012, 0.7, zc, 0.02, 0.1, 0.5, mats.ikeaWhite, 0.004, false);
    soft(0.3, -0.01, 0, 0.6, 0.02, 0.74, mats.ikeaWhite, 0.005, false, top);
    soft(0.25, -0.035, 0, 0.3, 0.03, 0.04, mats.ikeaWhite, 0.004, false, top);
    // Silla plegable IKEA FRÖSVI (43 × 49 × 78 cm, asiento a 48): estructura de haya lacada en
    // blanco en tijera, asiento y travesaño alto del respaldo acolchados en gris jaspeado.
    tag('foldchair');
    const chair = new THREE.Group(),
      r = 0.011,
      lean = Math.atan2(0.42, 0.774);
    chair.position.set(wallX + 0.88, 0, zc);
    chair.rotation.y = Math.PI / 2;
    chair.userData.seat = { kind: 'chair' };
    parent.add(chair);
    soft(0, 0.47, -0.01, 0.38, 0.018, 0.36, mats.ikeaWhite, 0.004, false, chair);
    soft(0, 0.49, -0.01, 0.36, 0.028, 0.34, mats.frosvi, 0.012, false, chair);
    for (const [y, hgt, mat] of [
      [0.7, 0.13, mats.frosvi],
      [0.59, 0.035, mats.ikeaWhite],
    ])
      soft(
        0,
        y,
        -0.2 + 0.42 * (y / 0.78),
        0.37,
        hgt,
        mat === mats.frosvi ? 0.03 : 0.016,
        mat,
        0.008,
        false,
        chair,
      ).rotation.x = lean;
    for (const sd of [-1, 1]) {
      rod([sd * 0.2, 0.006, -0.2], [sd * 0.2, 0.78, 0.22], r, mats.ikeaWhite, chair);
      rod([sd * 0.185, 0.006, 0.24], [sd * 0.185, 0.47, -0.17], r, mats.ikeaWhite, chair);
    }
    for (const [y, dz] of [
      [0.13, -0.13],
      [0.13, 0.14],
    ])
      rod([-0.2, y, dz], [0.2, y, dz], 0.008, mats.ikeaWhite, chair);
    // Silla plegada: plana (88 × 43 × 8 cm) contra la pared.
    const folded = new THREE.Group();
    folded.position.set(fx, 0, fz);
    if (onNorthWall) folded.rotation.y = -Math.PI / 2;
    parent.add(folded);
    for (const dz of [-0.2, 0.2]) soft(0, 0.44, dz, 0.035, 0.88, 0.03, mats.ikeaWhite, 0.006, false, folded);
    for (const y of [0.13, 0.6]) soft(0, y, 0, 0.02, 0.035, 0.38, mats.ikeaWhite, 0.004, false, folded);
    soft(0.012, 0.36, 0, 0.04, 0.34, 0.36, mats.frosvi, 0.012, false, folded);
    soft(0.012, 0.78, 0, 0.035, 0.13, 0.36, mats.frosvi, 0.01, false, folded);
    tag(null);
    register({
      id,
      kind: 'custom',
      object: top,
      obstacle: [wallX, zc - 0.37, wallX + 0.62, zc + 0.37],
      apply: (v) => {
        top.rotation.z = (-Math.PI / 2) * (1 - v);
        chair.visible = v > 0.5;
        folded.visible = v <= 0.5;
      },
    });
    chair.userData.toggleId = folded.userData.toggleId = id;
  };
  // Canapé IKEA TJÅLLE, Bomstad blanco, con colchón VALEVÅG de 24 cm (se duerme a 65 cm). Caja
  // tapizada de L × W × 41 cm apoyada en el suelo, sin cabecero; la tapa se abre desde los pies
  // con pistones (bisagra en la cabeza) y al pulsarla sube con el colchón.
  // 135 × 190 → 197 × 142 cm; 160 × 200 → 207 × 167 cm. En local: largo en x, cabeza en +x.
  // `backCushions`: dos cojines de 65 × 65 de pie contra la pared, como respaldo.
  const tjalle = ({ x, z, rot = 0, L, W, id, bedTag, mattressTag, backCushions = false, skirt = false, boxMat = mats.ikeaWhite }) => {
    const g = new THREE.Group(),
      ml = L - 0.07,
      mw = W - 0.07;
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    parent.add(g);
    tag(bedTag);
    for (const sz of [-1, 1])
      soft(0, 0.205, sz * (W / 2 - 0.0175), L, 0.41, 0.035, boxMat, 0.01, false, g);
    for (const sx of [-1, 1])
      soft(sx * (L / 2 - 0.0175), 0.205, 0, 0.035, 0.41, mw, boxMat, 0.01, false, g);
    soft(0, 0.03, 0, ml, 0.02, mw, mats.lining, 0.004, false, g);
    for (const sz of [-1, 1])
      soft(0, 0.2, sz * (mw / 2 - 0.003), ml, 0.36, 0.006, mats.lining, 0.002, false, g);
    for (const sx of [-1, 1])
      soft(sx * (ml / 2 - 0.003), 0.2, 0, 0.006, 0.36, mw - 0.01, mats.lining, 0.002, false, g);
    // Cubrecanapé de fuelle beige (pendiente de elegir): faldón de tela que tapa la polipiel blanca
    // de la base sin impedir que se abra.
    if (skirt) {
      tag(null);
      const cloth = mats.skirt || (mats.skirt = fabric('#ddd3c1'));
      for (const sz of [-1, 1]) soft(0, 0.22, sz * (W / 2 + 0.006), L + 0.012, 0.36, 0.012, cloth, 0.004, false, g);
      for (const sx of [-1, 1]) soft(sx * (L / 2 + 0.006), 0.22, 0, 0.012, 0.36, W + 0.012, cloth, 0.004, false, g);
      tag(bedTag);
    }
    // Dentro del arcón: una caja y ropa de cama guardada.
    soft(0.45, 0.16, -0.3, 0.6, 0.24, 0.4, mats.oakFoil, 0.01, false, g);
    cushion(-0.35, 0.15, 0.2, 0.7, 0.5, 0.2, mats.cream, { e1: 0.6, e2: 0.3 }, g);
    soft(0, 0.205, 0, L, 0.41, W, mats.bomstad, 0.01, true, g).visible = false;
    const lid = new THREE.Group(),
      c = -ml / 2;
    lid.position.set(ml / 2, 0.41, 0);
    g.add(lid);
    soft(c, 0.012, 0, ml, 0.025, mw, mats.lidMesh, 0.006, false, lid);
    for (const dz of [-0.25, 0.25]) rod([-ml + 0.03, 0.02, dz], [-ml + 0.03, 0.1, dz], 0.006, mats.dark, lid);
    rod([-ml + 0.03, 0.1, -0.25], [-ml + 0.03, 0.1, 0.25], 0.006, mats.dark, lid);
    tag(mattressTag);
    cushion(c, 0.145, 0, ml, mw, 0.24, mats.mattress, { e1: 0.22, e2: 0.07, seamAt: -0.7, solid: true }, lid);
    // Ropa de cama (atrezo): almohadas en la cabeza, nórdico y manta a los pies. Al pulsarla
    // sale la ficha del colchón, que es lo que hay debajo.
    const pillowX = backCushions ? -0.52 : -0.3;
    // Para sentarse o tumbarse en el recorrido (app.js): la cama y dónde están sus almohadas.
    g.userData.seat = { kind: 'bed', pillows: [] };
    for (const s of [-1, 1]) {
      const pillow = cushion(
        pillowX,
        0.325,
        (s * mw) / 4,
        0.42,
        mw / 2 - 0.08,
        0.15,
        mats.cream,
        { e1: 0.8, e2: 0.3 },
        lid,
      );
      pillow.rotation.y = s * 0.05;
      g.userData.seat.pillows.push(pillow);
    }
    if (backCushions) {
      tag('backcushion');
      for (const s of [-1, 1]) {
        const big = cushion(
          -0.15,
          0.56,
          (s * mw) / 4,
          0.64,
          0.64,
          0.2,
          mats.beigeWeave,
          { e1: 0.7, e2: 0.3 },
          lid,
        );
        big.rotation.z = Math.PI / 2 - 0.22;
      }
      tag(mattressTag);
    }
    // Funda nórdica de lino lavado, sin blanquear, que cae por los lados y los pies, y una manta
    // de punto beige doblada a los pies.
    const linen = mats.bedLinen || (mats.bedLinen = Object.assign(fabric('#e9e1d3'), { map: melange, bumpScale: 0.008 })),
      dl = ml - 0.4,
      duvet = cushion(-0.4 - dl / 2, 0.275, 0, dl, mw + 0.06, 0.11, linen, { e1: 0.45, e2: 0.1, seam: false }, lid);
    duvet.rotation.y = 0.01;
    for (const sz of [-1, 1]) {
      const side = soft(-0.4 - dl / 2, 0.19, sz * (mw / 2 + 0.05), dl, 0.2, 0.02, linen, 0.008, false, lid);
      side.rotation.x = sz * 0.06;
    }
    soft(-ml - 0.02, 0.19, 0, 0.02, 0.2, mw + 0.1, linen, 0.008, false, lid);
    const knit = mats.knitThrow || (mats.knitThrow = Object.assign(fabric('#cbbca4'), { bumpScale: 0.012 }));
    soft(-ml + 0.32, 0.345, 0, 0.46, 0.025, mw + 0.14, knit, 0.01, false, lid);
    tag(null);
    register({ id, kind: 'tilt', axis: 'z', object: lid, open: -0.62 });
  };
  Object.assign(mats, {
    bomstad: new THREE.MeshStandardMaterial({ color: '#efece5', roughness: 0.7 }),
    lidMesh: new THREE.MeshStandardMaterial({ color: '#8a8a86', roughness: 0.95 }),
    lining: new THREE.MeshStandardMaterial({ color: '#232323', roughness: 1 }),
    mattress: Object.assign(fabric('#f6f5f1'), { map: melange }),
    ikeaWhite: new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.45 }),
    hueso: new THREE.MeshStandardMaterial({ color: '#ece8dd', roughness: 0.5 }),
    korgmott: Object.assign(fabric('#ddd3c1'), { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    knisa: Object.assign(fabric('#ddd7ca'), { map: melange }),
    // Se define aquí porque la silla plegable se dibuja ya en el dormitorio 1.
    frosvi: Object.assign(fabric('#8b8e92'), { map: melange }),
  });

  // ── Dormitorio 1 (2,72 × 3,695 m medidos), con muebles reales de IKEA (16/11/2026) ──
  // Datos del piso (foto): armario empotrado de dos hojas correderas en la pared del fondo,
  // puerta que abre contra la pared derecha, enchufes en la pared izquierda y balcón enfrente.
  // La cama solo puede ir atravesada con la cabeza en la pared izquierda: las otras tres paredes
  // tienen el balcón, el armario y la puerta. Se trabaja mucho desde la cama, así que lleva
  // un cabecero acolchado donde apoyar la espalda.
  // Muebles (BED1_LAYOUTS en app.js). La cama es de 160 × 200, centrada entre las dos columnas de
  // enchufes y apliques del cabecero; a cada lado queda 1 m. El rincón entre la puerta del balcón
  // y la pared de enfrente tiene que quedar libre: es donde descansa la hoja del balcón abierta
  // (a 90° deja 30 cm entre su canto y la esquina de la cama) y por donde se pasa.
  //  · 'desk' (elegida): escritorio fijo TONSTAD 75 × 60 en el lado del balcón, pegado a la cama,
  //    que hace de mesilla, con una silla BERGMUND; en el lado del armario, cómoda STORKLINTA de
  //    3 cajones (70 × 50 × 75), de la misma altura que el escritorio.
  //  · 'desknight': igual, con la mesita STORKLINTA de 40 en vez de la cómoda.
  //  · 'sym' (anterior): mesa abatible NORBERG y una balda LACK a cada lado.
  {
    const king = bed1Layout !== 'queen',
      // 'sym': una balda LACK a cada lado; la cama se corre 6 cm hacia el armario para que quepan
      // la balda y la mesa abatible (74) en el lado del balcón.
      sym = bed1Layout === 'sym',
      fixedDesk = bed1Layout === 'desk' || bed1Layout === 'desknight',
      dresser = bed1Layout === 'desk',
      L = king ? 1.92 : 1.92,
      W = king ? 1.52 : 1.37,
      x0 = 0.06,
      // Centrada entre las dos columnas de enchufes del cabecero (de 0,98 a 2,69 del balcón).
      // Pikolin Naturbox 2.0 Natural AP 150 × 190 + Sella Cell (comprado 14/12/2026): deja ~74 cm
      // a los pies y ~9 cm libres a cada lado hasta los enchufes.
      zc = sym ? 1.895 : 1.835,
      z0 = zc - W / 2,
      z1 = zc + W / 2;
    tjalle({
      x: x0 + L / 2,
      z: zc,
      rot: Math.PI,
      L,
      W,
      id: 'bed1-canape',
      bedTag: king ? 'bed1-bed' : 'bed',
      mattressTag: king ? 'bed1-mattress' : 'mattress',
      boxMat: mats.oak,
    });
    contact(x0 + L / 2, zc, L + 0.15, W + 0.15);
    {
      // Cabecero IKEA LJUSFJÄLLET, Knisa beige claro: panel acolchado de 5 cm de grosor con las
      // esquinas de arriba redondeadas y funda que se quita y se lava; va sobre patas, entre la
      // pared y la cama. Es donde se apoya la espalda (con las almohadas) para trabajar sentado.
      tag('headboard');
      const hw = king ? 1.65 : 1.45,
        panel = slab(0.035, 0.74, zc, 0.92, hw, 0.09, 0.05, mats.knisa);
      panel.rotation.z = Math.PI / 2;
      for (const dz of [-hw / 2 + 0.2, hw / 2 - 0.2])
        cyl(0.035, 0.14, zc + dz, 0.014, 0.014, 0.28, mats.dark, false);
      tag(null);
    }
    // Apliques IKEA AKTERSPRING instalación fija (Ø15 × 17 cm fondo, vidrio blanco ópalo + latón cepillado):
    // Dos apliques verticales IKEA NYMÅNE blanco mate (603.978.61, Ø7 × 34 cm, 2× GU10 arriba/abajo)
    // centrados en las dos salidas de cable (z 0,90 y 2,76 → 179 cm libres, 7 cm de margen al cabecero LJUSFJÄLLET 165 cm).
    tag('walllamp');
    {
      const glow =
        mats.warmGlow ||
        (mats.warmGlow = new THREE.MeshStandardMaterial({
          color: '#fff8e6',
          roughness: 0.25,
          emissive: '#ffdf9e',
          emissiveIntensity: 0.65,
        }));
      for (const lz of [0.9, 2.76]) {
        // Placa mural discreta + brazo corto + cilindro vertical blanco mate (Ø7 × 34 cm, y 1,05–1,39)
        soft(0.012, 1.22, lz, 0.016, 0.11, 0.055, mats.ikeaWhite, 0.003, false);
        soft(0.036, 1.22, lz, 0.036, 0.022, 0.022, mats.ikeaWhite, 0.002, false);
        cyl(0.068, 1.22, lz, 0.035, 0.035, 0.34, mats.ikeaWhite, true);
        // Difusores cálidos arriba y abajo del tubo (2× GU10)
        cyl(0.068, 1.391, lz, 0.031, 0.031, 0.006, glow, false);
        cyl(0.068, 1.049, lz, 0.031, 0.031, 0.006, glow, false);
      }
    }
    tag(null);
    // Mesita IKEA STORKLINTA, efecto roble: 40 × 50 × 53 cm, dos cajones con tirador integrado.
    // Una sola, en el lado del armario.
    if (sym) {
      // Dos baldas IKEA LACK de 30 × 26, efecto roble tinte blanco, a 60 cm (justo bajo el colchón,
      // que queda a 65): de mesilla a cada lado.
      const lack = mats.lackOak || (mats.lackOak = new THREE.MeshStandardMaterial({ color: '#e2d6c3', roughness: 0.6 }));
      tag('bedshelf');
      for (const sz of [z0 - 0.152, z1 + 0.152]) {
        soft(0.13, 0.6, sz, 0.26, 0.05, 0.3, lack, 0.006, true);
        cyl(0.11, 0.66, sz + 0.05, 0.035, 0.03, 0.07, mats.porcelain, false);
      }
      soft(0.14, 0.635, z1 + 0.13, 0.15, 0.022, 0.2, mats.linenRaw, 0.004, false);
      // Debajo de cada balda, una cesta IKEA FLÅDIS de junco (Ø25 × 32) en el suelo.
      tag('basket');
      for (const sz of [z0 - 0.152, z1 + 0.152]) {
        cyl(0.15, 0.16, sz, 0.125, 0.115, 0.32, mats.rattan, true);
        cyl(0.15, 0.322, sz, 0.127, 0.127, 0.012, mats.bamboo, false);
      }
      tag(null);
    }
    (sym || dresser ? [] : [2.98]).forEach((nz) => {
      // Cómoda moderna IKEA BESTÅ / HEDEVIKEN 60 × 42 × 66,2 cm 100 % madera natural (carcasa efecto
      // roble 102.473.79 + tapa chapa roble 205.199.73 + 2 frentes HEDEVIKEN chapa de roble natural
      // sin tiradores push-open, 175 €): a juego exacto con el canapé Pikolin Naturbox Natural y TONSTAD.
      tag('nightstand');
      const g = new THREE.Group();
      g.position.set(0.22, 0, nz);
      g.rotation.y = Math.PI / 2;
      parent.add(g);
      // Carcasa efecto roble 60 × 40 × 64 cm
      soft(0, 0.32, -0.01, 0.6, 0.64, 0.4, mats.oakApron, 0.004, true, g);
      // Panel superior chapa de roble natural 60 × 42 × 2,2 cm (y 0,64–0,662)
      soft(0, 0.651, 0, 0.6, 0.022, 0.42, mats.oak, 0.004, true, g);
      // 2 frentes lisos HEDEVIKEN chapa de roble natural sin tiradores (38 cm abajo + 26 cm arriba)
      soft(0, 0.19, 0.2, 0.594, 0.374, 0.018, mats.oak, 0.003, false, g);
      soft(0, 0.51, 0.2, 0.594, 0.254, 0.018, mats.oak, 0.003, false, g);
      soft(0, 0.38, 0.201, 0.594, 0.004, 0.004, mats.dark, 0.001, false, g);
      if (fixedDesk) {
        soft(-0.08, 0.674, 0.02, 0.2, 0.024, 0.15, mats.linenRaw, 0.004, false, g);
        cyl(0.14, 0.704, -0.06, 0.03, 0.026, 0.08, mats.porcelain, false, g);
      } else {
        cyl(0, 0.684, 0, 0.05, 0.06, 0.05, mats.porcelain, false, g);
        cyl(0, 0.81, 0, 0.09, 0.11, 0.16, mats.cream, false, g);
      }
      tag(null);
    });
    // Zona de trabajo en la pared del cabecero, entre la cama y el balcón: escritorio moderno IKEA TONSTAD
    // chapa de roble cepillado (75 × 60 × 75 cm) + silla totalmente tapizada TONSTAD Fridtuna beige claro.
    if (fixedDesk) {
      const dz = 0.505,
        dx = 0.31;
      tag('bed1desk');
      // Tablero superior chapa de roble 75 × 60 × 2,4 cm a 75 cm
      soft(dx, 0.738, dz, 0.6, 0.024, 0.75, mats.oak, 0.004, true);
      // Faldón con cajón integrado bajo tablero (y 0,64–0,726) y uñero fresado limpio
      soft(dx - 0.01, 0.683, dz, 0.55, 0.086, 0.69, mats.oakApron, 0.003, false);
      soft(dx + 0.27, 0.683, dz, 0.016, 0.078, 0.65, mats.oak, 0.003, false);
      soft(dx + 0.28, 0.716, dz, 0.004, 0.012, 0.24, mats.dark, 0.001, false);
      // 4 patas rectas estilizadas de roble claro
      for (const sx of [-0.27, 0.27])
        for (const sz of [-0.345, 0.345]) soft(dx + sx, 0.365, dz + sz, 0.034, 0.73, 0.034, mats.oakLeg, 0.004, false);
      contact(dx, dz, 0.66, 0.82);
      // Atrezo: portátil cerrado y una taza.
      soft(dx - 0.02, 0.758, dz - 0.08, 0.23, 0.016, 0.33, mats.metal, 0.006, false);
      cyl(dx - 0.14, 0.795, dz + 0.22, 0.04, 0.035, 0.09, mats.porcelain, false);
      // Silla tapizada IKEA BERGMUND efecto roble / Tibbleby beige claro (52 × 59 × 95 cm, 85 €):
      // silla normal cómoda con respaldo alto lumbar, reutilizable en el salón cuando hay invitados.
      tag('bed1chair');
      {
        const cg = new THREE.Group(),
          uphol = mats.tonstadBeige || (mats.tonstadBeige = Object.assign(fabric('#ddd4c4'), { map: melange, bumpScale: 0.005 }));
        cg.position.set(dx + 0.43, 0, dz);
        cg.rotation.y = Math.PI / 2;
        cg.userData.seat = { kind: 'chair' };
        parent.add(cg);
        // 4 patas efecto roble claro
        for (const sx of [-0.21, 0.21]) {
          rod([sx, 0.45, -0.19], [sx * 1.05, 0.01, -0.21], 0.016, mats.oakLeg, cg);
          rod([sx, 0.45, 0.2], [sx * 1.05, 0.01, 0.26], 0.016, mats.oakLeg, cg);
        }
        // Asiento tapizado mullido (50 × 44 cm a 47 cm) + respaldo alto curvado lumbar hasta 95 cm
        soft(0, 0.46, 0.01, 0.5, 0.075, 0.45, uphol, 0.025, true, cg);
        const br = soft(0, 0.725, 0.22, 0.47, 0.47, 0.065, uphol, 0.028, true, cg);
        br.rotation.x = 0.11;
      }
      tag(null);
      if (dresser) {
        // Cómoda IKEA STORKLINTA de 3 cajones, efecto roble: 70 × 50 × 75 cm (cajones de 61 × 40
        // por dentro). En el lado del armario, a 5 cm de la cama: hace de mesilla y queda a la
        // altura del escritorio. Deja 27 cm hasta las puertas correderas del armario.
        const cz = z1 + 0.05 + 0.35;
        tag('dresser');
        soft(0.26, 0.375, cz, 0.5, 0.75, 0.7, mats.oakFoil, 0.006, true);
        soft(0.26, 0.757, cz, 0.5, 0.014, 0.7, mats.oakFoil, 0.004, false);
        for (const y of [0.135, 0.375, 0.615]) {
          soft(0.512, y, cz, 0.006, 0.228, 0.68, mats.oakFoilFront, 0.003, false);
          soft(0.513, y + 0.108, cz, 0.006, 0.012, 0.66, mats.dark, 0.002, false);
        }
        contact(0.26, cz, 0.56, 0.76);
        // Atrezo: dos libros y un vaso.
        soft(0.2, 0.778, cz - 0.2, 0.16, 0.028, 0.22, mats.linenRaw, 0.004, false);
        soft(0.2, 0.803, cz - 0.2, 0.15, 0.022, 0.2, mats.moss, 0.004, false);
        cyl(0.3, 0.8, cz - 0.02, 0.032, 0.028, 0.08, mats.porcelain, false);
        tag(null);
      }
      if (!dresser) {
        // Cajonera IKEA LILLBERGET (70 × 43 × 68 cm, blanca, 3 cajones) dentro del módulo derecho del armario
        // empotrado (82,5 × 52 cm útiles): cabe holgada sin rozar las correderas.
        tag('wardrobedrawers');
        const wx = 1.2375,
          wz = 4.0;
        soft(wx, 0.34, wz, 0.7, 0.68, 0.43, mats.white || mats.cream, 0.006, false);
        for (const y of [0.12, 0.34, 0.56]) {
          soft(wx, y, wz - 0.217, 0.66, 0.195, 0.006, mats.cream, 0.003, false);
          soft(wx, y + 0.08, wz - 0.221, 0.16, 0.012, 0.008, mats.metal, 0.003, false);
        }
        tag(null);
      }
    } else foldingDesk({ id: 'bed1-desk', wallX: 0, zc: sym ? 0.377 : 0.52, foldedAt: [0.4, 0.035, true] });
    // Cine en la cama. Balda de pared IKEA LACK de 110 × 26 cm (hasta 10 kg) centrada sobre el
    // cabecero, con la cara de arriba a 1,75 m: queda por encima de la cabeza al sentarse en la
    // cama. En el centro, el proyector Anker Nebula P1i (18 × 20 × 23 cm con su pie basculante),
    // en el eje de la cama y de la pared de enfrente, para no tener que corregir la imagen. Las
    // películas le llegan por la red desde el miniordenador, que está en el salón.
    tag('shelf');
    soft(0.13, 1.725, zc, 0.26, 0.05, 1.1, mats.ikeaWhite, 0.004, false);
    tag(null);
    {
      tag('projector');
      const body = soft(0.14, 1.88, zc, 0.19, 0.15, 0.17, mats.dark, 0.03, false);
      soft(0.14, 1.78, zc, 0.13, 0.06, 0.13, mats.dark, 0.015, false);
      cyl(0.238, 1.89, zc, 0.032, 0.032, 0.012, mats.alu, false).rotation.z = Math.PI / 2;
      tag(null);
      // Imagen en la pared de los pies: desde 2,36 m, con relación de tiro 1,25, mide
      // 1,89 × 1,06 m (unas 85"), con el borde de abajo a 97 cm para que la cama no la tape.
      // app.js la aclara u oscurece según la luz del dormitorio (`screen`): un proyector solo
      // se ve bien a oscuras. El haz se dibuja muy tenue para ver por dónde pasa.
      const frame = document.createElement('canvas');
      frame.width = 640;
      frame.height = 360;
      const c = frame.getContext('2d'),
        dusk = c.createLinearGradient(0, 0, 0, 360);
      dusk.addColorStop(0, '#16243f');
      dusk.addColorStop(0.55, '#c8693f');
      dusk.addColorStop(0.7, '#f1b25c');
      c.fillStyle = dusk;
      c.fillRect(0, 0, 640, 360);
      c.fillStyle = '#ffe9b8';
      c.beginPath();
      c.arc(430, 235, 26, 0, Math.PI * 2);
      c.fill();
      for (const [color, base, amp, freq] of [
        ['#5b3140', 250, 34, 0.011],
        ['#2a1c2c', 285, 26, 0.02],
        ['#0e0c14', 318, 14, 0.035],
      ]) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, 360);
        for (let x = 0; x <= 640; x += 8)
          c.lineTo(x, base - amp * Math.sin(x * freq + base) - amp * 0.4 * Math.sin(x * freq * 2.7));
        c.lineTo(640, 360);
        c.fill();
      }
      const film = bakeTexture(frame);
      film.colorSpace = THREE.SRGBColorSpace;
      const iw = 1.89,
        ih = 1.06,
        iy = 1.5,
        image = new THREE.Mesh(
          new THREE.PlaneGeometry(iw, ih),
          new THREE.MeshBasicMaterial({ map: film, transparent: true, opacity: 0, toneMapped: false }),
        );
      image.position.set(2.716, iy, zc);
      image.rotation.y = -Math.PI / 2;
      const lens = [0.245, 1.89, zc],
        corners = [
          [2.71, iy - ih / 2, zc - iw / 2],
          [2.71, iy - ih / 2, zc + iw / 2],
          [2.71, iy + ih / 2, zc + iw / 2],
          [2.71, iy + ih / 2, zc - iw / 2],
        ],
        beamGeo = new THREE.BufferGeometry();
      beamGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          corners.flatMap((corner, i) => [...lens, ...corner, ...corners[(i + 1) % 4]]),
          3,
        ),
      );
      const beam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: '#fff1d6',
          transparent: true,
          opacity: 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      for (const o of [image, beam]) {
        o.userData.nonSolid = o.userData.ceilingHung = true;
        o.castShadow = o.receiveShadow = false;
        parent.add(o);
      }
      register({
        id: 'bed1-projector',
        kind: 'custom',
        object: body,
        screen: 'bed1',
        image,
        apply: (v) => (image.visible = beam.visible = v > 0.01),
      });
    }
    // Sin cortinas: la puerta del balcón tiene persiana (app.js) y el aire acondicionado ocupa el
    // sitio de la barra.
    // ── Balcón del dormitorio 1 (1,90 × 0,76 m, x 0,73–2,63, z −0,90 a −0,14) ──
    {
      const acacia = mats.acacia || (mats.acacia = new THREE.MeshStandardMaterial({ color: '#9c6b43', roughness: 0.65 })),
        cane = mats.cane || (mats.cane = new THREE.MeshStandardMaterial({ color: '#c8ab79', roughness: 0.88 })),
        warmBulb = new THREE.MeshBasicMaterial({ color: '#fff1c4' });
      // Suelo exterior encajable IKEA UTLÄNGAN marrón (2 packs = 1,80 m²)
      tag('balconydeck');
      soft(1.68, 0.012, -0.51, 1.86, 0.024, 0.74, acacia, 0.004, false);
      for (let sx = 0.85; sx <= 2.55; sx += 0.3)
        soft(sx, 0.025, -0.51, 0.006, 0.004, 0.73, mats.dark, 0.001, false);
      // Cañizo natural de bambú (1 × 3 m) por dentro de la barandilla (sustituye la malla verde)
      tag('balconyscreen');
      soft(1.68, 0.49, -0.875, 1.86, 0.96, 0.018, cane, 0.004, false);
      for (const sx of [0.77, 2.59]) soft(sx, 0.49, -0.51, 0.018, 0.96, 0.73, cane, 0.004, false);
      // Mesa plegable de balcón IKEA TORPARÖ blanca (50 × 35 cm) colgada de la barandilla (clicable)
      tag('balconytable');
      const btPivot = new THREE.Group();
      btPivot.position.set(1.68, 0.74, -0.855);
      parent.add(btPivot);
      // Ganchos fijos a la barandilla
      for (const dx of [-0.18, 0.18]) {
        rod([1.68 + dx, 0.74, -0.86], [1.68 + dx, 1.01, -0.86], 0.008, mats.white);
        rod([1.68 + dx, 1.01, -0.86], [1.68 + dx, 1.01, -0.92], 0.008, mats.white);
      }
      soft(0, 0, 0.175, 0.5, 0.02, 0.35, mats.white, 0.006, true, btPivot);
      cyl(0.08, 0.055, 0.18, 0.035, 0.03, 0.09, mats.porcelain, false, btPivot);
      register({
        id: 'balcony-table',
        kind: 'custom',
        object: btPivot,
        apply: (v) => {
          btPivot.rotation.x = 1.48 * v;
        },
      });
      // Dos sillas plegables cómodas IKEA NÄMMARÖ (49 × 50 × 81 cm, acacia tinte marrón claro)
      // con cojines gruesos KUDDARNA (44 × 44 × 7 cm, beige grisáceo), una a cada lado de TORPARÖ.
      tag('balconychairs');
      const kuddarna = mats.kuddarna || (mats.kuddarna = Object.assign(fabric('#cfc7ba'), { map: melange, bumpScale: 0.006 }));
      for (const [sx, rot] of [
        [1.04, -Math.PI / 2 + 0.25],
        [2.32, Math.PI / 2 - 0.25],
      ]) {
        const sc = new THREE.Group();
        sc.position.set(sx, 0.024, -0.5);
        sc.rotation.y = rot;
        sc.userData.seat = { kind: 'chair' };
        parent.add(sc);
        // Estructura plegable de madera de acacia (listones anchos)
        for (let i = 0; i < 4; i++)
          soft(0, 0.43, -0.15 + i * 0.1, 0.44, 0.018, 0.08, acacia, 0.004, true, sc);
        // Cojín mullido KUDDARNA 44 × 44 × 7 cm beige grisáceo sobre el asiento
        soft(0, 0.475, 0, 0.43, 0.068, 0.42, kuddarna, 0.025, true, sc);
        // Respaldo alto ergonómico (hasta 81 cm) de 3 listones anchos de acacia
        for (const [y, zOff] of [[0.6, 0.2], [0.7, 0.22], [0.79, 0.24]])
          soft(0, y, zOff, 0.44, 0.075, 0.018, acacia, 0.004, false, sc);
        // Patas plegables de acacia
        for (const lx of [-0.225, 0.225]) {
          rod([lx, 0.01, -0.2], [lx, 0.81, 0.24], 0.016, acacia, sc);
          rod([lx, 0.01, 0.2], [lx, 0.44, -0.18], 0.016, acacia, sc);
        }
      }
      // 2 maceteros colgantes de terracota en los extremos de la barandilla + guirnalda solar SOLVINDEN
      tag('balconylight');
      for (const px of [0.98, 2.38]) {
        soft(px, 0.9, -0.82, 0.32, 0.15, 0.15, mats.terracotta, 0.02, false);
        for (let i = 0; i < 6; i++) {
          const bx = px - 0.11 + i * 0.044;
          ball(bx, 1.03 + (i % 2) * 0.04, -0.82 + ((i % 3) - 1) * 0.025, 0.055, 0.075, 0.05, i % 2 ? mats.leaf : mats.leafLight);
        }
      }
      for (let i = 0; i < 10; i++) {
        const bx = 0.85 + i * 0.185;
        ball(bx, 0.985, -0.87, 0.016, 0.016, 0.016, warmBulb);
      }
      tag(null);
    }
  }

  at(0.085, 0);
  // ── Dormitorio 2 (2,10 × 3,74 m medidos), con muebles reales de IKEA y Amazon ──
  // Datos del piso, de sus dos fotos (anuncio y tasación): ventana de dos hojas batientes en la
  // pared de la calle, algo a la derecha del centro, con el aire acondicionado encima; puerta
  // junto a la pared izquierda (la hoja abre contra ella); un enchufe doble abajo en la pared
  // derecha, a unos 85 cm de la pared de la entrada, y otro en la pared de la ventana, en su
  // extremo derecho. Los dos enchufes están a la derecha: por eso la mesa va siempre a ese lado.
  // La cama es siempre el canapé de 135 atravesado en la ventana, con la cabeza a la derecha.
  // Distribución elegida por el comprador (01/12/2026): mesa junto a la cama (su extremo hace de
  // mesilla para el móvil y recibe más luz) y armario en el rincón de la entrada, con la trasera
  // en la pared derecha: se usa desde el paso de la puerta.
  // Descartadas: armario junto a la cama con la mesa en el rincón de la entrada (la primera);
  // armario girado de espaldas a la pared de la puerta (no gana sitio: entre el colchón y esa
  // pared hay 2,19 m y harían falta 2,43); mesa de cara a la ventana (no deja pasar a la cama) y
  // mesa bajo la ventana con cama de 105 al fondo (no quiere una cama más estrecha).
  // A la cama atravesada solo se entra por un lado largo: a los pies quedan 13 cm.
  Object.assign(mats, {
    blind: Object.assign(fabric('#e2dccd'), { side: THREE.DoubleSide }),
    alu: new THREE.MeshStandardMaterial({ color: '#c6c8ca', roughness: 0.4 }),
    mirrorTint: new THREE.MeshStandardMaterial({ color: '#d3e0e4', roughness: 0.15 }),
  });
  // Dónde va cada pieza. `rot` gira la pieza sobre el suelo; `park` es adónde se aparta la silla
  // cuando la mesa sube (en el sistema de la mesa: x hacia el fondo de la mesa, z a lo largo) y
  // `shift`, cuánto se sienta uno desviado del centro de la mesa.
  const plan = {
    // PAX alto de 75 × 60 × 236 cm fuera del descuelgue de la viga (que sale 19 cm de la pared de la puerta):
    // va de z 2,79 a 3,54 (centro 3,165), dejando libre el rincón de 20 cm bajo la viga (z 3,54–3,74)
    // y 9 cm de respiro hasta el escritorio TROTTEN (z 1,50–2,70).
    desk: { x: 4.48, z: 2.1, park: [-1.21, 0.22] },
    rack: { x: 4.54, z: 3.165 },
  };
  // Canapé Pikolin Naturbox 2.0 Natural AP 135 × 190 + colchón Sella Cell (comprado 14/12/2026)
  // + cabecero al suelo IKEA LJUSFJÄLLET 140 Knisa beige claro (145 × 5 × 114 cm, 159 €).
  tjalle({ x: 3.8, z: 0.745, L: 1.92, W: 1.37, id: 'bed2-canape', bedTag: 'bed', mattressTag: 'mattress', boxMat: mats.oak });
  contact(3.8, 0.745, 2.04, 1.54);
  tag('headboard2');
  {
    const hbMat = mats.knisaBeige || (mats.knisaBeige = Object.assign(fabric('#dfd8cc'), { map: melange, bumpScale: 0.005 }));
    // Patas al suelo + panel acolchado 145 × 5 × 114 cm pegado a la pared derecha (x 4,77–4,82)
    for (const lz of [0.14, 1.35]) soft(4.795, 0.16, lz, 0.036, 0.32, 0.036, mats.dark, 0.004, false);
    soft(4.795, 0.72, 0.745, 0.05, 0.84, 1.45, hbMat, 0.024, true);
  }
  tag(null);
  // Armario alto cerrado IKEA PAX 75 × 60 × 236 blanco con puertas FORSAND 50 × 229 + 25 × 229 cm
  // e interior KOMPLEMENT 75 × 58 (fuera de la viga, aprovecha toda la altura hasta el techo).
  const rack = ({ x, z, rot = 0 }) => {
    const G = new THREE.Group();
    G.position.set(x, 0, z);
    G.rotation.y = rot;
    parent.add(G);
    tag('rack');
    const D = 0.58,
      W = 0.75,
      H = 2.36,
      front = -D / 2,
      inner = W - 0.04,
      clothes = [mats.moss, mats.cream, mats.dark, mats.ochre, mats.sofaGrey, mats.sage, mats.upholstery],
      garment = (gz, hang, half, mat) => {
        const shape = new THREE.Shape();
        rod([0, 1.945, gz], [0, 1.88, gz], 0.003, mats.alu, G);
        shape.moveTo(-0.035, 0);
        shape.lineTo(0.035, 0);
        shape.lineTo(half, -0.075);
        shape.lineTo(half - 0.012, -0.3);
        shape.lineTo(half, -hang);
        shape.lineTo(-half, -hang);
        shape.lineTo(-half + 0.012, -0.3);
        shape.lineTo(-half, -0.075);
        shape.closePath();
        add(
          new THREE.ExtrudeGeometry(shape, {
            depth: 0.014,
            bevelEnabled: true,
            bevelSize: 0.008,
            bevelThickness: 0.008,
            bevelSegments: 3,
          }),
          mat,
          0,
          1.88,
          gz - 0.007,
          false,
          G,
        );
      },
      pile = (pz, y, n, w = 0.24) => {
        for (let i = 0; i < n; i++)
          soft(
            -0.03,
            y + 0.022 + i * 0.045,
            pz,
            0.36,
            0.042,
            w,
            clothes[(i * 2 + n) % clothes.length],
            0.016,
            false,
            G,
          );
      };
    for (const sd of [-1, 1])
      soft(0, H / 2, sd * (W / 2 - 0.009), D, H, 0.018, mats.ikeaWhite, 0.003, false, G);
    soft(D / 2 - 0.006, H / 2, 0, 0.006, H, inner, mats.ikeaWhite, 0.002, false, G);
    soft(0, H - 0.009, 0, D, 0.018, inner, mats.ikeaWhite, 0.003, false, G);
    soft(0, 0.035, 0, D, 0.07, inner, mats.ikeaWhite, 0.003, false, G);
    for (const y of [2.05, 0.62, 0.32]) soft(0, y, 0, D - 0.02, 0.018, inner, mats.ikeaWhite, 0.003, false, G);
    rod([0, 1.95, -inner / 2], [0, 1.95, inner / 2], 0.012, mats.alu, G);
    // 75 cm de barra: prendas largas a la izquierda y cortas a la derecha
    [1.12, 1.04, 1.15, 1.02].forEach((hang, i) => garment(-0.28 + i * 0.075, hang, 0.22, clothes[(i * 3) % 7]));
    [0.68, 0.62, 0.66, 0.6].forEach((hang, i) =>
      garment(0.05 + i * 0.07, hang, 0.2 - (i % 2) * 0.012, clothes[(i * 2 + 1) % 7]),
    );
    pile(0.16, 0.629, 7, 0.28);
    pile(-0.16, 0.329, 4, 0.28);
    pile(0.16, 0.329, 4, 0.28);
    soft(0, 2.16, -0.14, 0.4, 0.16, 0.3, mats.oakFoil, 0.008, false, G);
    soft(0, 2.14, 0.17, 0.36, 0.12, 0.24, mats.cream, 0.03, false, G);
    const drawer = new THREE.Group();
    G.add(drawer);
    soft(front + 0.009, 0.18, 0, 0.018, 0.2, inner - 0.006, mats.ikeaWhite, 0.004, false, drawer);
    soft(0, 0.15, 0, D - 0.06, 0.13, inner - 0.05, mats.ikeaWhite, 0.004, false, drawer);
    soft(-0.03, 0.235, -0.16, 0.38, 0.04, 0.26, mats.cream, 0.015, false, drawer);
    soft(-0.03, 0.235, 0.16, 0.38, 0.04, 0.26, mats.sofaGrey, 0.015, false, drawer);
    soft(0, H / 2, 0, D, H, W, mats.ikeaWhite, 0.01, true, G).visible = false;
    contact(0, 0, D + 0.1, W + 0.1, G);
    // Dos puertas espejo continuas ÅHEIM (50 × 229 lado escritorio + 25 × 229 lado puerta) con tiradores de canto BILLSBRO.
    const mirrorGlass =
      mats.paxMirror ||
      (mats.paxMirror = new THREE.MeshStandardMaterial({ color: '#d9e3e8', metalness: 0.82, roughness: 0.09 }));
    [
      { k: 0, w: 0.495, hingeZ: -W / 2 + 0.002, dir: 1, openSign: -1, mirror: true },
      { k: 1, w: 0.245, hingeZ: W / 2 - 0.002, dir: -1, openSign: 1, mirror: true },
    ].forEach(({ k, w, hingeZ, dir, openSign, mirror }) => {
      const dp = new THREE.Group();
      dp.position.set(front - 0.01, 0.03 + 2.29 / 2, hingeZ);
      G.add(dp);
      soft(0, 0, dir * (w / 2), 0.018, 2.29, w, mats.ikeaWhite, 0.003, false, dp);
      if (mirror) soft(-0.01, 0, dir * (w / 2), 0.004, 2.275, w - 0.01, mirrorGlass, 0.001, false, dp);
      soft(-0.016, -0.15, dir * (w - 0.03), 0.012, 0.16, 0.012, mats.alu, 0.004, false, dp);
      register({
        id: `bed2-pax-door-${k}`,
        kind: 'custom',
        object: dp,
        apply: (v) => {
          dp.rotation.y = openSign * 1.65 * v;
        },
      });
    });
    tag(null);
    register({ id: 'bed2-drawers', kind: 'slide', object: drawer, axis: 'x', distance: -0.36 });
  };
  // Escritorio elevable eléctrico IKEA TROTTEN de 120 × 70: tablero efecto fresno y estructura
  // blanca de dos columnas telescópicas sobre pies en T, con travesaño y mando. Altura de 71 a
  // 118 cm: al pulsarlo sube para trabajar de pie o baja. Mesa y silla se dibujan en un sistema
  // propio (el fondo de la mesa en +x, quien se sienta en −x, el largo en z) que luego se coloca
  // (x, z = centro del tablero) y se gira: con rot = 0 se trabaja mirando a la pared derecha y
  // con rot = π/2, mirando a la ventana. Al subir la mesa, la silla se aparta rodando a `park`.
  const workDesk = ({ x, z, rot = 0, park, shift = 0 }) => {
    const st = new THREE.Group(),
      cos = Math.cos(rot),
      sin = Math.sin(rot),
      // Del sistema de la mesa a metros del plano.
      toPlan = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
    st.position.set(x, 0, z);
    st.rotation.y = rot;
    parent.add(st);
    tag('workdesk');
    const ash = new THREE.MeshStandardMaterial({ color: '#dcc6a2', roughness: 0.55 }),
      desk = new THREE.Group(),
      top = new THREE.Group(),
      columns = [];
    st.add(desk);
    desk.add(top);
    soft(0, -0.011, 0, 0.7, 0.022, 1.2, ash, 0.004, true, top);
    soft(0, -0.045, 0, 0.06, 0.045, 0.98, mats.ikeaWhite, 0.004, false, top);
    // Mando, bajo el canto delantero y pegado a un extremo para no rozar con los brazos de la silla.
    soft(-0.32, -0.035, -0.5, 0.05, 0.022, 0.12, mats.dark, 0.006, false, top);
    for (const sd of [-1, 1]) {
      const lz = sd * 0.5;
      soft(0, -0.035, lz, 0.56, 0.03, 0.05, mats.ikeaWhite, 0.004, false, top);
      soft(0, 0.014, lz, 0.66, 0.028, 0.07, mats.ikeaWhite, 0.008, false, desk);
      soft(0, 0.32, lz, 0.08, 0.6, 0.06, mats.ikeaWhite, 0.006, false, desk);
      columns.push(soft(0, 0.5, lz, 0.065, 1, 0.045, mats.ikeaWhite, 0.004, false, desk));
    }
    contact(0, 0, 0.8, 1.3, st);
    // Flexo IKEA FORSÅ, blanco (35 cm, pie de Ø15, pantalla de Ø12) en la esquina del fondo del
    // tablero: sube y baja con la mesa.
    tag('desklamp');
    {
      const w = new THREE.MeshStandardMaterial({ color: '#f1f0ec', roughness: 0.4 });
      cyl(0.22, 0.01, 0.45, 0.075, 0.075, 0.02, w, false, top);
      rod([0.22, 0.02, 0.45], [0.24, 0.22, 0.42], 0.008, w, top);
      rod([0.24, 0.22, 0.42], [0.08, 0.33, 0.34], 0.008, w, top);
      const shade = cyl(0.05, 0.3, 0.32, 0.022, 0.06, 0.1, w, false, top);
      shade.rotation.z = 0.5;
    }
    tag('workdesk');
    // Silla ergonómica SIHOO Doro C300 Pro en blanco y gris (05/12/2026; antes negra), hecha a partir de las fotos de su ficha de Amazon
    // (medidas estimadas: la ficha no las da con fiabilidad). Asiento de malla en un aro negro;
    // respaldo de malla curvo que abraza la espalda, con la pieza lumbar aparte y más adelantada,
    // los dos sujetos a un espinazo en Y; reposacabezas curvo sobre un vástago; reposabrazos en T
    // con la almohadilla ancha; columna y base de cinco radios cromadas. Mira al tablero.
    tag('workchair');
    const slot = new THREE.Group(),
      g = new THREE.Group(),
      weave = document.createElement('canvas');
    weave.width = weave.height = 32;
    const ctx = weave.getContext('2d');
    ctx.fillStyle = '#8a8d92';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#c3c6ca';
    for (let i = 0; i < 32; i += 4) {
      ctx.fillRect(i, 0, 1.4, 32);
      ctx.fillRect(0, i, 32, 1.4);
    }
    const weaveMap = bakeTexture(weave);
    weaveMap.wrapS = weaveMap.wrapT = THREE.RepeatWrapping;
    weaveMap.repeat.set(5, 5);
    const mesh = new THREE.MeshStandardMaterial({
        color: '#d2d4d8',
        map: weaveMap,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
      black = new THREE.MeshStandardMaterial({ color: '#e9e9e5', roughness: 0.42 }),
      chrome = new THREE.MeshStandardMaterial({ color: '#d4d7db', metalness: 0.95, roughness: 0.18 }),
      // Paño curvo de ancho w y alto h, cóncavo hacia quien se sienta (−z), con su aro negro.
      curved = (w, h, R, y, zf, to, rim = 0.02) => {
        const phi = w / R,
          arc = (r, hh, yy, mat) => {
            const o = add(
              new THREE.CylinderGeometry(r, r, hh, 20, 1, true, -phi / 2, phi),
              mat,
              0,
              yy,
              zf - R,
              false,
              to,
            );
            o.castShadow = true;
            return o;
          };
        arc(R, h, y, mesh);
        for (const sd of [-1, 1]) {
          arc(R + 0.006, rim, y + (sd * h) / 2, black);
          const bar = soft(0, y, 0, rim, h + rim, rim * 1.3, black, 0.008, false, to);
          bar.position.set(sd * R * Math.sin(phi / 2), y, zf - R * (1 - Math.cos(phi / 2)));
        }
      };
    st.add(slot);
    slot.rotation.y = -Math.PI / 2;
    slot.add(g);
    g.userData.seat = { kind: 'chair' };
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.3,
        ex = Math.sin(a) * 0.33,
        ez = Math.cos(a) * 0.33;
      rod([0, 0.12, 0], [ex, 0.075, ez], 0.019, chrome, g);
      cyl(ex, 0.032, ez, 0.032, 0.032, 0.05, black, false, g).rotation.z = Math.PI / 2;
    }
    cyl(0, 0.115, 0, 0.045, 0.05, 0.05, chrome, false, g);
    cyl(0, 0.27, 0, 0.026, 0.032, 0.28, chrome, false, g);
    soft(0, 0.42, 0.03, 0.2, 0.06, 0.32, black, 0.02, false, g);
    // Asiento: aro grueso con el frente caído y la malla tensada dentro.
    soft(0, 0.475, 0, 0.5, 0.04, 0.49, black, 0.02, false, g);
    soft(0, 0.498, 0.005, 0.43, 0.01, 0.41, mesh, 0.004, false, g);
    soft(0, 0.462, -0.235, 0.46, 0.04, 0.05, black, 0.02, false, g).rotation.x = -0.5;
    const back = new THREE.Group();
    back.position.set(0, 0.5, 0.27);
    back.rotation.x = 0.13;
    g.add(back);
    // Espinazo en Y por detrás.
    soft(0, 0.13, 0.05, 0.07, 0.36, 0.045, black, 0.015, false, back);
    for (const sd of [-1, 1]) rod([0, 0.28, 0.05], [sd * 0.17, 0.48, 0.0], 0.017, black, back);
    curved(0.47, 0.4, 0.42, 0.44, 0, back);
    curved(0.4, 0.15, 0.3, 0.13, -0.05, back, 0.016);
    soft(0, 0.68, 0.04, 0.028, 0.16, 0.02, black, 0.008, false, back);
    curved(0.3, 0.13, 0.26, 0.78, 0.0, back, 0.016);
    for (const sd of [-1, 1]) {
      rod([sd * 0.24, 0.44, 0.07], [sd * 0.315, 0.46, 0.07], 0.017, black, g);
      soft(sd * 0.315, 0.56, 0.07, 0.04, 0.22, 0.055, black, 0.014, false, g);
      soft(sd * 0.315, 0.685, 0.01, 0.1, 0.03, 0.27, black, 0.014, false, g);
    }
    tag(null);
    // Dónde está la silla: sacada (out = 1) o metida bajo la mesa (0), y con la mesa subida
    // (up = 1) apartada en `park` para dejar sitio a quien trabaja de pie.
    let out = 1,
      up = 0;
    const place = () => {
      slot.position.set(-0.35 + (park[0] + 0.35) * up, 0, shift + (park[1] - shift) * up);
      g.position.z = 0.35 * out * (1 - up);
    };
    register({
      id: 'bed2-lift',
      kind: 'custom',
      object: desk,
      apply: (v) => {
        const h = 0.73 + 0.45 * v;
        top.position.y = h;
        for (const c of columns) {
          c.scale.y = h - 0.33;
          c.position.y = 0.3 + (h - 0.33) / 2;
        }
        up = v;
        place();
      },
    });
    register({
      id: 'bed2-chair',
      kind: 'custom',
      object: g,
      startsOpen: true,
      // Sacada estorba al andar; el rectángulo depende de si la mesa está subida.
      obstacle: (open) => {
        const [cx, cz] = open('bed2-lift') ? toPlan(park[0], park[1]) : toPlan(-0.7, shift);
        return [cx - 0.36, cz - 0.36, cx + 0.36, cz + 0.36];
      },
      apply: (v) => {
        out = v;
        place();
      },
    });
  };
  workDesk(plan.desk);
  rack(plan.rack);
  at(0, 0);
  // Sin estor: la ventana tiene persiana (app.js).
  // Cocina: electrodomésticos comprados el 04/12/2026, en las coordenadas medidas de app.js (sin
  // desplazamiento). La encimera se deja vacía.
  at(0, 0);
  {
    const inox = new THREE.MeshStandardMaterial({ color: '#c3c6c8', metalness: 0.6, roughness: 0.32 }),
      graphite = new THREE.MeshStandardMaterial({ color: '#45484b', metalness: 0.35, roughness: 0.4 }),
      black = new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.15 }),
      grey = new THREE.MeshStandardMaterial({ color: '#8d9194', metalness: 0.4, roughness: 0.35 }),
      front = new THREE.MeshStandardMaterial({ color: '#a9aca3', roughness: 0.5 });
    // Lavasecadora Haier HWD80B14939S8IB (59,5 × 85 × 53, antracita) en el hueco junto a la ventana,
    // ensanchado a 62 (z 0,07–0,69). Mide 85 y bajo la encimera hay 84: aquí se dibuja como si
    // cupiera, pendiente de resolver.
    tag('washer');
    soft(6.135, 0.419, 0.38, 0.53, 0.838, 0.595, graphite, 0.012, true);
    soft(5.869, 0.77, 0.38, 0.006, 0.085, 0.57, black, 0.003, false);
    cyl(5.862, 0.79, 0.56, 0.028, 0.028, 0.014, grey, false).rotation.z = Math.PI / 2;
    cyl(5.86, 0.4, 0.38, 0.19, 0.19, 0.022, black, false).rotation.z = Math.PI / 2;
    cyl(5.852, 0.4, 0.38, 0.135, 0.135, 0.02, new THREE.MeshStandardMaterial({ color: '#2a3034', roughness: 0.1 }), false).rotation.z =
      Math.PI / 2;
    // Lavavajillas Whirlpool WSFO 3O23 PF X (45 × 82 sin tapa × 59, inox) donde estaba el mueble
    // de 45 junto al horno (z 1,29–1,74): mandos y pantalla arriba en la puerta.
    tag('dishwasher');
    soft(6.105, 0.41, 1.515, 0.59, 0.82, 0.446, inox, 0.008, true);
    soft(5.808, 0.775, 1.515, 0.006, 0.06, 0.4, black, 0.003, false);
    soft(5.806, 0.71, 1.515, 0.012, 0.018, 0.3, grey, 0.004, false);
    soft(5.812, 0.04, 1.515, 0.004, 0.07, 0.44, grey, 0.002, false);
    // Microondas integrable Hisense BIM320G41X (marco 59,5 × 38,8, inox) en el módulo abierto
    // sobre el fregadero: el cuerpo entra 32 en el mueble y el marco tapa los cantos. Encima,
    // listón del color de la cocina hasta la balda (≈ 6 cm).
    tag('microwave');
    soft(6.25, 1.7, 0.99, 0.32, 0.38, 0.555, inox, 0.006, true);
    soft(6.07, 1.704, 0.99, 0.02, 0.388, 0.595, inox, 0.004, false);
    soft(6.058, 1.7, 0.92, 0.006, 0.25, 0.36, black, 0.003, false);
    soft(6.058, 1.73, 1.2, 0.006, 0.09, 0.12, black, 0.003, false);
    cyl(6.056, 1.62, 1.2, 0.018, 0.018, 0.012, grey, false).rotation.z = Math.PI / 2;
    tag(null);
    soft(6.072, 1.927, 0.99, 0.018, 0.055, 0.6, front, 0.003, false);
    // Combi Hyundai HCB18155NEI01 (54,5 × 181 × 60, inox) en la columna de la nevera (hueco de
    // 56,5, z 2,955–3,52): nevera arriba, congelador abajo y tiradores hacia el horno.
    tag('fridge');
    soft(6.1, 0.905, 3.2375, 0.6, 1.81, 0.545, inox, 0.012, true);
    soft(5.797, 1.215, 3.2375, 0.006, 1.17, 0.535, inox, 0.004, false);
    soft(5.797, 0.315, 3.2375, 0.006, 0.6, 0.535, inox, 0.004, false);
    soft(5.795, 0.62, 3.2375, 0.004, 0.012, 0.535, black, 0.001, false);
    for (const [y, h] of [[1.0, 0.3], [0.48, 0.2]]) soft(5.785, y, 3.01, 0.018, h, 0.016, grey, 0.005, false);
    tag(null);
  }
  // Baño: alfombrilla, jabón en el borde del lavabo y toallero con toalla en la pared libre.
  at(0, 0);
  soft(4.7, 0.018, 5.55, 0.42, 0.025, 0.57, mats.rug, 0.012, false);
  cyl(5.15, 1.01, 5.31, 0.025, 0.025, 0.12, mats.porcelain, false);
  rod([5.15, 1.07, 5.31], [5.15, 1.11, 5.31], 0.004, mats.metal);
  rod([5.15, 1.11, 5.31], [5.15, 1.11, 5.335], 0.004, mats.metal);
  rod([4.485, 1.25, 5.75], [4.485, 1.25, 6.15], 0.008, mats.metal);
  soft(4.5, 1.03, 5.95, 0.022, 0.41, 0.27, mats.cream, 0.01, false);
  return { style: 'japandi y mediterráneo: roble, lino y ratán', proposal: true };
}
