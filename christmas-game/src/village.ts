import * as THREE from 'three'
import { Flares, MeshBatches, Yard, type Tint } from './village-meshes'
import { church, clocktower } from './village-landmarks'
import { makeTrain, railDistance } from './village-train'

const TAU = Math.PI * 2
const SNOW = 0xe3ecff
const OLD_SNOW = 0xb4c6e4
const IRON = 0x283146
const TRIM = 0x583c42
const IVORY = 0xffd998
const LANDMARKS = [
  { x: -27, z: -27, radius: 13 },
  { x: 26, z: -22, radius: 15 },
]

const facades = [
  0xb64c49, 0xbe7952, 0xc4955b, 0x4d8a79, 0x43778b, 0x6967a0, 0xb26a7e, 0xc4a38a, 0x627e62,
]
const roofs = [0x684550, 0x873e46, 0x355969, 0x43527b, 0x484651, 0x735050]
const bulbs = [0xffb45b, 0xf47a89, 0x94e2dc, 0xffdf9e, 0xff8663]
const glass = [0xfac269, 0xffd68e, 0xfeb86c, 0xe6a869, 0xffd2a0]
type Point = { x: number; z: number }
type House = Point & { y: number }
type Random = () => number

function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function pick<T>(choices: readonly T[], random: Random) {
  return choices[Math.floor(random() * choices.length)]
}

function circleDisk(
  parent: THREE.Object3D,
  r: number,
  x: number,
  z: number,
  y: number,
  color: Tint,
  segments = 64,
) {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(r, segments),
    new THREE.MeshLambertMaterial({ color }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, y, z)
  parent.add(mesh)
}

function snowfield(parent: THREE.Object3D) {
  const verts: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const steps = 88,
    layers = 29
  const neutral = new THREE.Color(0xb2c3e4)
  const drift = new THREE.Color(0xd2dff3)
  for (let layer = 0; layer <= layers; layer++) {
    for (let step = 0; step < steps; step++) {
      const angle = (step / steps) * TAU
      const r = (layer / layers) * 440
      const x = r * Math.cos(angle)
      const z = r * Math.sin(angle)
      const coverage = 0.5 + 0.2 * Math.cos(x * 0.2 + z * 0.11) + 0.23 * Math.sin(z * 0.38)
      const shade = neutral.clone().lerp(drift, coverage)
      const relief = Math.max(0, Math.min(1, (r - 239) / 80))
      verts.push(x, -0.17 + relief * (Math.sin(x * 0.19) * Math.cos(z * 0.2) * 0.75), z)
      colors.push(shade.r, shade.g, shade.b)
      if (layer < layers) {
        const a = layer * steps + step
        const b = layer * steps + ((step + 1) % steps)
        indices.push(a, b, a + steps, b, b + steps, a + steps)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  parent.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true })))
}

function riverZ(x: number) {
  return -65 + Math.sin(x * 0.031 - 0.7) * 8.7 + Math.sin(x * 0.013) * 6
}

function roadStrip(
  batch: MeshBatches,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  width: number,
  y: number,
  color: Tint,
) {
  const dx = bx - ax,
    dz = bz - az
  batch.add(
    'box',
    (ax + bx) / 2,
    y,
    (az + bz) / 2,
    width,
    0.035,
    Math.hypot(dx, dz) + 0.16,
    color,
    Math.atan2(dx, dz),
  )
}

function iceRiver(parent: THREE.Object3D, batch: MeshBatches, random: Random) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const cross = [-11, -9.7, -8.2, -6.7, -3.6, 0, 3.4, 6.2, 8.4, 9.7, 11]
  const shades = [
    0xc2d1e8, 0xb5cce5, 0x779eac, 0x42788f, 0x345875, 0x375b7f, 0x456b8b, 0x4e8298, 0x8eb5c9, 0xb6cde6,
    0xc2d1e8,
  ]
  for (let i = 0; i <= 176; i++) {
    const x = -440 + i * 5
    cross.forEach((offset, j) => {
      positions.push(
        x,
        -0.085 + (j === 0 || j === cross.length - 1 ? 0.05 : 0),
        riverZ(x) + offset + Math.sin(x * 0.19 + j * 0.39) * 0.58,
      )
      const color = new THREE.Color(shades[j]).multiplyScalar(0.84 + random() * 0.25)
      colors.push(color.r, color.g, color.b)
      if (i < 176 && j + 1 < cross.length) {
        const a = i * cross.length + j
        const b = a + cross.length
        indices.push(a, a + 1, b, b, a + 1, b + 1)
      }
    })
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  parent.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true })))
  for (let i = 0; i < 173; i++) {
    const x = (random() - 0.5) * 490
    const edge = (random() > 0.5 ? 1 : -1) * (5 + random() * 4.9)
    batch.add(
      'gem',
      x,
      -0.065,
      riverZ(x) + edge,
      0.9 + random() * 7,
      0.08,
      0.2 + random() * 1.2,
      pick(shades, random),
    )
  }
}

