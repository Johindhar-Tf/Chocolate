import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const GRID = 256
const DAMPING = 0.985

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
varying vec2 vUv;

void main() {
  float ts = uTexelSize;
  float hC = texture2D(uHeightMap, vUv).r;
  float hL = texture2D(uHeightMap, vUv + vec2(-ts, 0.0)).r;
  float hR = texture2D(uHeightMap, vUv + vec2( ts, 0.0)).r;
  float hU = texture2D(uHeightMap, vUv + vec2(0.0,  ts)).r;
  float hD = texture2D(uHeightMap, vUv + vec2(0.0, -ts)).r;

  // Compute surface normal from height gradient
  vec3 normal = normalize(vec3(
    (hL - hR) * 12.0,
    2.0,
    (hU - hD) * 12.0
  ));

  // Lighting
  vec3 lightDir = normalize(vec3(0.4, 1.0, 0.6));
  float diffuse = max(dot(normal, lightDir), 0.0);

  vec3 viewDir = normalize(vec3(0.0, 1.0, 0.3));
  vec3 halfVec = normalize(lightDir + viewDir);
  float specular = pow(max(dot(normal, halfVec), 0.0), 96.0);

  // Edge vignette
  vec2 uvC = vUv - 0.5;
  float vignette = 1.0 - dot(uvC, uvC) * 1.4;
  vignette = clamp(vignette, 0.0, 1.0);

  vec3 base = vec3(0.015, 0.018, 0.022);
  vec3 col = base + diffuse * 0.06 + specular * 0.55;
  col *= vignette;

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
  // Absorbing boundary
  for (let i = 0; i < GRID; i++) {
    next[i] = 0
    next[(GRID - 1) * GRID + i] = 0
    next[i * GRID] = 0
    next[i * GRID + GRID - 1] = 0
  }
  // Rotate buffers
  w.prev.set(w.curr)
  w.curr.set(w.next)
}

function addRipple(w, nx, ny, strength = 160, radius = 5) {
  const cx = Math.floor(nx * GRID)
  const cy = Math.floor(ny * GRID)
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const dist = Math.sqrt(dx * dx + dy * dy)
      if (dist <= radius) {
        const px = cx + dx
        const py = cy + dy
        if (px >= 0 && px < GRID && py >= 0 && py < GRID) {
          w.curr[py * GRID + px] = strength * (1 - dist / radius)
        }
      }
    }
  }
}

function fillTexture(w, data) {
  const { curr } = w
  const max = 200
  for (let i = 0; i < GRID * GRID; i++) {
    const v = Math.max(0, Math.min(255, Math.round((curr[i] / max + 0.5) * 255)))
    const idx = i * 4
    data[idx] = v
    data[idx + 1] = v
    data[idx + 2] = v
    data[idx + 3] = 255
  }
}

export default function SurfaceSection() {
  const mountRef = useRef(null)
  const sectionRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    // Scroll reveal
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            setTimeout(() => textRef.current?.classList.add('visible'), 300)
            observer.disconnect()
          }
        })
      },
      { threshold: 0.3 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)

    // Three.js
    const el = mountRef.current
    let W = el.clientWidth
    let H = el.clientHeight

    const renderer = new THREE.WebGLRenderer({ antialias: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(W, H)
    renderer.setClearColor(0x000000)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 100)
    camera.position.set(0, 11, 3.5)
    camera.lookAt(0, 0, 0)

    // Wave simulation
    const wave = initWave()

    // DataTexture
    const texData = new Uint8Array(GRID * GRID * 4)
    texData.fill(128)
    const heightTex = new THREE.DataTexture(texData, GRID, GRID, THREE.RGBAFormat)
    heightTex.needsUpdate = true

    // Geometry + material
    const geo = new THREE.PlaneGeometry(18, 18, GRID - 1, GRID - 1)
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uHeightMap: { value: heightTex },
        uHeightScale: { value: 0.35 },
        uTexelSize: { value: 1.0 / GRID },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.rotation.x = -Math.PI / 2
    scene.add(mesh)

    // Mouse interaction
    const mouse = { x: -1, y: -1, active: false }
    let lastMX = -1, lastMY = -1

    function onMouseMove(e) {
      const rect = el.getBoundingClientRect()
      if (e.clientY < rect.top || e.clientY > rect.bottom) return
      const nx = (e.clientX - rect.left) / rect.width
      const ny = (e.clientY - rect.top) / rect.height
      mouse.x = nx
      mouse.y = ny
      mouse.active = true
    }

    function onTouchMove(e) {
      const t = e.touches[0]
      const rect = el.getBoundingClientRect()
      const nx = (t.clientX - rect.left) / rect.width
      const ny = (t.clientY - rect.top) / rect.height
      mouse.x = nx
      mouse.y = ny
      mouse.active = true
    }

    window.addEventListener('mousemove', onMouseMove)
    el.addEventListener('touchmove', onTouchMove, { passive: true })

    // Resize
    function onResize() {
      W = el.clientWidth
      H = el.clientHeight
      renderer.setSize(W, H)
      camera.aspect = W / H
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', onResize)

    let frameCount = 0
    let animId

    function animate() {
      animId = requestAnimationFrame(animate)
      frameCount++

      // Add ripple from mouse every 2 frames to avoid over-stimulation
      if (mouse.active && frameCount % 2 === 0) {
        const dx = mouse.x - lastMX
        const dy = mouse.y - lastMY
        const moved = Math.abs(dx) + Math.abs(dy)
        if (moved > 0.002) {
          addRipple(wave, mouse.x, mouse.y, 80 + moved * 500, 4)
          lastMX = mouse.x
          lastMY = mouse.y
        }
      }

      // Step wave sim every frame
      stepWave(wave)

      // Update texture in-place (no allocation)
      fillTexture(wave, texData)
      heightTex.needsUpdate = true

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('resize', onResize)
      el.removeEventListener('touchmove', onTouchMove)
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
      id="surface"
      style={{ background: '#000', cursor: 'none' }}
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
        002 &nbsp;/&nbsp; The Surface
      </div>

      {/* Main text */}
      <div
        ref={textRef}
        className="text-overlay reveal"
        style={{
          bottom: '12%',
          left: '50%',
          transform: 'translateX(-50%)',
          textAlign: 'center',
          width: '100%',
          padding: '0 1rem',
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 'clamp(2rem, 5.5vw, 5rem)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--white)',
            textShadow: '0 0 60px rgba(255,255,255,0.12)',
          }}
        >
          Every movement<br />leaves a mark.
        </p>
      </div>

      {/* Cursor instruction */}
      <div
        style={{
          position: 'absolute',
          bottom: '2.5rem',
          right: '2.5rem',
          zIndex: 10,
          fontFamily: 'var(--font-display)',
          fontWeight: 300,
          fontSize: '0.65rem',
          letterSpacing: '0.2em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.2)',
        }}
      >
        Move cursor across surface
      </div>
    </section>
  )
}
