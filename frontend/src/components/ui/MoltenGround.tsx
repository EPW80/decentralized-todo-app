import React, { useEffect, useRef } from 'react';

const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Domain-warped fbm: slow bronze smoke that brightens to gold along its veins.
const FRAGMENT = `
precision mediump float;
varying vec2 vUv;
uniform float uTime; uniform vec2 uRes; uniform vec2 uPtr;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = .5; for (int i = 0; i < 5; i++){ v += a*n(p); p = p*2.03 + 17.1; a *= .5; } return v; }
void main(){
  vec2 p = (vUv - .5) * vec2(uRes.x/uRes.y, 1.0) * 2.2;
  float t = uTime * .025;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.0*q + vec2(1.7, 9.2) + t*.6), fbm(p + 3.0*q + vec2(8.3, 2.8) - t*.4));
  float f = fbm(p + 3.2*r);
  float vein = smoothstep(.52, .78, f) * (1.0 - smoothstep(.78, .95, f));
  float sheen = pow(clamp(f, 0.0, 1.0), 3.0);
  float lit = 1.0 - smoothstep(.0, .75, distance(vUv, uPtr));
  float vig = 1.0 - smoothstep(.25, 1.05, distance(vUv, vec2(.5, .62)));
  vec3 col = mix(vec3(.36, .22, .08), vec3(.96, .78, .38), vein*.8 + sheen*.4);
  float a = (vein*.55 + sheen*.35) * vig * (.75 + .25*lit) * .21;
  gl_FragColor = vec4(col * a, a);
}
`;

const FRAME_MS = 1000 / 30;
const RESOLUTION = 0.5;

const createProgram = (gl: WebGLRenderingContext): WebGLProgram | null => {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

/**
 * The page ground: a CSS wash with molten smoke drifting over it. Purely
 * decorative, so every failure path simply leaves the wash.
 */
const MoltenGround: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof WebGLRenderingContext === 'undefined') return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const target = { x: 0.5, y: 0.5 };
    const pointer = { x: 0.5, y: 0.5 };
    let time = 40;
    let last = 0;
    let raf = 0;
    let dirty = true;
    let uniforms: Record<'uTime' | 'uRes' | 'uPtr', WebGLUniformLocation | null> | null = null;

    const setup = () => {
      const program = createProgram(gl);
      if (!program) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      uniforms = {
        uTime: gl.getUniformLocation(program, 'uTime'),
        uRes: gl.getUniformLocation(program, 'uRes'),
        uPtr: gl.getUniformLocation(program, 'uPtr'),
      };
      dirty = true;
    };

    const resize = () => {
      canvas.width = Math.max(1, Math.round(window.innerWidth * RESOLUTION));
      canvas.height = Math.max(1, Math.round(window.innerHeight * RESOLUTION));
      gl.viewport(0, 0, canvas.width, canvas.height);
      dirty = true;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!uniforms || document.hidden) {
        last = 0;
        return;
      }
      if (now - last < FRAME_MS || (motion.matches && !dirty)) return;
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      if (!motion.matches) {
        time += dt;
        const ease = Math.min(1, dt * 0.6);
        pointer.x += (target.x - pointer.x) * ease;
        pointer.y += (target.y - pointer.y) * ease;
      }
      gl.uniform1f(uniforms.uTime, time);
      gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
      gl.uniform2f(uniforms.uPtr, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      dirty = false;
    };

    const onPointer = (event: PointerEvent) => {
      target.x = event.clientX / window.innerWidth;
      target.y = 1 - event.clientY / window.innerHeight;
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      uniforms = null;
    };
    const onRestored = () => {
      setup();
      resize();
    };

    setup();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0"
      style={{ background: 'var(--ground-wash)' }}
      aria-hidden="true"
    >
      <div className="absolute inset-0" style={{ background: 'var(--pinstripe)' }} />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};

export default MoltenGround;
