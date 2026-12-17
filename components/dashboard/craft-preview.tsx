"use client";

import { useEffect, useRef, useState } from "react";
import type { PackedMesh } from "@/lib/ksp-craft";
import { cn } from "@/lib/utils";

const CREASE_SOFT = Math.cos((35 * Math.PI) / 180);
const CREASE_SHARP = Math.cos((58 * Math.PI) / 180);

const FILL_VERT = `
attribute vec3 aPos;
attribute vec3 aNorm;
uniform float uSinA;
uniform float uCosA;
uniform float uSinE;
uniform float uCosE;
uniform float uScale;
uniform float uAspect;
varying float vTone;

void main() {
  float w = aPos.x * uSinA + aPos.y * uCosA;
  float sx = aPos.x * uCosA - aPos.y * uSinA;
  float sy = aPos.z * uCosE + w * uSinE;
  float sd = w * uCosE - aPos.z * uSinE;

  vec3 viewDir = vec3(-uSinA * uCosE, -uCosA * uCosE, uSinE);
  vec3 rightDir = vec3(uCosA, -uSinA, 0.0);
  vec3 o = dot(aNorm, viewDir) < 0.0 ? -aNorm : aNorm;

  if (o.z > 0.62) {
    vTone = 1.0;
  } else {
    float side = floor(clamp((1.0 - dot(o, rightDir)) * 0.5, 0.0, 0.999) * 4.0);
    vTone = 2.0 + side;
  }

  gl_Position = vec4((sx * uScale) / uAspect, sy * uScale, clamp(sd * 0.45, -0.95, 0.95), 1.0);
}
`;

const FILL_FRAG = `
precision mediump float;
uniform int uLight;
varying float vTone;

void main() {
  int t = int(floor(vTone + 0.5));
  vec3 col;
  if (uLight == 1) {
    if (t <= 1) col = vec3(0.984, 0.984, 0.980);
    else if (t == 2) col = vec3(0.851, 0.851, 0.839);
    else if (t == 3) col = vec3(0.894, 0.894, 0.882);
    else if (t == 4) col = vec3(0.925, 0.925, 0.914);
    else col = vec3(0.957, 0.957, 0.945);
  } else {
    if (t <= 1) col = vec3(0.141, 0.141, 0.141);
    else if (t == 2) col = vec3(0.063, 0.063, 0.063);
    else if (t == 3) col = vec3(0.078, 0.078, 0.078);
    else if (t == 4) col = vec3(0.098, 0.098, 0.098);
    else col = vec3(0.122, 0.122, 0.122);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

// Line tiers: 3 = silhouette/outline, 2 = sharp crease, 1 = soft crease, 0 = dynamic silhouette candidate.
const LINE_VERT = `
attribute vec3 aPos;
attribute vec3 aNormA;
attribute vec3 aNormB;
attribute float aTier;
uniform float uSinA;
uniform float uCosA;
uniform float uSinE;
uniform float uCosE;
uniform float uScale;
uniform float uAspect;
varying float vTier;

void main() {
  vec3 viewDir = vec3(-uSinA * uCosE, -uCosA * uCosE, uSinE);

  float dA = dot(aNormA, viewDir);
  float dB = dot(aNormB, viewDir);
  bool isSilhouette = (aTier < 2.5) && (dA * dB <= 0.0);

  float tier = aTier;
  if (isSilhouette) {
    tier = 3.0;
  } else if (tier < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vTier = 0.0;
    return;
  }

  float w = aPos.x * uSinA + aPos.y * uCosA;
  float sx = aPos.x * uCosA - aPos.y * uSinA;
  float sy = aPos.z * uCosE + w * uSinE;
  float sd = w * uCosE - aPos.z * uSinE;

  vTier = tier;
  gl_Position = vec4((sx * uScale) / uAspect, sy * uScale, clamp(sd * 0.45 - 0.0002, -0.95, 0.95), 1.0);
}
`;

const LINE_FRAG = `
precision mediump float;
uniform int uLight;
varying float vTier;