function streets(batch: MeshBatches) {
  for (let street = -4; street <= 4; street++) {
    const x = street * 43
    const extent = Math.sqrt(222 ** 2 - x ** 2)
    const river = riverZ(x)
    const width = street === 0 ? 10 : 6.4
    roadStrip(batch, x, -extent, x, river - 9.8, width + 3.3, -0.035, 0xbdc8de)
    roadStrip(batch, x, river + 9.8, x, extent, width + 3.3, -0.035, 0xbdc8de)
    roadStrip(batch, x, -extent, x, river - 9.8, width, 0, 0x8394b3)
    roadStrip(batch, x, river + 9.8, x, extent, width, 0, 0x879ab8)

    if (street === -2) continue
    const z = street * 43
    roadStrip(batch, -extent, z, extent, z, width + 2.7, -0.038, 0xb1c0d6)
    roadStrip(batch, -extent, z, extent, z, width, -0.003, 0x899bb8)
  }

  for (let i = 0; i < 250; i++) {
    const along = (i / 250) * 418 - 209
    if (Math.abs(along - riverZ(0)) < 11 || Math.abs(along) < 21) continue
    for (const side of [-1, 1]) {
      batch.add('box', side * 5.15, 0.06, along, 0.39, 0.12, 1.27, i % 4 ? OLD_SNOW : 0xcedaeb)
    }
  }
}

function roof(
  yard: Yard,
  y: number,
  w: number,
  h: number,
  d: number,
  tile: Tint,
  wall: Tint,
  centerZ = 0,
  centerX = 0,
) {
  const span = w * 0.5
  const rise = Math.atan2(h, span)
  const length = Math.hypot(h, span)
  yard.part('gable', centerX, y + h / 2, centerZ, w, h, d, wall)
  for (const side of [-1, 1]) {
    yard.box(
      centerX + side * span * 0.52,
      y + h * 0.5,
      centerZ,
      length + 0.98,
      0.27,
      d + 0.94,
      tile,
      -side * rise,
    )
    yard.box(
      centerX + side * span * 0.49,
      y + h * 0.5 + 0.21,
      centerZ,
      length + 0.69,
      0.27,
      d + 0.65,
      side === 1 ? SNOW : 0xf5f5ff,
      -side * rise,
    )
    yard.box(centerX + side * (span + 0.21), y - 0.19, centerZ, 0.24, 0.28, d + 0.97, tile)
  }
  yard.box(centerX, y + h + 0.18, centerZ, 0.34, 0.29, d + 0.71, 0xe8eefc)
}

function window(
  yard: Yard,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color: Tint,
  outer: Tint,
  face = 1,
  shutters = false,
) {
  yard.box(x, y, z, width + 0.26, height + 0.25, 0.16, outer)
  yard.glow(x, y, z + face * 0.092, width, height, 0.036, color)
  yard.box(x, y, z + face * 0.128, 0.065, height, 0.062, outer)
  yard.box(x, y + height * 0.05, z + face * 0.13, width, 0.06, 0.066, outer)
  yard.box(x, y - height / 2 - 0.095, z + face * 0.08, width + 0.4, 0.12, 0.38, SNOW)
  if (shutters) {
    for (const side of [-1, 1]) {
      yard.box(x + side * (width / 2 + 0.29), y, z + face * 0.095, 0.31, height * 0.9, 0.13, 0x557278)
    }
  }
}

