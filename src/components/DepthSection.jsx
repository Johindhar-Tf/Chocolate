import { useEffect, useRef } from 'react'
import * as THREE from 'three'

const CAUSTIC_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const CAUSTIC_FRAG = `
uniform float uTime;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float caustic(vec2 uv, float t) {
  float c = 0.0;
  vec2 u = uv * 2.5;

  // 4 layers of interference waves
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float freq = 3.0 + fi * 1.1;
    float speed = 0.12 + fi * 0.04;
    float phase = fi * 1.618;

    vec2 dir = vec2(cos(phase), sin(phase + 0.8));
    float wave = sin(dot(u + vec2(sin(u.y * (freq * 0.7) + t * speed * 0.8),
                                   cos(u.x * (freq * 0.6) - t * speed * 0.6)), dir) * freq + t * speed);
    c += abs(wave);
  }
  c /= 5.0;
  c = pow(c, 2.8);
  return c;
}

void main() {
  float c = caustic(vUv, uTime);

  // Stronger near top (light from above), dimmer at depth
  float depthFade = smoothstep(1.0, 0.1, vUv.y);
  // Horizontal variation
  float hVar = 0.6 + 0.4 * sin(vUv.x * 4.0 + uTime * 0.1);

  float brightness = c * depthFade * hVar * 0.18;

  // Edge vignette
  vec2 uvC = vUv - 0.5;
  float vig = 1.0 - dot(uvC * vec2(1.2, 0.8), uvC * vec2(1.2, 0.8)) * 1.5;
  vig = clamp(vig, 0.0, 1.0);

  vec3 col = vec3(brightness) * vig;
  gl_FragColor = vec4(col, 1.0);
}
`

// Bubble particle system (canvas 2D overlay)
class Bubble {
  constructor(W, H) {
    this.reset(W, H, true)
  }

  reset(W, H, init = false) {
    this.x = Math.random() * W
    this.y = init ? Math.random() * H : H + 20
    this.r = 1 + Math.random() * 5
    this.speed = 0.2 + Math.random() * 0.6
    this.drift = (Math.random() - 0.5) * 0.3
    this.opacity = 0.04 + Math.random() * 0.18
    this.wobble = Math.random() * Math.PI * 2
    this.wobbleSpeed = 0.02 + Math.random() * 0.03
    this.W = W
    this.H = H
  }

  update() {
    this.y -= this.speed
    this.wobble += this.wobbleSpeed
    this.x += Math.sin(this.wobble) * 0.3 + this.drift
    if (this.y + this.r < 0) this.reset(this.W, this.H)
  }

  draw(ctx) {
    ctx.beginPath()
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255,255,255,${this.opacity})`
    ctx.lineWidth = 0.5
    ctx.stroke()
    // Inner highlight
    ctx.beginPath()
    ctx.arc(this.x - this.r * 0.3, this.y - this.r * 0.3, this.r * 0.25, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255,255,255,${this.opacity * 0.6})`
    ctx.fill()
  }
}

export default function DepthSection() {
  const mountRef = useRef(null)
  const bubbleCanvasRef = useRef(null)
  const sectionRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    // Scroll reveal
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting) {
          setTimeout(() => textRef.current?.classList.add('visible'), 400)
          observer.disconnect()
        }
      },
      { threshold: 0.3 }
    )
    if (sectionRef.current) observer.observe(sectionRef.current)

    // ── Three.js caustic layer ──
    const el = mountRef.current
    let W = el.clientWidth
    let H = el.clientHeight

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(W, H)
    renderer.setClearColor(0x000000, 0)
    el.appendChild(renderer.domElement)
    renderer.domElement.style.position = 'absolute'
    renderer.domElement.style.inset = '0'

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const geo = new THREE.PlaneGeometry(2, 2)
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: CAUSTIC_VERT,
      fragmentShader: CAUSTIC_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    scene.add(new THREE.Mesh(geo, mat))

    // ── Bubble canvas ──
    const bCanvas = bubbleCanvasRef.current
    const bCtx = bCanvas.getContext('2d')
    bCanvas.width = W
    bCanvas.height = H

    const bubbles = Array.from({ length: 80 }, () => new Bubble(W, H))

    function onResize() {
      W = el.clientWidth
      H = el.clientHeight
      renderer.setSize(W, H)
      bCanvas.width = W
      bCanvas.height = H
      for (const b of bubbles) { b.W = W; b.H = H }
    }
    window.addEventListener('resize', onResize)

    let animId
    let clock = 0

    function animate(ts) {
      animId = requestAnimationFrame(animate)
      clock = ts * 0.001

      mat.uniforms.uTime.value = clock

      renderer.render(scene, camera)

      // Bubbles
      bCtx.clearRect(0, 0, W, H)
      for (const b of bubbles) {
        b.update()
        b.draw(bCtx)
      }
    }

    animate(0)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      geo.dispose()
      mat.dispose()
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement)
      observer.disconnect()
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="depth"
      style={{
        background: 'radial-gradient(ellipse at 50% 0%, #0c0c0c 0%, #000 60%)',
      }}
    >
      {/* Three.js caustic layer */}
      <div
        ref={mountRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Bubble canvas */}
      <canvas
        ref={bubbleCanvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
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
          color: 'rgba(255,255,255,0.25)',
        }}
      >
        003 &nbsp;/&nbsp; The Depth
      </div>

      {/* Text */}
      <div
        ref={textRef}
        className="text-overlay reveal"
        style={{
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          width: '100%',
          padding: '0 1rem',
          zIndex: 10,
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 'clamp(2rem, 5.5vw, 5rem)',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'var(--white)',
            textShadow: '0 0 80px rgba(255,255,255,0.08), 0 0 160px rgba(255,255,255,0.04)',
          }}
        >
          Stillness is<br />never still.
        </p>
      </div>

      {/* Depth gradient overlay (darker at bottom) */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '40%',
          background: 'linear-gradient(to bottom, transparent, rgba(0,0,0,0.7))',
          pointerEvents: 'none',
          zIndex: 5,
        }}
      />
    </section>
  )
}
