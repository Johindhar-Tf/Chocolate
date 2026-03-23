/**
 * Rain-on-glass effect — technique adapted from Lucas Bebber / Codrops
 * https://tympanus.net/Development/RainEffect/
 *
 * Architecture:
 *   1. Canvas 2D  → "water map" texture: each pixel of a drop encodes
 *      R=Y-refraction, G=X-refraction, B=depth/thickness, A=silhouette
 *   2. Three.js WebGL  → full-screen quad reads the water map and displaces
 *      UV lookups into a background texture, creating true lens distortion.
 */

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// ─── tunables ────────────────────────────────────────────────────────────────
const DROP_SIZE   = 64        // sprite canvas resolution
const NUM_SPRITES = 255       // depth-index variants (0–254)
const MIN_R       = 10        // minimum drop radius (logical px)
const MAX_R       = 40        // maximum drop radius
const MAX_DROPS   = 700
const DRIZZLE_PER_FRAME = 1.2 // tiny drizzle drops per frame
const MIN_REFRACTION = 140
const MAX_REFRACTION = 440
const ALPHA_MULTIPLY = 6
const ALPHA_SUBTRACT = 3
const BRIGHTNESS     = 1.05

// ─── GLSL ────────────────────────────────────────────────────────────────────
const VERT = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`

const FRAG = `
precision mediump float;

uniform sampler2D u_waterMap;
uniform sampler2D u_textureFg;
uniform sampler2D u_textureBg;
uniform vec2      u_resolution;
uniform float     u_minRefraction;
uniform float     u_refractionDelta;
uniform float     u_brightness;
uniform float     u_alphaMultiply;
uniform float     u_alphaSubtract;

vec4 compose(vec4 bg, vec4 fg) {
  vec3 bgm = bg.rgb * bg.a;
  vec3 fgm = fg.rgb * fg.a;
  float ia = 1.0 - fg.a;
  float a  = fg.a + bg.a * ia;
  return vec4(a > 0.0 ? (fgm + bgm * ia) / a : vec3(0.0), a);
}

vec2 screenUV() {
  // flip Y so top-left matches canvas convention
  return vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y) / u_resolution;
}