function house(
  batch: MeshBatches,
  x: number,
  z: number,
  yaw: number,
  random: Random,
  detail: boolean,
  inwardChimney = false,
  flares?: Flares,
) {
  const yard = new Yard(batch, x, z, yaw)
  const firstWindow = batch.windowCount
  const w = 7.1 + random() * 2.35,
    d = 7.3 + random() * 2.5
  const h = 4.5 + random() * 2.05,
    gable = 2.7 + random() * 1.55
  const color = pick(facades, random)
  const tile = pick(roofs, random)
  const wood = pick([TRIM, 0x66453a, 0x394958, 0x49635e], random)
  const timbered = random() > 0.51
  const plaster = new THREE.Color(color).lerp(new THREE.Color(0xf6c9a4), timbered ? 0.21 : 0.05)
  yard.box(0.46, 0.012, -0.52, w + 1.55, 0.06, d + 1.8, 0x879ab6)
  yard.box(0, 0.39, 0, w + 0.24, 0.78, d + 0.22, 0x6b6b81)
  yard.box(0, h / 2 + 0.16, 0, w, h - 0.32, d, plaster)
  yard.box(0, h - 0.07, 0, w + 0.18, 0.23, d + 0.15, wood)
  roof(yard, h, w, gable, d, tile, plaster)

  for (const face of [1, -1]) {
    const edge = (face * (d + 0.12)) / 2
    const symmetric = timbered ? wood : new THREE.Color(plaster).lerp(new THREE.Color(0xf1d0af), 0.48)
    for (const side of [-1, 1]) {
      yard.box(side * (w / 2 - 0.12), h / 2, edge - face * 0.09, 0.24, h, 0.26, symmetric)
      if (timbered && (detail || face > 0)) {
        yard.box(
          side * w * 0.223,
          h + gable * 0.49,
          edge,
          Math.hypot(w / 2, gable) * 0.9,
          0.17,
          0.13,
          wood,
          -side * Math.atan2(gable, w / 2),
        )
      }
    }
    yard.box(0, h * 0.48, edge, w, 0.2, 0.15, symmetric)
    window(yard, 0, h + gable * 0.32, edge, 0.85, 0.83, pick(glass, random), wood, face)
    for (const side of [-1, 1]) {
      window(
        yard,
        side * w * 0.27,
        h * 0.77,
        edge,
        w * 0.15,
        h * 0.21,
        pick(glass, random),
        wood,
        face,
        detail && face > 0 && timbered,
      )
      if (flares && (face > 0 || (detail && side > 0))) {
        const light = yard.point(side * w * 0.27, edge + face * 0.22)
        flares.add(light.x, h * 0.77, light.z, detail ? 3.05 : 2.43, 0xffad71)
      }
      if (detail || face > 0) {
        window(
          yard,
          side * w * 0.29,
          h * 0.284,
          edge,
          w * 0.144,
          h * 0.23,
          pick(glass, random),
          wood,
          face,
        )
      }
    }
  }
  const front = d * 0.5 + 0.1
  yard.box(0, 1.23, front, 1.24, 2.46, 0.21, wood)
  yard.box(0, 1.17, front + 0.12, 0.93, 2.32, 0.09, tile)
  yard.glow(0, 1.75, front + 0.18, 0.58, 0.61, 0.07, 0xeeb777)
  yard.box(0, 0.14, front + 0.31, 1.4, 0.25, 0.78, 0xc7c8d5)
  yard.box(0, 2.57, front + 0.33, 1.58, 0.19, 1.03, SNOW, 0.02)

  if (detail) {
    for (const side of [-1, 1]) {
      const flank = new Yard(
        batch,
        yard.point(side * (w / 2 + 0.07), 0).x,
        yard.point(side * (w / 2 + 0.07), 0).z,
        yaw + (side * Math.PI) / 2,
      )
      window(flank, 0, h * 0.73, 0, 1.01, 1.15, pick(glass, random), wood)
      window(flank, d * 0.27, h * 0.29, 0, 1.01, 1.15, pick(glass, random), wood)
    }
    for (let i = -3; i <= 3; i++) {
      const y = h - 0.24 - Math.cos(i * 0.56) * 0.25
      yard.part('gem', i * 0.58, y, front + 0.065, 0.72, 0.33, 0.35, 0x264e50)
      if (timbered || i % 2 === 0)
        yard.part(
          'ball',
          i * 0.58,
          y - 0.09,
          front + 0.21,
          0.135,
          0.135,
          0.135,
          bulbs[(i + 3) % bulbs.length],
          0,
          0,
          0,
          'glow',
        )
    }
  }
  const sign = inwardChimney ? Math.sign(-x * Math.cos(yaw)) : random() > 0.5 ? 1 : -1
  const cx = sign * w * (0.21 + random() * 0.12),
    cz = (random() - 0.5) * d * 0.55
  const chimneyHeight = h + gable + 0.8 + random() * 0.64
  const chimneyBottom = h + gable * 0.25
  const brick = pick([0x915457, 0x826477, 0x97574d], random)
  yard.box(cx, (chimneyHeight + chimneyBottom) / 2, cz, 1.17, chimneyHeight - chimneyBottom, 1.13, brick)
  yard.box(cx, chimneyHeight - 0.16, cz, 1.43, 0.32, 1.39, 0xcba4a4)
  yard.box(cx, chimneyHeight + 0.025, cz, 1.37, 0.09, 1.34, SNOW)
  yard.box(cx, chimneyHeight + 0.075, cz, 0.87, 0.016, 0.85, 0x353746)
  const chimney = yard.point(cx, cz)
  return { chimney: { ...chimney, y: chimneyHeight + 0.087 }, firstWindow, endWindow: batch.windowCount }
}

function pine(batch: MeshBatches, x: number, z: number, size: number, random: Random, shadows: Flares) {
  const yaw = random() * TAU
  const green = pick([0x234a53, 0x255363, 0x2b5d63, 0x37656a, 0x28495e], random)
  batch.add('cylinder', x, size * 0.13, z, size * 0.088, size * 0.26, size * 0.088, 0x625063, yaw)
  shadows.add(x + 0.25, 0.039, z - 0.25, size * 1.45, 0x465b80)
  for (let tier = 0; tier < 4; tier++) {
    const r = size * (0.58 - 0.108 * tier)
    const h = size * (0.43 - tier * 0.032)
    const y = size * (0.29 + tier * 0.17)
    batch.add('cone', x, y, z, r, h, r, green, yaw + tier)
    batch.add(
      'cone',
      x,
      y + size * 0.06,
      z,
      r * 0.87,
      h * 0.84,
      r * 0.87,
      tier % 2 ? 0xc7d9ed : 0xe4ebfa,
      yaw + tier,
    )
  }
}

