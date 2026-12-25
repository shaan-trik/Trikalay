import { useEffect, useRef, useState } from 'react';
import { TABS } from '../content.js';
import Lines from '../ui/Lines.jsx';
import { chord } from './chord.js';

// Three lights, Gyan, Yog and Charya, joined in a triangle. Touch one and it wakes. Hold, and the three become one.
// As the page moves, the same points of light gather into each path's own figure.
// `look` is a ref: { shape: 0 three, 1 eye, 2 circle, 3 triangle, hot: 0..2 or null, lit: [0..1 x3], hold: bool }.
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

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

function open(gl, n) {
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
  return (name) => (where[name] ??= gl.getUniformLocation(prog, name));
}

export default function Tri({ look, onOne }) {
  const canvas = useRef(null);
  const names = useRef([]);
  const [plain, setPlain] = useState(false);
  const flat = useRef({ shape: 1 });

  useEffect(() => {
    if (plain) return undefined;
    const el = canvas.current;
    const phone = innerWidth < 900;
    const n = phone ? 9000 : 17000;
    let gl;
    let u;
    try {
      gl = el.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' });
      u = open(gl, n);
    } catch {
      setPlain(true);
      return undefined;
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const s = { m: 0, swirl: 0, burst: 0, tx: 0, ty: 0, px: 0, py: 0, hot: [0, 0, 0], shape: look.current.shape, one: false, spin: 0 };
    let w = 0;
    let h = 0;
    let d = 1;
    let frame = 0;
    let seen = true;
    let last = 0;
    let place = { x: 0, y: 0, r: 1 };
    const size = () => {
      d = Math.min(phone ? 2 : 1.75, devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      gl.viewport(0, 0, el.width, el.height);
      place = w < 900 ? { x: w / 2, y: h * 0.295, r: Math.min(w * 0.38, h * 0.19) } : { x: w * 0.72, y: h * 0.52, r: Math.min(w * 0.205, h * 0.37) };
    };
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const t = still ? 2 : now / 1000;
      const L = look.current;
      const ease = (rate) => 1 - Math.exp(-dt * rate);

      // Held, they come together in about two seconds. Let go too early and they drift apart again.
      const was = s.m;
      if (still) s.m = L.hold || s.one ? 1 : 0;
      else if (L.hold && !s.one) s.m = Math.min(1, s.m + dt / 2.1);
      else if (!s.one) s.m = Math.max(0, s.m - dt / 1.4);
      if (s.m === 1 && was < 1) {
        s.one = true;
        s.burst = still ? 0 : 1;
        L.onOne(true);
      }
      if (L.apart) {
        L.apart = false;
        s.one = false;
      }
      chord.to(s.one ? 0 : s.m);
      s.burst *= Math.exp(-dt * 2.4);
      s.swirl = s.m * s.m * 5.5;
      s.shape = still ? Math.round(L.shape) : mix(s.shape, L.shape, ease(6));
      s.tx = mix(s.tx, s.px * 0.5, ease(3));
      s.ty = mix(s.ty, s.py * 0.32, ease(3));
      s.spin += still ? 0 : dt * 0.05;

      const f = Math.min(2.9999, Math.max(0, s.shape));
      const i = Math.floor(f);
      const k = f - i;
      const e = k * k * (3 - 2 * k);
      const W = [0, 0, 0, 0];
      W[i] = 1 - e;
      W[i + 1] = e;

      const sway = still ? 0 : Math.sin(s.spin * 3) * 0.16;
      const pull = 0.8 * (1 - 0.55 * s.m);
      const C = [0, 1, 2].map((g) => {
        const a = sway + [Math.PI * 0.5, Math.PI * (0.5 + 2 / 3), Math.PI * (0.5 + 4 / 3)][g];
        return [Math.cos(a) * pull, Math.sin(a) * pull, still ? 0 : 0.12 * Math.sin(t * 0.5 + g * 2)];
      });
      for (let g = 0; g < 3; g++) s.hot[g] = mix(s.hot[g], L.hot === g ? 1 : 0, ease(7));

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u('uT'), t);
      gl.uniform1f(u('uM'), s.m);
      gl.uniform1f(u('uSwirl'), s.swirl);
      gl.uniform1f(u('uBurst'), s.burst);
      gl.uniform1f(u('uOpen'), still ? 1 : 0.86 + 0.14 * Math.sin((t * TAU) / 8));
      gl.uniform1f(u('uPx'), d * (w < 900 ? 1.75 : 2.05));
      gl.uniform4f(u('uW'), ...W);
      gl.uniform3fv(u('uC'), C.flat());
      gl.uniform3f(u('uHot'), ...s.hot);
      gl.uniform3f(u('uLit'), ...L.lit);
      gl.uniform2f(u('uTilt'), s.tx, s.ty);
      gl.uniform2f(u('uCentre'), (place.x / w) * 2 - 1, 1 - (place.y / h) * 2);
      gl.uniform2f(u('uScale'), (place.r / w) * 2, (place.r / h) * 2);
      gl.drawArrays(gl.POINTS, 0, n);

      // The names stay under their lights.
      const show = Math.max(0, W[0] * 2 - 1) * Math.max(0, 1 - s.m * 2.5);
      C.forEach(([x, y, z], g) => {
        const node = names.current[g];
        if (!node) return;
        const c = Math.cos(s.tx);
        const sn = Math.sin(s.tx);
        const X = x * c + z * sn;
        const Z = z * c - x * sn;
        const c2 = Math.cos(s.ty);
        const s2 = Math.sin(s.ty);
        const Y = y * c2 - Z * s2;
        const near = 2.8 / (2.8 - (y * s2 + Z * c2));
        node.style.transform = `translate(${(place.x + X * near * place.r).toFixed(1)}px, ${(place.y - Y * near * place.r + place.r * 0.4).toFixed(1)}px) translateX(-50%)`;
        node.style.opacity = show;
        node.style.visibility = show < 0.02 ? 'hidden' : '';
        L.at[g] = [place.x + X * near * place.r, place.y - Y * near * place.r];
      });
      L.r = place.r;
    };
    const loop = (now) => {
      draw(now);
      frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!frame && seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const move = (e) => {
      s.px = (e.clientX / innerWidth) * 2 - 1;
      s.py = (e.clientY / innerHeight) * 2 - 1;
    };
    const lost = (e) => {
      e.preventDefault();
      setPlain(true);
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([x]) => {
      seen = x.isIntersecting;
      if (!seen) {
        look.current.hold = false;
        chord.to(0);
      }
      wake();
    });
    io.observe(el);
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', wake);
    el.addEventListener('webglcontextlost', lost);
    look.current.onOne = onOne;
    size();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', wake);
      el.removeEventListener('webglcontextlost', lost);
      chord.to(0);
    };
  }, [plain]);

  // Without WebGL the quieter line figure stands in, and everything else on the page still works.
  useEffect(() => {
    if (!plain) return undefined;
    const t = setInterval(() => (flat.current.shape = look.current.shape < 0.5 ? 1 : look.current.shape - 1), 200);
    return () => clearInterval(t);
  }, [plain]);
  if (plain) return <Lines look={flat} />;

  return (
    <>
      <canvas ref={canvas} className="tri" aria-hidden="true" />
      {TABS.map((t, g) => (
        <a
          key={t.id} ref={(n) => (names.current[g] = n)} href={`#${t.id}`} className={`tri-name t-${t.id}`}
          onPointerEnter={() => (look.current.hot = g)} onPointerLeave={() => (look.current.hot = null)}
          onFocus={() => (look.current.hot = g)} onBlur={() => (look.current.hot = null)}
        >
          {t.name}
        </a>
      ))}
    </>
  );
}
