"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/*
 * Noise resolving into signal. Every point has two homes: a drifting cloud and a
 * slot in an ordered floor lattice. `uResolve` moves points from one to the
 * other (on load, then with scroll), and the pointer resolves whatever it nears.
 */
const vertex = /* glsl */ `
  attribute vec3 aLattice;
  attribute float aSeed;
  uniform float uTime;
  uniform float uResolve;
  uniform float uScale;
  uniform float uAspect;
  uniform vec2 uPointer;
  varying float vOrder;
  varying float vVerified;
  varying float vFade;

  void main() {
    vec3 drift = vec3(
      sin(uTime * 0.21 + aSeed * 43.0),
      cos(uTime * 0.17 + aSeed * 71.0),
      sin(uTime * 0.13 + aSeed * 19.0)
    ) * 0.35;
    vec3 ordered = aLattice;
    ordered.y += sin(aLattice.x * 0.7 + uTime * 0.6) * cos(aLattice.z * 0.6 + uTime * 0.4) * 0.16;

    float order = smoothstep(0.0, 1.0, clamp(uResolve * 1.8 - aSeed * 0.8, 0.0, 1.0));

    // Pointer influence, measured on screen so it feels direct.
    vec4 probe = projectionMatrix * modelViewMatrix * vec4(mix(position + drift, ordered, order), 1.0);
    vec2 d = probe.xy / probe.w - uPointer;
    d.x *= uAspect;
    float near = smoothstep(0.34, 0.0, length(d));
    order = max(order, near);

    vec3 p = mix(position + drift, ordered, order);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    vVerified = step(0.93, fract(aSeed * 17.31)) * order;
    vOrder = order;
    vFade = smoothstep(17.0, 4.0, -mv.z);
    gl_PointSize = uScale * (1.0 + vVerified * 1.7 + near * 0.8) * (6.0 / -mv.z);
  }
`;

const fragment = /* glsl */ `
  precision mediump float;
  varying float vOrder;
  varying float vVerified;
  varying float vFade;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    // Unresolved points are soft dots; verified ones snap to squares.
    float round = smoothstep(0.5, 0.15, length(uv));
    float square = step(max(abs(uv.x), abs(uv.y)), 0.34);
    float shape = mix(round, square, vVerified);
    if (shape < 0.02) discard;
    vec3 noise = vec3(0.4, 0.49, 0.66);
    vec3 lattice = vec3(0.5, 0.74, 0.86);
    vec3 mint = vec3(0.37, 0.96, 0.72);
    vec3 color = mix(mix(noise, lattice, vOrder), mint, vVerified);
    gl_FragColor = vec4(color, shape * vFade * mix(0.95, 1.0, vVerified));
  }
`;

export default function SignalField() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFailed(true);
      return;
    }

    const small = window.innerWidth < 768;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cols = small ? 56 : 150;
    const rows = small ? 76 : 90;
    const count = cols * rows;
    const cloud = new Float32Array(count * 3);
    const lattice = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      cloud.set([(Math.random() - 0.5) * 18, (Math.random() - 0.4) * 9, -Math.random() * 11 + 2], i * 3);
      lattice.set([((i % cols) / (cols - 1) - 0.5) * 22, -1.9, 2.5 - (Math.floor(i / cols) / (rows - 1)) * 13], i * 3);
      seed[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(cloud, 3));
    geometry.setAttribute("aLattice", new THREE.BufferAttribute(lattice, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

    const uniforms = {
      uTime: { value: 0 },
      uResolve: { value: still ? 1 : 0 },
      uScale: { value: 1 },
      uAspect: { value: 1 },
      uPointer: { value: new THREE.Vector2(9, 9) },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(points);
    const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 40);
    camera.position.set(0, 0, 5);

    const ratio = Math.min(window.devicePixelRatio, 1.75);
    renderer.setPixelRatio(ratio);
    el.appendChild(renderer.domElement);

    const draw = () => renderer.render(scene, camera);
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      uniforms.uAspect.value = camera.aspect;
      uniforms.uScale.value = ratio * (small ? 2.6 : 3.2);
      if (still) draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    let frame = 0;
    let visible = true;
    const start = performance.now();
    const pointer = new THREE.Vector2(9, 9);
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const intro = 1 - Math.pow(1 - Math.min(t / 3.2, 1), 3);
      const scrolled = Math.min(Math.max(window.scrollY / window.innerHeight, 0), 1);
      uniforms.uTime.value = t;
      uniforms.uResolve.value += (intro * 0.68 + scrolled * 0.45 - uniforms.uResolve.value) * 0.06;
      uniforms.uPointer.value.lerp(pointer, 0.09);
      camera.position.y = scrolled * 0.9;
      draw();
      frame = requestAnimationFrame(loop);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (!still && visible && !document.hidden) frame = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    seen.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", run);
    run();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      seen.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", run);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={host} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {failed && (
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[radial-gradient(oklch(var(--line-strong))_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:linear-gradient(to_top,black,transparent)]" />
      )}
    </div>
  );
}