function lamp(batch: MeshBatches, flares: Flares, x: number, z: number, ground = 0, pools?: Flares) {
  const yard = new Yard(batch, x, z, 0, ground)
  yard.part('cylinder', 0, 0.15, 0, 0.5, 0.29, 0.5, 0x767e95)
  yard.part('cylinder', 0, 1.55, 0, 0.13, 3.06, 0.13, IRON)
  yard.part('cylinder', 0, 0.52, 0, 0.24, 0.77, 0.24, IRON)
  yard.box(0, 3.05, 0, 0.52, 0.12, 0.49, IRON)
  yard.glow(0, 3.35, 0, 0.38, 0.53, 0.38, 0xffc579)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) yard.box(sx * 0.22, 3.35, sz * 0.22, 0.06, 0.62, 0.06, IRON)
  }
  yard.part('spike', 0, 3.73, 0, 0.62, 0.33, 0.62, IRON, Math.PI / 4)
  yard.part('ball', 0, 3.91, 0, 0.17, 0.16, 0.17, IVORY)
  flares.add(x, ground + 3.36, z, 5, 0xff994e)
  pools?.add(x, ground + 0.085, z, 11, 0xffa05d)
}

function bridges(batch: MeshBatches, flares: Flares) {
  for (let i = -4; i <= 4; i++) {
    const x = i * 43
    const z = riverZ(x)
    const w = i === 0 ? 10.8 : 7.2
    const length = 21.6
    const deck = (t: number) => 0.18 + 1.43 * Math.cos((t * Math.PI) / 2)
    for (let row = -8; row <= 8; row++) {
      const offset = (row / 8) * length * 0.5
      const y = deck(row / 8)
      const thickness = 0.26 + Math.abs(row) * 0.057
      batch.add(
        'box',
        x,
        y - thickness * 0.5,
        z + offset,
        w,
        thickness,
        1.44,
        row % 3 ? 0x909ab0 : 0xa0a8bc,
      )
      for (const side of [-1, 1]) {
        batch.add(
          'box',
          x + side * (w / 2 - 0.23),
          y + 0.43,
          z + offset,
          0.52,
          0.92,
          1.43,
          row % 2 ? 0x827989 : 0x908898,
        )
        batch.add('box', x + side * (w / 2 - 0.23), y + 0.91, z + offset, 0.72, 0.16, 1.43, OLD_SNOW)
      }
    }
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        batch.add(
          'box',
          x + side * (w / 2 - 0.23),
          0.58,
          z + end * (length / 2 + 0.55),
          0.98,
          1.7,
          1.03,
          0x7b778a,
        )
        batch.add(
          'box',
          x + side * (w / 2 - 0.23),
          1.48,
          z + end * (length / 2 + 0.55),
          1.09,
          0.21,
          1.17,
          SNOW,
        )
      }
    }
    lamp(batch, flares, x + w * 0.5 + 0.4, z + length * 0.5 + 1.2)
    lamp(batch, flares, x - w * 0.5 - 0.4, z - length * 0.5 - 1.2)
  }
}

function stripBetween(
  yard: Yard,
  a: THREE.Vector3,
  b: THREE.Vector3,
  width: number,
  color: Tint,
  finish: 'lit' | 'glow' | 'tree' = 'lit',
) {
  const delta = b.clone().sub(a)
  const mid = a.clone().lerp(b, 0.5)
  // The garland wires lie mostly horizontally, so pitch and heading can align a thin local z axis.
  yard.part(
    'box',
    mid.x,
    mid.y,
    mid.z,
    width,
    width,
    delta.length() + width,
    color,
    Math.atan2(delta.x, delta.z),
    -Math.atan2(delta.y, Math.hypot(delta.x, delta.z)),
    0,
    finish,
  )
}

function star(parent: THREE.Object3D, b: MeshBatches, flares: Flares) {
  const starGroup = new THREE.Group()
  starGroup.position.y = 28.1
  const vertices: number[] = []
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU
    const c = ((i + 1) / 10) * TAU
    const ra = i % 2 ? 0.82 : 1.96
    const rc = i % 2 ? 1.96 : 0.82
    const ax = Math.sin(a) * ra,
      ay = Math.cos(a) * ra
    const cx = Math.sin(c) * rc,
      cy = Math.cos(c) * rc
    vertices.push(0, 0, 0.36, cx, cy, 0, ax, ay, 0, 0, 0, -0.36, ax, ay, 0, cx, cy, 0)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  const material = new THREE.MeshBasicMaterial({ color: 0xffce78, side: THREE.DoubleSide })
  starGroup.add(new THREE.Mesh(geometry, material))
  const spine = new THREE.Mesh(geometry, material)
  spine.rotation.y = Math.PI / 2
  spine.scale.setScalar(0.88)
  starGroup.add(spine)
  parent.add(starGroup)
  b.add('ball', 0, 27.75, 0, 1.45, 1.3, 1.45, 0xffd877, 0, 0, 0, 'tree')
  flares.add(0, 28.1, 0, 13.7, 0xffaa54)
  return { starGroup, material }
}

