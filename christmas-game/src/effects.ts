import * as T from 'three'
const TAU = Math.PI * 2
const V = T.Vector3
function sprite(type: 'spark' | 'ring' | 'marker' | 'gift') {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 63)
  glow.addColorStop(0, 'white')
  glow.addColorStop(0.21, '#ffffff88')
  glow.addColorStop(1, '#ffffff00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 128)
  ctx.translate(64, 64)
  ctx.fillStyle = ctx.strokeStyle = '#fff'
  ctx.shadowColor = '#fff'
  ctx.shadowBlur = 9
  if (type === 'ring') {
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 47, 0, TAU)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(0, 0, 42, 0, TAU)
    ctx.stroke()
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8)
      ctx.fillRect(46, -2, 4, 4)
    }
    for (const y of [-5, 9]) {
      ctx.beginPath()
      ctx.moveTo(-14, y + 6)
      ctx.lineTo(0, y - 4)
      ctx.lineTo(14, y + 6)
      ctx.lineWidth = 4
      ctx.stroke()
    }
  } else if (type === 'gift') {
    ctx.fillStyle = '#c92136'
    ctx.fillRect(-28, -17, 56, 47)
    ctx.fillStyle = '#ffdd88'
    ctx.fillRect(-5, -17, 10, 47)
    ctx.fillRect(-31, -17, 62, 10)
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(0, -17)
    ctx.bezierCurveTo(-50, -24, -15, -62, 0, -17)
    ctx.bezierCurveTo(50, -24, 15, -62, 0, -17)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(0, -48)
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(4, -4, 48, 0)
      ctx.rotate(TAU / 4)
    }
    ctx.fill()
    if (type === 'marker') {
      ctx.beginPath()
      ctx.moveTo(-15, 39)
      ctx.lineTo(0, 54)
      ctx.lineTo(15, 39)
      ctx.lineWidth = 5
      ctx.stroke()
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export function effects(scene: T.Scene) {
  const star = sprite('spark'),
    gift = sprite('gift'),
    ring = sprite('ring'),
    marker = sprite('marker')
  function make(map: T.Texture, color: number, s: number) {
    const item = new T.Sprite(new T.SpriteMaterial({ map, color, transparent: true, depthWrite: false }))
    item.scale.setScalar(s)
    item.visible = false
    scene.add(item)
    return item
  }
  const beams = Array.from({ length: 14 }, () => {
    const obj = make(marker, 0xffd24f, 4.8)
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.23, 0.04, 4.5, 6),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.55,
        color: 0xffca55,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(beam)
    return { obj, beam }
  })
  const gates = Array.from({ length: 32 }, (_, i) => {
    const obj = make(ring, i % 4 === 0 ? 0xff75ff : 0x52fffa, 13)
    const a = i * 2.4,
      r = i === 0 ? 62 : 36 + Math.sqrt(i / 32) * 140
    obj.position.set(r * Math.sin(a), i === 0 ? 19 : 15 + (i % 6) * 2, r * Math.cos(a))
    return { obj, magic: i % 4 === 0, wait: 0 }
  })
  const slots = Array.from({ length: 10 }, () => ({
    obj: make(gift, 0xffffff, 2.5),
    from: new V(),
    to: new V(),
    life: 0,
  }))
  const n = 2400,
    positions = new Float32Array(n * 3),
    colors = new Float32Array(n * 3)
  const live = Array.from({ length: n }, () => ({
    p: new V(),
    v: new V(),
    c: new T.Color(),
    life: 0,
    max: 1,
    g: 0,
  }))
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const points = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.66,
      map: star,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  scene.add(points)
  let index = 0
  function particle(p: T.Vector3, v: T.Vector3, c: number, life: number, g: number) {
    const b = live[index++ % n]
    b.p.copy(p)
    b.v.copy(v)
    b.c.set(c)
    b.life = b.max = life
    b.g = g
  }
  function burst(p: T.Vector3, firework = false) {
    const color = [0xff3e67, 0xffdf6a, 0x36ffd2, 0xee99ff][Math.floor(Math.random() * 4)]
    for (let i = 0; i < (firework ? 255 : 46); i++) {
      const v = new V()
        .randomDirection()
        .multiplyScalar((firework ? 15 : 5) * (0.45 + Math.random() * 0.8))
      particle(
        p,
        v,
        i % 5 === 0 ? 0xffeaca : firework ? color : 0xffbf36,
        firework ? 1.4 + Math.random() : 0.65 + Math.random() * 0.45,
        firework ? 8 : 4,
      )
    }
  }
  return {
    beams,
    gates,
    burst,
    drop(from: T.Vector3, to: T.Vector3) {
      const s = slots.find((s) => s.life <= 0)
      if (s) {
        s.life = 0.42
        s.from.copy(from)
        s.to.copy(to)
      }
    },
    clear() {
      for (const x of slots) x.life = 0
      for (const q of live) q.life = 0
      colors.fill(0)
      for (const g of gates) g.wait = 0
    },
    update(dt: number, root: T.Object3D, boost: number, attract: boolean) {
      for (const s of slots) {
        s.obj.visible = s.life > 0
        if (!s.obj.visible) continue
        const f = 1 - s.life / 0.42
        s.obj.position.lerpVectors(s.from, s.to, f)
        s.obj.position.y += Math.sin(f * Math.PI) * 1.4
        s.obj.material.rotation = f * 3
        s.life -= dt
      }
      const m = Math.min(14, Math.ceil(dt * (36 + boost * 54)))
      for (let i = 0; i < m; i++) {
        const p = root.localToWorld(new V(i % 2 ? 0.68 : -0.68, -0.42, 1.15))
        particle(
          p,
          new V().randomDirection().multiplyScalar(1.3 + boost),
          i % 4 ? 0xffba38 : 0xfffbd7,
          0.38 + Math.random() * 0.6,
          0.5,
        )
      }
      for (let k = 0; k < n; k++) {
        const x = live[k]
        if (x.life <= 0) continue
        x.life -= dt
        x.p.addScaledVector(x.v, dt)
        if (attract) {
          x.p.x += dt * 6
          x.p.z += dt * 2
        }
        x.v.y -= x.g * dt
        x.p.toArray(positions, k * 3)
        const f = Math.max(0, x.life / x.max) * 1.35
        colors[k * 3] = x.c.r * f
        colors[k * 3 + 1] = x.c.g * f
        colors[k * 3 + 2] = x.c.b * f
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true
    },
  }
}
