import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const GRID = 256
const DAMPING = 0.974

const VERT = `
uniform sampler2D uHeightMap;
uniform float uHeightScale;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  float h = texture2D(uHeightMap, uv).r;
  pos.z += (h - 0.5) * uHeightScale;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`

const FRAG = `
uniform sampler2D uHeightMap;
uniform float uTexelSize;
uniform float uTime;
varying vec2 vUv;

void main() {
  float ts = uTexelSize;
  float hL = texture2D(uHeightMap, vUv + vec2(-ts, 0.0)).r;
  float hR = texture2D(uHeightMap, vUv + vec2( ts, 0.0)).r;
  float hU = texture2D(uHeightMap, vUv + vec2(0.0,  ts)).r;
  float hD = texture2D(uHeightMap, vUv + vec2(0.0, -ts)).r;
  float hC = texture2D(uHeightMap, vUv).r;

  vec3 normal = normalize(vec3(
    (hL - hR) * 14.0,
    2.0,
    (hU - hD) * 14.0
  ));

  // Multiple light directions for rain drama
  vec3 l1 = normalize(vec3(0.3, 1.0, 0.5));
  vec3 l2 = normalize(vec3(-0.4, 0.8, -0.3));

  float d1 = max(dot(normal, l1), 0.0);
  float d2 = max(dot(normal, l2), 0.0);

  vec3 viewDir = normalize(vec3(0.0, 1.0, 0.5));
  vec3 h1 = normalize(l1 + viewDir);
  float spec = pow(max(dot(normal, h1), 0.0), 64.0);

  // Height-based tint for foam/whitecaps
  float heightVal = hC - 0.5;
  float foam = smoothstep(0.08, 0.14, abs(heightVal));

  vec3 base = vec3(0.01, 0.012, 0.015);
  vec3 col = base
    + d1 * 0.07
    + d2 * 0.03
    + spec * 0.7
    + foam * 0.12;

  // Slight horizontal streak effect from rain
  float streak = abs(sin(vUv.x * 180.0 + uTime * 8.0)) * 0.012;
  col += streak * foam;

  gl_FragColor = vec4(col, 1.0);
}
`

function initWave() {
  return {
    curr: new Float32Array(GRID * GRID),
    prev: new Float32Array(GRID * GRID),
    next: new Float32Array(GRID * GRID),
  }
}

function stepWave(w) {
  const { curr, prev, next } = w
  for (let y = 1; y < GRID - 1; y++) {
    for (let x = 1; x < GRID - 1; x++) {
      const i = y * GRID + x
      next[i] =
        ((curr[(y - 1) * GRID + x] +
          curr[(y + 1) * GRID + x] +
          curr[y * GRID + (x - 1)] +
          curr[y * GRID + (x + 1)]) /
          2) -
        prev[i]
      next[i] *= DAMPING
    }
  }
  for (let i = 0; i < GRID; i++) {
    next[i] = 0
    next[(GRID - 1) * GRID + i] = 0
    next[i * GRID] = 0
    next[i * GRID + GRID - 1] = 0
  }
  w.prev.set(w.curr)
  w.curr.set(w.next)
}

function addDrop(w, nx, ny, strength, radius = 2) {
  const cx = Math.floor(nx * GRID)
  const cy = Math.floor(ny * GRID)
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist <= radius) {
        const px = cx + dx
        const py = cy + dy
        if (px >= 0 && px < GRID && py >= 0 && py < GRID) {
          w.curr[py * GRID + px] = strength
        }
      }
    }
  }
}

function fillTexture(w, data) {
  const max = 200
  for (let i = 0; i < GRID * GRID; i++) {
    const v = Math.max(0, Math.min(255, Math.round((w.curr[i] / max + 0.5) * 255)))
    const idx = i * 4
    data[idx] = v
    data[idx + 1] = v
    data[idx + 2] = v
    data[idx + 3] = 255
  }
}

