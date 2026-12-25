// The points of light behind the Tri, and the two ways of drawing them.
export const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;

/* ---- the points: each knows its place in every figure ---- */
const eyeAt = (u, line) => {
  const a = u * TAU;
  if (line < 0.42) {
    const r = 0.06 + line * 0.72;
    return [Math.cos(a) * r, Math.sin(a) * r, 0.16 - line * 0.3];
  }
  const h = mix(0.3, 0.95, (line - 0.42) / 0.58);
  return [Math.cos(a) * 1.2, Math.sin(a) * Math.abs(Math.sin(a)) * h, -(line - 0.42) * 0.5];
};
const circleAt = (u, line) => {
  const a = u * TAU;
  const r = mix(0.08, 1, line);
  return [Math.cos(a) * r, Math.sin(a) * r, 0.34 * Math.cos(line * Math.PI * 1.5)];
};
const triAt = (u, line) => {
  const s = u * 3;
  const e = Math.floor(s) % 3;
  const f = s - Math.floor(s);
  const r = 0.1 * 11.5 ** line;
  const turn = (line - 1) * 0.5 + Math.PI / 2;
  const at = (n) => [Math.cos(turn + (n * TAU) / 3) * r, Math.sin(turn + (n * TAU) / 3) * r];
  const [x, y] = at(e);
  const [x2, y2] = at(e + 1);
  return [mix(x, x2, f), mix(y, y2, f), 0.4 - line * 0.7];
};
const FIGURES = [eyeAt, circleAt, triAt];

function build(n) {
  const names = ['aMini', 'aEye', 'aCircle', 'aTri', 'aOne'];
  const out = Object.fromEntries(names.map((k) => [k, new Float32Array(n * 3)]));
  out.aR = new Float32Array(n * 4);
  out.aG = new Float32Array(n);
  const lines = (count) => (Math.floor(Math.random() * count) + 0.5) / count;
  for (let i = 0; i < n; i++) {
    const g = i % 11 === 0 ? 3 : i % 3; // most belong to one of the three, some are the thread between them
    const u = Math.random();
    const put = (k, v) => out[k].set(v, i * 3);
    put('aEye', eyeAt(u, lines(26)));
    put('aCircle', circleAt(u, lines(22)));
    put('aTri', triAt(u, lines(20)));
    put('aMini', g === 3 ? [0, 0, 0] : FIGURES[g](u, lines(9)));
    // Together: the triangle inside, the eye through it, the circle holding both, and one point at the heart.
    if (g === 0) put('aOne', eyeAt(u, lines(9)).map((v, j) => v * (j === 1 ? 0.8 : 0.93)));
    else if (g === 1) put('aOne', [Math.cos(u * TAU) * (1.08 + lines(5) * 0.16), Math.sin(u * TAU) * (1.08 + lines(5) * 0.16), 0]);
    else if (g === 2) {
      const down = Math.random() < 0.5 ? -1 : 1;
      const [x, y] = triAt(u, 1);
      const r = mix(0.62, 0.92, lines(4));
      put('aOne', [(x / 1.15) * r, (y / 1.15) * r * down, 0.05 * down]);
    } else {
      const r = Math.random() ** 2 * 0.12;
      put('aOne', [Math.cos(u * TAU) * r, Math.sin(u * TAU) * r, 0.1]);
    }
    out.aR.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    out.aG[i] = g;
  }
  return out;
}