void main() {
  vec2 uv = screenUV();

  // ── background (non-refracted) ──────────────────────────────────────────
  vec4 bg = texture2D(u_textureBg, uv);

  // ── water map at this pixel ─────────────────────────────────────────────
  vec4 wm = texture2D(u_waterMap, uv);
  float d    = wm.b;              // drop thickness  (0–1)
  float refX = wm.g;              // X refraction component (0→-1, 1→+1)
  float refY = wm.r;              // Y refraction component

  float a = clamp(wm.a * u_alphaMultiply - u_alphaSubtract, 0.0, 1.0);

  // ── lens refraction ─────────────────────────────────────────────────────
  vec2  refVec = (vec2(refX, refY) - 0.5) * 2.0;
  vec2  px     = 1.0 / u_resolution;
  float mag    = u_minRefraction + d * u_refractionDelta;
  vec2  refPos = clamp(uv + px * refVec * mag, vec2(0.001), vec2(0.999));

  vec4 fgTex = texture2D(u_textureFg, refPos);

  // ── drop shadow (slightly below, proportional to depth) ─────────────────
  float shadowA = texture2D(u_waterMap, uv - vec2(0.0, d * 5.5 * px.y)).a;
  shadowA = clamp(shadowA * u_alphaMultiply - (u_alphaSubtract + 0.5), 0.0, 1.0) * 0.28;
  vec4 shadow = vec4(0.0, 0.0, 0.0, shadowA);

  vec4 fg = compose(shadow, vec4(fgTex.rgb * u_brightness, a));
  gl_FragColor = compose(bg, fg);
}
`

// ─── procedurally build drop-color canvas (encodes surface normals in RG) ────
function buildDropColorCanvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i  = (y * size + x) * 4
      const nx = (x / (size - 1)) * 2 - 1   // -1..+1 (X normal)
      const ny = (y / (size - 1)) * 2 - 1   // -1..+1 (Y normal)
      d[i]   = Math.round((ny * 0.5 + 0.5) * 255)  // R = Y
      d[i+1] = Math.round((nx * 0.5 + 0.5) * 255)  // G = X
      d[i+2] = 0    // B = 0; screen-blended to depth index per sprite
      d[i+3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

// ─── drop alpha mask (soft teardrop silhouette) ───────────────────────────────
function buildDropAlphaCanvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  const cx = size * 0.5, cy = size * 0.46
  const rx = size * 0.36, ry = size * 0.42
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i  = (y * size + x) * 4
      const ex = (x - cx) / rx
      const ey = (y - cy) / ry
      const r2 = ex * ex + ey * ey
      if (r2 <= 1.0) {
        const alpha = Math.min(255, Math.round((1.0 - r2) * 340))
        d[i] = d[i+1] = d[i+2] = 255
        d[i+3] = alpha
      }
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

// ─── bake 255 sprites (each has a unique blue-channel depth index) ─────────────
function buildSprites(colorC, alphaC) {
  const size    = DROP_SIZE
  const sprites = []
  // Reuse a single buffer canvas to avoid allocating 255 separate ones
  const buf  = document.createElement('canvas')
  buf.width  = buf.height = size
  const bCtx = buf.getContext('2d')

  for (let i = 0; i < NUM_SPRITES; i++) {
    const s  = document.createElement('canvas')
    s.width  = s.height = size
    const ctx = s.getContext('2d')

    // 1. Start with the normal color map
    bCtx.clearRect(0, 0, size, size)
    bCtx.globalCompositeOperation = 'source-over'
    bCtx.drawImage(colorC, 0, 0)
    // 2. Screen-blend blue channel to encode depth index
    bCtx.globalCompositeOperation = 'screen'
    bCtx.fillStyle = `rgba(0,0,${i},1)`
    bCtx.fillRect(0, 0, size, size)

    // 3. Stamp alpha mask, then paste the colored buffer inside it
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(alphaC, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(buf, 0, 0)

    sprites.push(s)
  }
  return sprites
}

// ─── background texture: dark + rain streaks ─────────────────────────────────
function buildBgCanvas(W, H) {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#040406'
  ctx.fillRect(0, 0, W, H)

  const count = Math.floor((W * H) / 1800)
  for (let i = 0; i < count; i++) {
    const x   = Math.random() * W
    const y   = Math.random() * H
    const len = 14 + Math.random() * 38
    const op  = 0.05 + Math.random() * 0.1
    const grd = ctx.createLinearGradient(x, y, x - 1.5, y + len)
    grd.addColorStop(0,   `rgba(200,210,255,0)`)
    grd.addColorStop(0.35, `rgba(200,210,255,${op})`)
    grd.addColorStop(1,   `rgba(200,210,255,0)`)
    ctx.strokeStyle = grd
    ctx.lineWidth   = 0.35 + Math.random() * 0.55
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1.5, y + len); ctx.stroke()
  }
  return c
}

// ─── foreground texture: what you see THROUGH the drops (magnified + brighter) ─
function buildFgCanvas(W, H) {
  // Slightly brighter/more visible version — the lens concentrates ambient light
  const c = document.createElement('canvas')
  // Use a smaller canvas so refraction "zooms in" through the drop
  const scale = 0.75
  c.width  = Math.round(W * scale)
  c.height = Math.round(H * scale)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#080810'
  ctx.fillRect(0, 0, c.width, c.height)

  const count = Math.floor((c.width * c.height) / 800)
  for (let i = 0; i < count; i++) {
    const x   = Math.random() * c.width
    const y   = Math.random() * c.height
    const len = 10 + Math.random() * 28
    const op  = 0.09 + Math.random() * 0.16
    const grd = ctx.createLinearGradient(x, y, x - 1, y + len)
    grd.addColorStop(0,    `rgba(220,230,255,0)`)
    grd.addColorStop(0.3,  `rgba(220,230,255,${op})`)
    grd.addColorStop(1,    `rgba(220,230,255,0)`)
    ctx.strokeStyle = grd
    ctx.lineWidth   = 0.3 + Math.random() * 0.4
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1, y + len); ctx.stroke()
  }

  // Subtle bright grain so the lens effect has visible texture to distort
  const id = ctx.getImageData(0, 0, c.width, c.height)
  const dt  = id.data
  for (let j = 0; j < dt.length; j += 4) {
    const n = (Math.random() - 0.5) * 14
    dt[j]   = Math.max(0, Math.min(255, dt[j]   + n))
    dt[j+1] = Math.max(0, Math.min(255, dt[j+1] + n))
    dt[j+2] = Math.max(0, Math.min(255, dt[j+2] + n + 4))
  }
  ctx.putImageData(id, 0, 0)
  return c
}

// ─── physics helpers ─────────────────────────────────────────────────────────
function rnd(min, max) { return min + Math.random() * (max - min) }

class Drop {
  constructor(x, y, r) {
    this.x = x; this.y = y; this.r = r
    this.spreadX   = 1.5
    this.spreadY   = 1.5
    this.momentum  = 0
    this.momentumX = rnd(-0.3, 0.3)
    this.lastSpawn = 0
    this.nextSpawn = rnd(15, 30)
    this.killed    = false
  }
}

// depth index: bigger, rounder drops = higher index = more refraction
function depthIndex(drop) {
  const deltaR = MAX_R - MIN_R
  let d = Math.max(0, Math.min(1, ((drop.r - MIN_R) / deltaR) * 0.9))
  d *= 1 / (((drop.spreadX + drop.spreadY) * 0.5) + 1)
  return Math.floor(d * (NUM_SPRITES - 1))
}

function drawDropOnMap(ctx, drop, sprites, W, H) {
  const { x, y, r, spreadX, spreadY } = drop
  const idx = depthIndex(drop)
  const drawW = r * 2 * (1 + spreadX)
  const drawH = r * 2 * (1 + spreadY)
  ctx.drawImage(sprites[idx], x - drawW / 2, y - drawH / 2, drawW, drawH)
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function RainCanvas() {
  const containerRef = useRef(null)

  useEffect(() => {
    const container = containerRef.current
    let W = window.innerWidth
    let H = window.innerHeight
    const dpr = window.devicePixelRatio || 1

    // ── build sprites (once) ──────────────────────────────────────────────
    const colorC   = buildDropColorCanvas(DROP_SIZE)
    const alphaC   = buildDropAlphaCanvas(DROP_SIZE)
    const sprites  = buildSprites(colorC, alphaC)

    // tiny drizzle drop clearing brush (erases background drizzle in drop path)
    const clearBrush = (() => {
      const cb = document.createElement('canvas')
      cb.width = cb.height = 96
      const cCtx = cb.getContext('2d')
      const grd = cCtx.createRadialGradient(48, 48, 0, 48, 48, 48)
      grd.addColorStop(0, 'rgba(0,0,0,1)')
      grd.addColorStop(1, 'rgba(0,0,0,0)')
      cCtx.fillStyle = grd
      cCtx.beginPath(); cCtx.arc(48, 48, 48, 0, Math.PI * 2); cCtx.fill()
      return cb
    })()

    // ── drizzle canvas (small static background drops) ────────────────────
    const drizzleC   = document.createElement('canvas')
    drizzleC.width   = W; drizzleC.height = H
    const drizzleCtx = drizzleC.getContext('2d')

    // ── water map canvas (uploaded to GPU each frame) ─────────────────────
    const mapC   = document.createElement('canvas')
    mapC.width   = W; mapC.height = H
    const mapCtx = mapC.getContext('2d')

    // ── build background textures ─────────────────────────────────────────
    const bgC = buildBgCanvas(W, H)
    const fgC = buildFgCanvas(W, H)

    // ── Three.js setup ────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true })
    renderer.setPixelRatio(dpr)
    renderer.setSize(W, H)
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    const scene    = new THREE.Scene()
    const camera   = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    // Create DataTextures (waterMap updated every frame; bg/fg static)
    function canvasToTexture(c) {
      const t = new THREE.CanvasTexture(c)
      t.minFilter = THREE.LinearFilter
      t.magFilter = THREE.LinearFilter
      return t
    }
    const waterMapTex = canvasToTexture(mapC)
    const bgTex       = canvasToTexture(bgC)
    const fgTex       = canvasToTexture(fgC)

    const uniforms = {
      u_waterMap:       { value: waterMapTex },
      u_textureFg:      { value: fgTex },
      u_textureBg:      { value: bgTex },
      u_resolution:     { value: new THREE.Vector2(W, H) },
      u_minRefraction:  { value: MIN_REFRACTION },
      u_refractionDelta:{ value: MAX_REFRACTION - MIN_REFRACTION },
      u_brightness:     { value: BRIGHTNESS },
      u_alphaMultiply:  { value: ALPHA_MULTIPLY },
      u_alphaSubtract:  { value: ALPHA_SUBTRACT },
    }

    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader:   VERT,
      fragmentShader: FRAG,
      transparent:    true,
      depthWrite:     false,
    })
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat))

    // ── drop physics state ────────────────────────────────────────────────
    const drops = []
    let drizzleCounter = 0

    function spawnDrop(x, y, r) {
      if (drops.length >= MAX_DROPS) return
      drops.push(new Drop(x, y, r))
    }

    // Seed initial drops so screen doesn't look empty on first frame
    for (let i = 0; i < 60; i++) {
      spawnDrop(
        rnd(MIN_R, W - MIN_R),
        rnd(MIN_R, H * 0.85),
        rnd(MIN_R, MIN_R + (MAX_R - MIN_R) * 0.4)
      )
    }

    function stepPhysics(dt) {
      // ── drizzle (background mist drops) ──────────────────────────────
      drizzleCtx.globalCompositeOperation = 'destination-out'
      drizzleCtx.fillStyle = `rgba(0,0,0,${0.009 * dt})`
      drizzleCtx.fillRect(0, 0, W, H)
      drizzleCtx.globalCompositeOperation = 'source-over'

      drizzleCounter += DRIZZLE_PER_FRAME * dt
      while (drizzleCounter >= 1) {
        drizzleCounter--
        const dr = rnd(MIN_R * 0.25, MIN_R * 0.7)
        const d  = new Drop(rnd(0, W), rnd(0, H), dr)
        d.spreadX = 0; d.spreadY = 0
        drawDropOnMap(drizzleCtx, d, sprites, W, H)
      }

      // ── spawn new large drops ─────────────────────────────────────────
      const spawnCount = Math.floor(rnd(1, 3) * dt * 0.8)
      for (let i = 0; i < spawnCount; i++) {
        spawnDrop(
          rnd(MAX_R, W - MAX_R),
          rnd(-MAX_R, 0),   // start just above screen
          rnd(MIN_R, MAX_R)
        )
      }

      // ── update existing drops ─────────────────────────────────────────
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i]
        if (drop.killed) { drops.splice(i, 1); continue }

        // spread decay
        drop.spreadX = Math.max(0, drop.spreadX * Math.pow(0.4, dt))
        drop.spreadY = Math.max(0, drop.spreadY * Math.pow(0.7, dt))

        // gravity — probability increases with size
        if (Math.random() < (drop.r / MAX_R) * 0.35 * dt) {
          drop.momentum += rnd(0.5, 1.5) * (drop.r / MAX_R)
        }

        // move
        drop.momentumX *= Math.pow(0.7, dt)
        drop.x         += drop.momentumX * dt
        drop.y         += drop.momentum  * dt
        drop.momentum  *= Math.pow(0.98, dt)

        // trail: spawn small drops behind a falling drop
        if (drop.momentum > 0.8 && drop.r > MIN_R * 1.2) {
          drop.lastSpawn += drop.momentum * dt
          if (drop.lastSpawn > drop.nextSpawn) {
            drop.lastSpawn = 0
            drop.nextSpawn = rnd(20, 40) / drop.r
            const tr = rnd(MIN_R * 0.3, drop.r * 0.45)
            const td = new Drop(
              drop.x + rnd(-drop.r * 0.3, drop.r * 0.3),
              drop.y - drop.r * 0.5,
              tr
            )
            td.spreadX = drop.spreadX * 0.5
            td.spreadY = drop.spreadY * 0.5
            drops.push(td)

            // erase drizzle under the falling drop's path
            drizzleCtx.globalCompositeOperation = 'destination-out'
            const cbR = drop.r * 2.5
            drizzleCtx.drawImage(clearBrush, drop.x - cbR, drop.y - cbR * 0.5, cbR * 2, cbR * 3)
            drizzleCtx.globalCompositeOperation = 'source-over'
          }
        }

        // collision — check a window of subsequent drops (sorted roughly by Y)
        for (let j = i + 1; j < Math.min(i + 60, drops.length); j++) {
          const other = drops[j]
          if (other.killed) continue
          const dx  = drop.x - other.x
          const dy  = drop.y - other.y
          const rSum = (drop.r + other.r) * 0.85
          if (dx * dx + dy * dy < rSum * rSum) {
            // smaller is absorbed by larger
            const [big, small] = drop.r >= other.r ? [drop, other] : [other, drop]
            big.r = Math.sqrt(big.r * big.r + small.r * small.r * 0.8)
            big.r = Math.min(big.r, MAX_R)
            big.momentum  = Math.max(big.momentum, small.momentum * 0.6)
            big.spreadX   = Math.max(big.spreadX, small.spreadX)
            big.spreadY   = Math.max(big.spreadY, small.spreadY) * 1.2
            small.killed  = true
          }
        }

        // remove if offscreen
        if (drop.y - drop.r > H || drop.x < -MAX_R || drop.x > W + MAX_R) {
          drop.killed = true
        }
      }
    }

    function renderWaterMap() {
      mapCtx.clearRect(0, 0, W, H)
      // drizzle layer (small static drops)
      mapCtx.drawImage(drizzleC, 0, 0)
      // large drops
      for (const drop of drops) {
        if (!drop.killed) drawDropOnMap(mapCtx, drop, sprites, W, H)
      }
      waterMapTex.needsUpdate = true
    }

    // ── resize ────────────────────────────────────────────────────────────
    function onResize() {
      W = window.innerWidth; H = window.innerHeight
      renderer.setSize(W, H)
      uniforms.u_resolution.value.set(W, H)
      mapC.width  = W; mapC.height = H
      drizzleC.width = W; drizzleC.height = H

      // Rebuild bg/fg textures
      const newBg = buildBgCanvas(W, H)
      const newFg = buildFgCanvas(W, H)
      bgTex.image = newBg; bgTex.needsUpdate = true
      fgTex.image = newFg; fgTex.needsUpdate = true
    }
    window.addEventListener('resize', onResize)

    // ── animation loop ────────────────────────────────────────────────────
    let animId, lastTs = 0
    function animate(ts) {
      animId = requestAnimationFrame(animate)
      const dt = Math.min((ts - lastTs) / 16.67, 3)  // normalize to 60fps; cap at 3x
      lastTs = ts

      stepPhysics(dt)
      renderWaterMap()
      renderer.render(scene, camera)
    }
    animate(0)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
      renderer.dispose()
      mat.dispose()
      waterMapTex.dispose()
      bgTex.dispose()
      fgTex.dispose()
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      style={{ position: 'fixed', inset: 0, zIndex: 100, pointerEvents: 'none' }}
    />
  )
}