function christmasTree(parent: THREE.Object3D, batch: MeshBatches, flares: Flares, random: Random) {
  circleDisk(parent, 17.4, 0, 0, 0.047, 0x989fb7)
  circleDisk(parent, 15, 0, 0, 0.061, 0xaeb5cc)
  circleDisk(parent, 8.5, 0, 0, 0.079, 0x808da2, 44)
  const yard = new Yard(batch, 0, 0)
  yard.part('cylinder', 0, 2.1, 0, 2.5, 4.1, 2.5, 0x66515c)
  const rings = 17
  for (let i = 0; i < rings; i++) {
    const y = 4.55 + i * 1.29
    const radius = 8.12 * (1 - i / (rings + 1)) ** 1.04
    const depth = 5.9 - i * 0.226
    const tone = pick([0x235350, 0x23645c, 0x1f5d53, 0x2c6e60, 0x1d4d53], random)
    yard.part('fir', 0, y, 0, radius * 2, depth, radius * 2, tone, i * 2.39996)
    if (i % 3 === 1)
      yard.part('fir', 0, y + 0.33, 0, radius * 1.81, depth * 0.93, radius * 1.81, 0x8db3ae, i * 2.39996)
    for (let branch = 0; branch < 10; branch++) {
      const a = i * 1.4 + (branch / 10) * TAU
      const r = radius * (0.71 + random() * 0.12)
      const length = radius * (0.62 + random() * 0.2)
      const lowest = y - depth * 0.43
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r
      yard.part('cone', x, lowest + 0.24, z, radius * 0.58, length, radius * 0.55, tone, -a, 0, -1.1)
      if ((branch + i) % 3 === 0)
        yard.part(
          'cone',
          x,
          lowest + 0.46,
          z,
          radius * 0.49,
          length * 0.97,
          radius * 0.45,
          OLD_SNOW,
          -a,
          0,
          -1.08,
        )
    }
  }

  const garland = (u: number) => {
    const angle = 6.4 * TAU * u
    const r = 8.77 * (1 - 0.925 * u)
    return new THREE.Vector3(
      Math.cos(angle) * r,
      2.75 + 23.9 * u + Math.sin(angle * 3) * 0.18,
      Math.sin(angle) * r,
    )
  }
  for (let i = 0; i < 196; i++) {
    const u = i / 196
    const a = garland(u)
    const next = garland((i + 1) / 196)
    const color = bulbs[i % bulbs.length]
    stripBetween(yard, a, next, 0.09, 0xaa7348)
    const size = 0.42 - u * 0.13
    yard.part('ball', a.x, a.y, a.z, size, size, size, color, 0, 0, 0, 'tree')
    flares.add(a.x, a.y, a.z, 2.85 - u * 0.65, color)
    if (i % 3 === 0) {
      const ornament = 0.51 - u * 0.2
      yard.part(
        'gem',
        a.x,
        a.y - ornament,
        a.z,
        ornament,
        ornament * 1.27,
        ornament,
        pick([0xeca44a, 0xcd425a, 0xe3b8ab, 0x58aead], random),
        i,
      )
    }
  }
  for (let i = 0; i < 34; i++) {
    const angle = random() * TAU
    const r = 4.15 + random() * 4.3
    const x = Math.cos(angle) * r,
      z = Math.sin(angle) * r
    const h = 0.48 + random() * 0.9,
      w = 0.62 + random() * 1.02
    const parcel = new Yard(batch, x, z, angle + random())
    parcel.box(0, h / 2, 0, w, h, w * 0.86, pick(facades, random))
    parcel.box(0, h * 0.58, 0, w * 0.17, h * 1.18, w * 0.91, IVORY)
    parcel.box(0, h * 0.58, 0, w * 1.03, h * 1.18, w * 0.13, IVORY)
    parcel.part('gem', 0, h * 1.18, 0, w * 0.4, w * 0.19, w * 0.32, 0xffbd63)
  }

  const { starGroup, material } = star(parent, batch, flares)
  const gold = new THREE.Color(0xffce78)
  return (t: number, finale: number) => {
    const shimmer = 1.13 + 0.1 * Math.sin(t * 3)
    batch.treeGlow.color.setScalar(shimmer + finale * 1.8)
    flares.material.uniforms.strength.value = 0.65 + finale * 0.5
    material.color.copy(gold).multiplyScalar(shimmer + finale * 1.1)
    starGroup.rotation.y = 0.19 * Math.sin(t * 0.4) + finale * t * 0.18
  }
}