const VERT = `
attribute vec3 aMini, aEye, aCircle, aTri, aOne;
attribute vec4 aR;
attribute float aG;
uniform float uT, uM, uSwirl, uBurst, uPx, uOpen;
uniform vec4 uW;
uniform vec3 uC[3];
uniform vec3 uHot, uLit;
uniform vec2 uTilt, uCentre, uScale;
varying vec4 vC;
vec3 turnY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x*c+p.z*s, p.y, p.z*c-p.x*s); }
vec3 turnX(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, p.y*c-p.z*s, p.y*s+p.z*c); }
vec3 colour(float g){ return g < .5 ? vec3(.50,.76,1.) : g < 1.5 ? vec3(1.,.45,.20) : g < 2.5 ? vec3(1.,.78,.33) : vec3(.86,.86,.92); }
void main(){
  float hot = aG < .5 ? uHot.x : aG < 1.5 ? uHot.y : aG < 2.5 ? uHot.z : 0.;
  float lit = aG < .5 ? uLit.x : aG < 1.5 ? uLit.y : aG < 2.5 ? uLit.z : .4;
  float cool = max(max(uHot.x, uHot.y), uHot.z) - hot;
  vec3 three;
  if (aG > 2.5) {
    float s = fract(aR.x + uT * .022) * 3.;
    float f = fract(s);
    vec3 a = s < 1. ? uC[0] : s < 2. ? uC[1] : uC[2];
    vec3 b = s < 1. ? uC[1] : s < 2. ? uC[2] : uC[0];
    three = mix(a, b, f) + (aR.yzw - .5) * .05 * sin(f * 3.1416);
  } else {
    vec3 c = aG < .5 ? uC[0] : aG < 1.5 ? uC[1] : uC[2];
    float breath = 1. + .05 * sin(uT * .8 + aG * 2.1);
    vec3 l = turnY(aMini, .55 * sin(uT * .35 + aG * 2.));
    three = c + l * (.37 + .1 * hot) * breath * (aG < .5 ? .9 : 1.);
  }
  float m = smoothstep(aR.x * .35, .65 + aR.x * .35, uM);
  float sw = (1. - m) * m * 4.;
  float a = uSwirl * (.6 + aR.y) ;
  vec3 spun = vec3(three.x*cos(a)-three.y*sin(a), three.x*sin(a)+three.y*cos(a), three.z);
  vec3 one = aOne * .84 * (1. + .03 * sin(uT * .8));
  vec3 home = mix(spun, one, m) + (aR.yzw - .5) * sw * .55;
  home += normalize(aOne + vec3(.001)) * uBurst * (.25 + aR.z * .9);

  vec3 big = aEye * uW.y + aCircle * uW.z * uOpen + aTri * uW.w;
  vec3 p = home * uW.x + big;
  float loose = 1. - max(max(uW.x, uW.y), max(uW.z, uW.w));
  vec3 way = aR.yzw - .5;
  p += (way * 1.9 + .5 * vec3(sin(uT*.6+aR.x*20.), cos(uT*.5+aR.y*20.), sin(uT*.4+aR.z*20.))) * loose;
  p += .008 * vec3(sin(uT*1.1+aR.x*40.), cos(uT*.9+aR.y*40.), 0.);

  p = turnX(turnY(p, uTilt.x), uTilt.y);
  float near = 2.8 / (2.8 - p.z);
  gl_Position = vec4(uCentre + p.xy * near * uScale, 0., 1.);

  float wave = pow(.5 + .5 * sin(length(p.xy) * 5. - uT * 1.1), 6.);
  vec3 own = colour(aG);
  vec3 col = own * uW.x + colour(0.) * uW.y + colour(1.) * uW.z + colour(2.) * uW.w;
  col = mix(col, vec3(1., .93, .82), m * uW.x * .35 + wave * .3);
  float light = mix(.42 + .4 * lit + .5 * hot - .22 * cool, .62, max(m, 1. - uW.x));
  light *= .5 + .7 * aR.w + wave * .7;
  gl_PointSize = uPx * near * (.8 + 1.5 * aR.w * aR.w * aR.w + .5 * hot + uBurst * 1.5);
  vC = vec4(col, clamp(light, 0., 1.));
}`;
const FRAG = `
precision mediump float;
varying vec4 vC;
void main(){
  float d = length(gl_PointCoord - .5) * 2.;
  float a = smoothstep(1., .15, d);
  gl_FragColor = vec4(vC.rgb, vC.a * a);
}`;

// Both painters take the same moment `f`, so the figure lives the same way in either.
function withGraphics(el, n) {
  const gl = el.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' });
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  for (const [name, data] of Object.entries(build(n))) {
    const at = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, data.length / n, gl.FLOAT, false, 0, 0);
  }
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  const where = {};
  const u = (name) => (where[name] ??= gl.getUniformLocation(prog, name));
  return (f) => {
    const { w, h, d, place, share } = f;
    gl.viewport(0, 0, el.width, el.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(u('uT'), f.t);
    gl.uniform1f(u('uM'), f.m);
    gl.uniform1f(u('uSwirl'), f.swirl);
    gl.uniform1f(u('uBurst'), f.burst);
    gl.uniform1f(u('uOpen'), f.open);
    gl.uniform1f(u('uPx'), (d * (w < 900 ? 1.75 : 2.05)) / share ** 0.4);
    gl.uniform4f(u('uW'), ...f.W);
    gl.uniform3fv(u('uC'), f.C.flat());
    gl.uniform3f(u('uHot'), ...f.hot);
    gl.uniform3f(u('uLit'), ...f.lit);
    gl.uniform2f(u('uTilt'), f.tx, f.ty);
    gl.uniform2f(u('uCentre'), (place.x / w) * 2 - 1, 1 - (place.y / h) * 2);
    gl.uniform2f(u('uScale'), (place.r / w) * 2, (place.r / h) * 2);
    gl.drawArrays(gl.POINTS, 0, Math.round(n * share));
  };
}