export default function BreakSection() {
  const mountRef = useRef(null)
  const sectionRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    // Scroll reveal
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          setTimeout(() => textRef.current?.classList.add('visible'), 200)
          observer.disconnect()
        }
      },
      { threshold: 0.3 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)

    const el = mountRef.current
    let W = el.clientWidth
    let H = el.clientHeight

    const renderer = new THREE.WebGLRenderer({ antialias: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(W, H)
    renderer.setClearColor(0x000000)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 100)
    camera.position.set(0, 7, 7)
    camera.lookAt(0, 0, 0)

    const wave = initWave()

    const texData = new Uint8Array(GRID * GRID * 4)
    texData.fill(128)
    const heightTex = new THREE.DataTexture(texData, GRID, GRID, THREE.RGBAFormat)
    heightTex.needsUpdate = true

    const geo = new THREE.PlaneGeometry(18, 18, GRID - 1, GRID - 1)
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uHeightMap: { value: heightTex },
        uHeightScale: { value: 0.55 },
        uTexelSize: { value: 1.0 / GRID },
        uTime: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.rotation.x = -Math.PI / 2
    scene.add(mesh)

    function onResize() {
      W = el.clientWidth
      H = el.clientHeight
      renderer.setSize(W, H)
      camera.aspect = W / H
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', onResize)

    // Rain drop schedule — bursts of drops at random positions
    let lastDropTime = 0
    const DROP_INTERVAL = 18 // ms between drops
    const DROPS_PER_BURST = 3

    let animId
    let clock = 0

    function animate(ts) {
      animId = requestAnimationFrame(animate)
      clock = ts * 0.001
      mat.uniforms.uTime.value = clock

      // Add rain drops
      if (ts - lastDropTime > DROP_INTERVAL) {
        for (let i = 0; i < DROPS_PER_BURST; i++) {
          const nx = 0.05 + Math.random() * 0.9
          const ny = 0.05 + Math.random() * 0.9
          const strength = 200 + Math.random() * 250
          addDrop(wave, nx, ny, strength, 2)
        }
        lastDropTime = ts
      }

      stepWave(wave)

      fillTexture(wave, texData)
      heightTex.needsUpdate = true

      renderer.render(scene, camera)
    }

    animate(0)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      geo.dispose()
      mat.dispose()
      heightTex.dispose()
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement)
      observer.disconnect()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="break"
      style={{ background: '#000' }}
    >
      <div
        ref={mountRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Section label */}
      <div
        style={{
          position: 'absolute',
          top: '2.5rem',
          left: '2.5rem',
          zIndex: 10,
          fontFamily: 'var(--font-display)',
          fontWeight: 300,
          fontSize: '0.65rem',
          letterSpacing: '0.25em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.3)',
        }}
      >
        004 &nbsp;/&nbsp; The Break
      </div>

      {/* Large dramatic text — top aligned for visual contrast */}
      <div
        ref={textRef}
        className="text-overlay reveal"
        style={{
          top: '18%',
          right: '6%',
          textAlign: 'right',
          maxWidth: '55%',
          zIndex: 10,
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 'clamp(2.2rem, 6vw, 5.5rem)',
            lineHeight: 0.9,
            letterSpacing: '-0.01em',
            textTransform: 'uppercase',
            color: 'var(--white)',
            textShadow: '0 0 40px rgba(255,255,255,0.15)',
          }}
        >
          Chaos<br />has its<br />own<br />rhythm.
        </p>
      </div>

      {/* Bottom note */}
      <div
        style={{
          position: 'absolute',
          bottom: '2.5rem',
          left: '2.5rem',
          zIndex: 10,
          fontFamily: 'var(--font-display)',
          fontWeight: 300,
          fontSize: '0.65rem',
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.2)',
        }}
      >
        Hundreds of simultaneous collisions
      </div>
    </section>
  )
}