function market(batch: MeshBatches, flares: Flares, pools: Flares, random: Random) {
  for (let i = 0; i < 12; i++) {
    const angle = ((i + 0.5) / 12) * TAU
    const x = Math.sin(angle) * 17.4,
      z = Math.cos(angle) * 17.4
    batch.add('box', x, 0.038, z, 3.8, 0.09, 2.1, OLD_SNOW, angle)
    if (i % 3 === 1) {
      lamp(batch, flares, x, z, 0, pools)
      continue
    }
    const hut = new Yard(batch, x, z, angle + Math.PI)
    const color = pick([0xa24453, 0x861d42, 0x266957, 0x597484], random)
    hut.box(0, 0.72, 0, 2.83, 1.43, 2.1, color)
    hut.box(0, 2.34, -0.94, 2.8, 1.75, 0.17, color)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) hut.box(sx * 1.3, 1.57, sz * 0.87, 0.18, 3.14, 0.19, TRIM)
    }
    hut.box(0, 1.48, 1.02, 3.02, 0.15, 0.61, 0xb6937b)
    hut.part('gable', 0, 3.46, 0, 3.3, 0.82, 2.69, color, Math.PI / 2)
    for (let bar = -4; bar <= 4; bar++) {
      const stripe = bar % 2 ? color : 0xf1dfc9
      hut.part('box', bar * 0.37, 3.46, 0.72, 0.37, 0.12, 1.53, stripe, 0, -0.35)
      hut.part('box', bar * 0.37, 3.48, -0.71, 0.37, 0.13, 1.51, SNOW, 0, 0.35)
      hut.part(
        'ball',
        bar * 0.36,
        3.1,
        1.42,
        0.13,
        0.13,
        0.13,
        bulbs[(bar + 4) % bulbs.length],
        0,
        0,
        0,
        'glow',
      )
      if (bar % 2 === 0) hut.box(bar * 0.24, 1.68, 0.97, 0.35, 0.28, 0.34, pick(facades, random))
    }
    const p = hut.point(0, 1.1)
    flares.add(p.x, 2.43, p.z, 3.65, 0xffa256)
    pools.add(p.x, 0.089, p.z, 5.1, 0xffa26b)
    hut.glow(0, 2.66, 0.75, 0.23, 0.39, 0.23, 0xffc76c)
  }
}

function makeBlocks(batch: MeshBatches, flares: Flares, random: Random) {
  const centers: Point[] = []
  const houses: House[] = []
  const ranges: { firstWindow: number; endWindow: number }[] = []
  for (const entry of [
    { x: -9.9, z: 96 },
    { x: 9.7, z: 92.4 },
    { x: -9.55, z: 70.9 },
  ]) {
    const built = house(batch, entry.x, entry.z, 0, random, true, true, flares)
    houses.push(built.chimney)
    ranges.push(built)
    centers.push(entry)
  }
  for (let i = -5; i < 5; i++) {
    for (let j = -5; j < 5; j++) {
      for (const dz of [-13, 13]) {
        for (const dx of [-12, 0, 12]) {
          const x = (i + 0.5) * 43 + dx + (random() - 0.5) * 1.45
          const z = (j + 0.5) * 43 + dz + (random() - 0.5) * 2.3
          const radius = Math.hypot(x, z)
          if (
            radius < 22.7 ||
            radius > 217 ||
            Math.abs(z - riverZ(x)) < 13.1 ||
            railDistance(x, z) < 6.1
          )
            continue
          if (centers.some((p) => Math.hypot(p.x - x, p.z - z) < 10.6)) continue
          if (LANDMARKS.some((landmark) => Math.hypot(x - landmark.x, z - landmark.z) < landmark.radius))
            continue
          if (random() < (radius > 165 ? 0.51 : 0.22)) continue
          const yaw = (dz > 0 ? 0 : Math.PI) + (random() - 0.5) * 0.19
          const built = house(
            batch,
            x,
            z,
            yaw,
            random,
            radius < 110,
            false,
            radius < 134 ? flares : undefined,
          )
          centers.push({ x, z })
          if (Math.hypot(built.chimney.x, built.chimney.z) < 184) {
            houses.push(built.chimney)
            ranges.push(built)
          }
        }
      }
    }
  }
  return { houses, ranges, centers }
}

function populatePines(batch: MeshBatches, shadows: Flares, centers: Point[], random: Random) {
  for (let i = 0; i < 490; i++) {
    const a = random() * TAU
    const r = 24 + Math.sqrt(random()) * 269
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    if (Math.abs(z - riverZ(x)) < 12 || railDistance(x, z) < 3.25) continue
    if (
      r < 226 &&
      (Math.abs(x - Math.round(x / 43) * 43) < 6 || Math.abs(z - Math.round(z / 43) * 43) < 5)
    )
      continue
    if (centers.some((p) => Math.hypot(p.x - x, p.z - z) < 8.8)) continue
    if (LANDMARKS.some((landmark) => Math.hypot(x - landmark.x, z - landmark.z) < landmark.radius))
      continue
    pine(batch, x, z, 3.5 + random() * (r > 208 ? 8.7 : 4.5), random, shadows)
  }
}