void main() {
  if (vTier < 0.5) discard;
  vec3 col;
  if (uLight == 1) {
    if (vTier >= 2.5) col = vec3(0.149, 0.149, 0.165);
    else if (vTier >= 1.5) col = vec3(0.450, 0.450, 0.475);
    else col = vec3(0.680, 0.680, 0.700);
  } else {
    if (vTier >= 2.5) col = vec3(0.831, 0.831, 0.831);
    else if (vTier >= 1.5) col = vec3(0.480, 0.480, 0.480);
    else col = vec3(0.280, 0.280, 0.280);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function compileProgram(gl: WebGLRenderingContext, vertSrc: string, fragSrc: string) {
  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vert = compile(gl.VERTEX_SHADER, vertSrc);
  const frag = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

const UNIFORM_NAMES = ["uSinA", "uCosA", "uSinE", "uCosE", "uScale", "uAspect", "uLight"] as const;

function createStaticBuffer(gl: WebGLRenderingContext, data: Float32Array) {
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buf;
}

function getCameraUniforms(gl: WebGLRenderingContext, program: WebGLProgram) {
  return UNIFORM_NAMES.map(name => gl.getUniformLocation(program, name));
}

function setCameraUniforms(
  gl: WebGLRenderingContext,
  locs: (WebGLUniformLocation | null)[],
  vals: ArrayLike<number>,
  light: boolean,
) {
  for (let i = 0; i < 6; i++) gl.uniform1f(locs[i], vals[i]);
  gl.uniform1i(locs[6], light ? 1 : 0);
}

function bindAttrib(gl: WebGLRenderingContext, loc: number, size: number, stride = 0, offset = 0) {
  if (loc < 0) return;
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
}

type EdgeRecord = {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  nAx: number; nAy: number; nAz: number;
  nBx: number; nBy: number; nBz: number;
  dir0: boolean;
  count: number;
  minDot: number;
};

function unpackMesh(mesh: PackedMesh) {
  const binary = atob(mesh.positionsB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const packed = new Int16Array(bytes.buffer);
  const triCount = Math.floor(packed.length / 9);

  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);
  let maxRadius = 0;

  const weld = new Map<number, number>();
  const vid = (x: number, y: number, z: number) => {
    const key = ((Math.round(x * 1500) + 2048) * 4096 + (Math.round(y * 1500) + 2048)) * 4096 + (Math.round(z * 1500) + 2048);
    const existing = weld.get(key);
    if (existing !== undefined) return existing;
    const id = weld.size;
    weld.set(key, id);
    return id;
  };
  const edges = new Map<number, EdgeRecord>();

  for (let t = 0; t < triCount; t++) {
    const base = t * 9;
    const ax = packed[base] / 32767, ay = packed[base + 1] / 32767, az = packed[base + 2] / 32767;
    const bx = packed[base + 3] / 32767, by = packed[base + 4] / 32767, bz = packed[base + 5] / 32767;
    const cx = packed[base + 6] / 32767, cy = packed[base + 7] / 32767, cz = packed[base + 8] / 32767;

    positions[base] = ax; positions[base + 1] = ay; positions[base + 2] = az;
    positions[base + 3] = bx; positions[base + 4] = by; positions[base + 5] = bz;
    positions[base + 6] = cx; positions[base + 7] = cy; positions[base + 8] = cz;

    const rA = Math.hypot(ax, ay, az), rB = Math.hypot(bx, by, bz), rC = Math.hypot(cx, cy, cz);
    if (rA > maxRadius) maxRadius = rA;
    if (rB > maxRadius) maxRadius = rB;
    if (rC > maxRadius) maxRadius = rC;

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) continue;
    nx /= len; ny /= len; nz /= len;

    for (let v = 0; v < 3; v++) {
      normals[base + v * 3] = nx;
      normals[base + v * 3 + 1] = ny;
      normals[base + v * 3 + 2] = nz;
    }

    const v0 = vid(ax, ay, az);
    const v1 = vid(bx, by, bz);
    const v2 = vid(cx, cy, cz);
    const verts: [number, number, number, number][] = [
      [v0, ax, ay, az],
      [v1, bx, by, bz],
      [v2, cx, cy, cz],
    ];
    for (let e = 0; e < 3; e++) {
      const p = verts[e];
      const q = verts[(e + 1) % 3];
      if (p[0] === q[0]) continue;
      const forward = p[0] < q[0];
      const key = forward ? p[0] * 0x4000000 + q[0] : q[0] * 0x4000000 + p[0];
      const rec = edges.get(key);
      if (!rec) {
        edges.set(key, {
          ax: p[1], ay: p[2], az: p[3],
          bx: q[1], by: q[2], bz: q[3],
          nAx: nx, nAy: ny, nAz: nz,
          nBx: nx, nBy: ny, nBz: nz,
          dir0: forward,
          count: 1,
          minDot: 1,
        });
      } else {
        const sign = rec.dir0 === forward ? -1 : 1;
        const mnx = nx * sign, mny = ny * sign, mnz = nz * sign;
        const d = rec.nAx * mnx + rec.nAy * mny + rec.nAz * mnz;
        if (rec.count === 1 || d < rec.minDot) {
          rec.nBx = mnx; rec.nBy = mny; rec.nBz = mnz;
          rec.minDot = Math.min(rec.minDot, d);
        }
        rec.count++;
      }
    }
  }

  const lineData = new Float32Array(edges.size * 2 * 10);
  let li = 0;
  for (const rec of edges.values()) {
    let tier = 0;
    if (rec.count === 1) {
      tier = 3;
    } else if (rec.minDot < CREASE_SHARP) {
      tier = 2;
    } else if (rec.minDot < CREASE_SOFT) {
      tier = 1;
    } else {
      if (rec.minDot > 0.9995) continue;
      tier = 0;
    }
    for (let end = 0; end < 2; end++) {
      lineData[li++] = end ? rec.bx : rec.ax;
      lineData[li++] = end ? rec.by : rec.ay;
      lineData[li++] = end ? rec.bz : rec.az;
      lineData[li++] = rec.nAx; lineData[li++] = rec.nAy; lineData[li++] = rec.nAz;
      lineData[li++] = rec.nBx; lineData[li++] = rec.nBy; lineData[li++] = rec.nBz;
      lineData[li++] = tier;
    }
  }

  return {
    positions,
    normals,
    vertexCount: triCount * 3,
    lineData: lineData.subarray(0, li),
    lineVertexCount: li / 10,
    maxRadius: Math.max(maxRadius, 1e-3),
  };
}

function isLightTheme() {
  const classes = document.documentElement.classList;
  return !classes.contains("dark") && !classes.contains("dark-contrast");
}

const MAX_ELEVATION = (85 * Math.PI) / 180;

export function CraftPreview({
  mesh,
  schematicSvg,
  craftName,
  className,
}: {
  mesh: PackedMesh | null;
  schematicSvg: string | null;
  craftName: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [svgUrl, setSvgUrl] = useState<string | null>(null);

  const needsSvgFallback = !mesh || webglFailed;
  useEffect(() => {
    if (!schematicSvg || !needsSvgFallback) {
      setSvgUrl(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([schematicSvg], { type: "image/svg+xml" }));
    setSvgUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [schematicSvg, needsSvgFallback]);

  useEffect(() => {
    if (!mesh) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) {
      setWebglFailed(true);
      return;
    }
    setWebglFailed(false);

    const fillProg = compileProgram(gl, FILL_VERT, FILL_FRAG);
    const lineProg = compileProgram(gl, LINE_VERT, LINE_FRAG);
    if (!fillProg || !lineProg) {
      if (fillProg) gl.deleteProgram(fillProg);
      if (lineProg) gl.deleteProgram(lineProg);
      setWebglFailed(true);
      return;
    }

    const geometry = unpackMesh(mesh);
    const posBuf = createStaticBuffer(gl, geometry.positions);
    const normBuf = createStaticBuffer(gl, geometry.normals);
    const lineBuf = createStaticBuffer(gl, geometry.lineData);

    let width = 0;
    let height = 0;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      canvas.width = width;
      canvas.height = height;
    };

    const fPos = gl.getAttribLocation(fillProg, "aPos");
    const fNorm = gl.getAttribLocation(fillProg, "aNorm");
    const fillUniforms = getCameraUniforms(gl, fillProg);
    const fillAttribs = [fPos, fNorm];

    const lPos = gl.getAttribLocation(lineProg, "aPos");
    const lNormA = gl.getAttribLocation(lineProg, "aNormA");
    const lNormB = gl.getAttribLocation(lineProg, "aNormB");
    const lTier = gl.getAttribLocation(lineProg, "aTier");
    const lineUniforms = getCameraUniforms(gl, lineProg);
    const lineAttribs = [lPos, lNormA, lNormB, lTier];

    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.polygonOffset(1.5, 2.0);
    syncSize();

    let light = isLightTheme();
    let azimuth = Math.PI / 4;
    let elevation = Math.PI / 6;
    let zoom = 1;
    let dragging = false;
    let pointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    const cam = new Float32Array(6);

    const drawFrame = () => {
      if (!width || !height) syncSize();
      const aspect = width / height;
      const scale = (0.86 * zoom) / (geometry.maxRadius * Math.max(1, 1 / aspect));
      cam[0] = Math.sin(azimuth);
      cam[1] = Math.cos(azimuth);
      cam[2] = Math.sin(elevation);
      cam[3] = Math.cos(elevation);
      cam[4] = scale;
      cam[5] = aspect;

      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.useProgram(fillProg);
      setCameraUniforms(gl, fillUniforms, cam, light);

      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      bindAttrib(gl, fPos, 3);
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      bindAttrib(gl, fNorm, 3);

      gl.drawArrays(gl.TRIANGLES, 0, geometry.vertexCount);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      for (const loc of fillAttribs) if (loc >= 0) gl.disableVertexAttribArray(loc);

      if (geometry.lineVertexCount > 0) {
        gl.useProgram(lineProg);
        setCameraUniforms(gl, lineUniforms, cam, light);

        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
        const stride = 10 * 4;
        bindAttrib(gl, lPos, 3, stride, 0);
        bindAttrib(gl, lNormA, 3, stride, 3 * 4);
        bindAttrib(gl, lNormB, 3, stride, 6 * 4);
        bindAttrib(gl, lTier, 1, stride, 9 * 4);

        gl.drawArrays(gl.LINES, 0, geometry.lineVertexCount);
        for (const loc of lineAttribs) if (loc >= 0) gl.disableVertexAttribArray(loc);
      }
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lastTime = performance.now();
    let rafId = 0;

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      pointerId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      azimuth += dx * 0.01;
      elevation = Math.max(-MAX_ELEVATION, Math.min(MAX_ELEVATION, elevation + dy * 0.01));
      if (reducedMotion) drawFrame();
    };

    const endDrag = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      lastTime = performance.now();
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoom = Math.max(0.6, Math.min(3, zoom * Math.exp(-event.deltaY * 0.0015)));
      if (reducedMotion) drawFrame();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    const themeObserver = new MutationObserver(() => {
      light = isLightTheme();
      if (reducedMotion) drawFrame();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    if (reducedMotion) {
      drawFrame();
    } else {
      const tick = (now: number) => {
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        lastTime = now;
        if (!dragging) azimuth += dt * 0.35;
        drawFrame();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      if (reducedMotion) drawFrame();
    });
    resizeObserver.observe(canvas);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", endDrag);
      canvas.removeEventListener("pointercancel", endDrag);
      canvas.removeEventListener("wheel", onWheel);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      gl.deleteBuffer(posBuf);
      gl.deleteBuffer(normBuf);
      gl.deleteBuffer(lineBuf);
      gl.deleteProgram(fillProg);
      gl.deleteProgram(lineProg);
    };
  }, [mesh]);

  return (
    <figure
      className={cn(
        "relative flex h-68 w-full items-center justify-center overflow-hidden rounded-xs bg-muted select-none",
        className,
      )}
    >
      {mesh && !webglFailed ? (
        <canvas
          ref={canvasRef}
          aria-label={`Interactive 3D view of ${craftName}`}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        />
      ) : svgUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={svgUrl}
          alt={craftName}
          draggable={false}
          className="h-full w-full object-contain p-4"
        />
      ) : (
        <span className="px-4 text-center text-xs text-muted-foreground">No preview available</span>
      )}
    </figure>
  );
}