// The same points drawn by hand, for a device whose browser has no graphics support. Fewer and a little larger.
const COLOURS = [[128, 194, 255], [255, 115, 51], [255, 199, 84], [219, 219, 235]];
function light(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const glow = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  glow.addColorStop(0, `rgba(${rgb},1)`);
  glow.addColorStop(0.3, `rgba(${rgb},.8)`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, 16, 16);
  return c;
}
function byHand(el, n) {
  const g = el.getContext('2d');
  const { aMini, aEye, aCircle, aTri, aOne, aR, aG } = build(n);
  const lights = COLOURS.map((c) => [light(c), light(c.map((v, i) => Math.round(mix(v, [255, 237, 209][i], 0.4))))]);
  const step = (a, b, x) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  return (f) => {
    const { t, m: held, W, C, hot, lit, place, d, share } = f;
    const px = (d * (f.w < 900 ? 2.1 : 2.5)) / share ** 0.4;
    const loose = 1 - Math.max(...W);
    const [cx, sx, cy, sy] = [Math.cos(f.tx), Math.sin(f.tx), Math.cos(f.ty), Math.sin(f.ty)];
    const far = W.indexOf(Math.max(W[1], W[2], W[3]), 1) - 1;
    const most = Math.max(...hot);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, el.width, el.height);
    g.globalCompositeOperation = 'lighter';
    const count = Math.round(n * share);
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const [r0, r1, r2, r3] = [aR[i * 4], aR[i * 4 + 1], aR[i * 4 + 2], aR[i * 4 + 3]];
      const o = aG[i];
      const wake = o < 3 ? hot[o] : 0;
      const m = step(r0 * 0.35, 0.65 + r0 * 0.35, held);
      let x = W[1] * aEye[j] + W[2] * aCircle[j] * f.open + W[3] * aTri[j];
      let y = W[1] * aEye[j + 1] + W[2] * aCircle[j + 1] * f.open + W[3] * aTri[j + 1];
      let z = W[1] * aEye[j + 2] + W[2] * aCircle[j + 2] * f.open + W[3] * aTri[j + 2];
      if (W[0] > 0) {
        let a;
        let b;
        let c;
        if (o === 3) {
          const s = ((r0 + t * 0.022) % 1) * 3;
          const e = Math.floor(s);
          const k = s - e;
          const thick = 0.05 * Math.sin(k * Math.PI);
          a = mix(C[e][0], C[(e + 1) % 3][0], k) + (r1 - 0.5) * thick;
          b = mix(C[e][1], C[(e + 1) % 3][1], k) + (r2 - 0.5) * thick;
          c = mix(C[e][2], C[(e + 1) % 3][2], k) + (r3 - 0.5) * thick;
        } else {
          const turn = 0.55 * Math.sin(t * 0.35 + o * 2);
          const big = (0.37 + 0.1 * wake) * (1 + 0.05 * Math.sin(t * 0.8 + o * 2.1)) * (o ? 1 : 0.9);
          a = C[o][0] + (aMini[j] * Math.cos(turn) + aMini[j + 2] * Math.sin(turn)) * big;
          b = C[o][1] + aMini[j + 1] * big;
          c = C[o][2] + (aMini[j + 2] * Math.cos(turn) - aMini[j] * Math.sin(turn)) * big;
        }
        const spin = f.swirl * (0.6 + r1);
        const one = 0.84 * (1 + 0.03 * Math.sin(t * 0.8));
        const wild = (1 - m) * m * 4 * 0.55;
        const out = (f.burst * (0.25 + r2 * 0.9)) / (Math.hypot(aOne[j], aOne[j + 1], aOne[j + 2]) || 1);
        x += W[0] * (mix(a * Math.cos(spin) - b * Math.sin(spin), aOne[j] * one, m) + (r1 - 0.5) * wild + aOne[j] * out);
        y += W[0] * (mix(a * Math.sin(spin) + b * Math.cos(spin), aOne[j + 1] * one, m) + (r2 - 0.5) * wild + aOne[j + 1] * out);
        z += W[0] * (mix(c, aOne[j + 2] * one, m) + (r3 - 0.5) * wild + aOne[j + 2] * out);
      }
      x += loose * ((r1 - 0.5) * 1.9 + 0.5 * Math.sin(t * 0.6 + r0 * 20)) + 0.008 * Math.sin(t * 1.1 + r0 * 40);
      y += loose * ((r2 - 0.5) * 1.9 + 0.5 * Math.cos(t * 0.5 + r1 * 20)) + 0.008 * Math.cos(t * 0.9 + r1 * 40);
      z += loose * ((r3 - 0.5) * 1.9 + 0.5 * Math.sin(t * 0.4 + r2 * 20));
      const X = x * cx + z * sx;
      const Z = z * cx - x * sx;
      const Y = y * cy - Z * sy;
      const near = 2.8 / (2.8 - (y * sy + Z * cy));
      const wave = (0.5 + 0.5 * Math.sin(Math.hypot(X, Y) * 5 - t * 1.1)) ** 6;
      const glow = mix(0.42 + 0.4 * (o < 3 ? lit[o] : 0.4) + 0.5 * wake - 0.22 * (most - wake), 0.62, Math.max(m, 1 - W[0]));
      const size = px * near * (0.8 + 1.5 * r3 ** 3 + 0.5 * wake + f.burst * 1.5);
      g.globalAlpha = Math.min(1, Math.max(0, glow * (0.5 + 0.7 * r3 + wave * 0.7)));
      // The colours change point by point on the way from one figure to the next.
      g.drawImage(lights[W[0] > r0 || far < 0 ? o : far][wave > 0.5 || m * W[0] > 0.6 ? 1 : 0], (place.x + X * near * place.r) * d - size / 2, (place.y - Y * near * place.r) * d - size / 2, size, size);
    }
  };
}

export const painter = (el, { hand, phone }) => (hand ? byHand(el, phone ? 4500 : 7500) : withGraphics(el, phone ? 9000 : 17000));