function festivalGarland(batch: MeshBatches, flares: Flares, pools: Flares, z: number, index: number) {
  const yard = new Yard(batch, 0, z)
  const max = 6.22
  for (const face of [-1, 1]) {
    const x = face * max
    yard.part('cylinder', x, 2.78, 0, 0.15, 5.6, 0.15, IRON)
    yard.part('cylinder', x, 0.29, 0, 0.35, 0.56, 0.35, IRON)
    for (let ring = 0; ring < 10; ring++) {
      yard.part('cylinder', x, 1 + ring * 0.43, 0, 0.168, 0.125, 0.168, ring % 2 ? 0xa64757 : SNOW)
    }
    yard.part('ball', x, 5.63, 0, 0.32, 0.34, 0.32, 0xffbb70, 0, 0, 0, 'glow')
    flares.add(x, 5.63, z, 3.67, 0xffaa68)
    pools.add(x - face * 1.02, 0.064, z, 10.2, 0xffa174)
  }
  const span = (t: number, rope: number) =>
    new THREE.Vector3(max * t, 4.25 + t * t * 1.27 + rope * 0.38, rope * 0.65)
  for (let rope = 0; rope < 2; rope++) {
    for (let i = 0; i <= 22; i++) {
      const p = span(-1 + i / 11, rope)
      if (i < 22)
        stripBetween(yard, p, span(-1 + (i + 1) / 11, rope), rope === 0 ? 0.09 : 0.048, 0x40594f)
      const color = bulbs[(i + index * 2 + rope * 2) % bulbs.length]
      yard.part('ball', p.x, p.y - 0.08, p.z, 0.2, 0.255, 0.2, color, 0, 0, 0, 'glow')
      if (i % 2 === 0) flares.add(p.x, p.y - 0.08, z + p.z, 2.1, color)
    }
  }
  for (const side of [-1, 1]) {
    yard.part('gem', side * 0.37, 4.2, 0, 0.85, 0.63, 0.25, 0xb95768, 0, 0, side * 0.14)
    yard.box(side * 0.15, 3.83, 0, 0.17, 0.62, 0.11, 0xb54556, side * 0.29)
  }
  yard.part('ball', 0, 4.16, 0.06, 0.35, 0.37, 0.19, 0xd86869)
}

function garden(batch: MeshBatches, shadows: Flares, x: number, z: number, yaw: number, random: Random) {
  const yard = new Yard(batch, x, z, yaw)
  const wood = pick([0x64627a, 0x7f625b, 0x587478], random)
  shadows.add(x, 0.039, z, 12, 0x435577)
  for (const side of [-1, 1]) {
    yard.box(side * 2.43, 0.82, 2.27, 0.25, 1.63, 0.26, wood)
    yard.part('spike', side * 2.43, 1.68, 2.27, 0.49, 0.17, 0.49, SNOW, Math.PI / 4)
  }
  for (const height of [0.51, 1.04]) {
    yard.box(0, height, 2.27, 4.82, 0.25, 0.14, wood)
    yard.box(0, height + 0.142, 2.27, 4.81, 0.064, 0.21, SNOW)
  }
  const tall = yard.point(-1.56, -1.2)
  const short = yard.point(1.77, -0.66)
  pine(batch, tall.x, tall.z, 4.12 + random() * 1.8, random, shadows)
  pine(batch, short.x, short.z, 2.7 + random() * 1.15, random, shadows)
  for (let i = 0; i < 5; i++) {
    const angle = random() * TAU
    const radius = 1.4 + random() * 2.4
    yard.part(
      'ball',
      Math.sin(angle) * radius,
      0.045,
      Math.cos(angle) * radius,
      1.0 + random() * 1.25,
      0.29,
      0.95,
      pick([SNOW, OLD_SNOW, 0xc8d5e9], random),
      angle,
    )
  }
}

function streetFestival(
  batch: MeshBatches,
  flares: Flares,
  pools: Flares,
  shadows: Flares,
  centers: Point[],
  random: Random,
) {
  for (const p of centers) shadows.add(p.x + 0.6, 0.051, p.z - 0.39, 17.7, 0x3b4c6f)
  for (const [i, z] of [24.8, 35.4, 47.6, 61.7, 73.75, 94.7, 107.5].entries()) {
    festivalGarland(batch, flares, pools, z, i)
  }
  for (let i = 0; i < 330; i++) {
    const z = 21 + random() * 103
    const x = (random() - 0.5) * 9.4
    if (railDistance(x, z) < 2.1) continue
    const tone = pick([0x8395b2, 0x8fa1bc, 0x9babc4, 0x93a4be, 0x7f90ac], random)
    batch.add(
      'box',
      x,
      0.022,
      z,
      0.45 + random() * 0.73,
      0.013,
      0.19 + random() * 0.3,
      tone,
      (random() - 0.5) * 0.25,
    )
  }
  for (const side of [-1, 1]) {
    const plots: Point[] = []
    for (const p of [
      { x: 15.7, z: 42 },
      { x: 16.2, z: 55 },
      { x: 20, z: 70.3 },
      { x: 23.7, z: 92.5 },
      { x: 17.5, z: 104.9 },
      { x: 29, z: 102 },
      { x: 35, z: 96.1 },
      { x: 15.5, z: 116 },
      { x: 29, z: 119 },
    ]) {
      const x = p.x * side,
        z = p.z
      if (railDistance(x, z) < 4.5 || centers.some((h) => Math.hypot(h.x - x, h.z - z) < 7.5)) continue
      if (plots.some((plot) => Math.hypot(plot.x - x, plot.z - z) < 6.5)) continue
      plots.push({ x, z })
      garden(batch, shadows, x, z, -side * 0.41, random)
    }
  }
  for (const x of [-18.8, 18.25]) {
    const z = x < 0 ? 104.4 : 102.9
    if (centers.some((h) => Math.hypot(h.x - x, h.z - z) < 6.1)) continue
    const yard = new Yard(batch, x, z, x > 0 ? -0.22 : 0.21)
    yard.part('ball', 0, 0.53, 0, 1.4, 1.21, 1.38, SNOW)
    yard.part('ball', 0, 1.41, 0.06, 1.03, 1.02, 1.04, SNOW)
    yard.part('ball', 0, 2.12, 0.06, 0.74, 0.75, 0.72, 0xf4effd)
    yard.part('cylinder', 0, 1.8, 0.06, 0.83, 0.19, 0.8, 0xc25264)
    yard.part('cylinder', 0, 2.49, 0.06, 0.93, 0.12, 0.93, IRON)
    yard.part('cylinder', 0, 2.68, 0.06, 0.58, 0.36, 0.58, IRON)
    yard.part('cone', 0, 2.1, 0.47, 0.12, 0.27, 0.13, 0xf3a271, 0, Math.PI / 2)
    for (const side of [-1, 1]) {
      yard.part('ball', side * 0.135, 2.23, 0.4, 0.105, 0.13, 0.09, IRON)
      yard.box(side * 0.66, 1.48, 0.04, 0.81, 0.09, 0.1, TRIM, side * 0.58)
    }
  }
  for (let street = -2; street <= 2; street++) {
    const row = street * 43 + 6
    for (let i = -3; i <= 3; i++) {
      const x = i * 31 + 14
      const z = row + (i % 2) * 12
      if (
        Math.hypot(x, z) < 23 ||
        railDistance(x, z) < 4.1 ||
        Math.abs(z - riverZ(x)) < 11.4 ||
        centers.some((h) => Math.hypot(h.x - x, h.z - z) < 6.4)
      )
        continue
      lamp(batch, flares, x, z, 0, pools)
    }
  }
}

export function makeVillage(scene: THREE.Scene) {
  const root = new THREE.Group()
  root.name = 'Holly Valley'
  scene.add(root)

  const random = seededRandom(67435)
  const batch = new MeshBatches()
  const flares = new Flares()
  const pools = new Flares(true)
  const shadows = new Flares(true, true)
  pools.material.uniforms.strength.value = 0.73
  shadows.material.uniforms.strength.value = 0.61
  snowfield(root)
  iceRiver(root, batch, random)
  streets(batch)
  bridges(batch, flares)
  const { houses, centers, ranges } = makeBlocks(batch, flares, random)
  populatePines(batch, shadows, centers, random)
  const animateTree = christmasTree(root, batch, flares, random)
  market(batch, flares, pools, random)
  clocktower(batch, flares, LANDMARKS[0].x, LANDMARKS[0].z)
  church(batch, flares, LANDMARKS[1].x, LANDMARKS[1].z)
  for (let i = -12; i <= 12; i++) {
    const z = i * 14.6
    if (Math.abs(z - riverZ(0)) < 14 || Math.abs(z) < 20 || railDistance(0, z) < 4) continue
    for (const side of [-1, 1]) {
      if (Math.abs(z) > 114 && side === (i % 2 ? 1 : -1)) continue
      lamp(batch, flares, side * 5.67, z, 0, pools)
    }
  }
  streetFestival(batch, flares, pools, shadows, centers, random)
  const animateTrain = makeTrain(root, batch, riverZ)
  batch.mount(root)
  shadows.mount(root)
  pools.mount(root)
  flares.mount(root)
  const active = new Set<number>()

  return {
    houses,
    light(i: number) {
      const range = ranges[i]
      if (!range || active.has(i)) return
      active.add(i)
      batch.setWindowRange(range.firstWindow, range.endWindow, true)
    },
    reset() {
      for (const i of active) {
        const range = ranges[i]
        batch.setWindowRange(range.firstWindow, range.endWindow, false)
      }
      active.clear()
    },
    update(t: number, finale: number) {
      animateTree(t, finale)
      animateTrain(t)
    },
  }
}
