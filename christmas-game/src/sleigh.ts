import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Point = [number, number, number]
type Finish = 'paint' | 'metal' | 'light'

const red = 0xa3112d
const scarlet = 0xd11939
const garnet = 0x560d21
const gold = 0xeeb559
const paleGold = 0xffd88b
const ivory = 0xffecdb
const leather = 0x381b23
const up = new THREE.Vector3(0, 1, 0)
const vector = (p: Point) => new THREE.Vector3(...p)
const surface = {
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 }),
  metal: new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.29,
    metalness: 0.32,
    emissive: 0x331805,
  }),
  light: new THREE.MeshBasicMaterial({ vertexColors: true }),
}
const sphere = new THREE.SphereGeometry(1, 12, 8)
const smallSphere = new THREE.SphereGeometry(1, 8, 6)
const box = new THREE.BoxGeometry()
const rounded = new RoundedBoxGeometry(1, 1, 1, 1, 0.085)

class Parts {
  private readonly pieces: Record<Finish, THREE.BufferGeometry[]> = {
    paint: [],
    metal: [],
    light: [],
  }

  add(geometry: THREE.BufferGeometry, color: number, finish: Finish = 'paint') {
    const plain = geometry.index ? geometry.toNonIndexed() : geometry
    if (plain !== geometry) geometry.dispose()
    for (const name of Object.keys(plain.attributes)) {
      if (name !== 'position' && name !== 'normal') plain.deleteAttribute(name)
    }
    const tint = new THREE.Color(color)
    const rgb = new Float32Array(plain.attributes.position.count * 3)
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i)
    plain.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
    this.pieces[finish].push(plain)
  }

  oval(
    p: Point,
    s: Point,
    color: number,
    rotation: Point = [0, 0, 0],
    finish: Finish = 'paint',
    fine = true,
  ) {
    this.shape(fine ? sphere : smallSphere, p, s, color, rotation, finish)
  }

  block(
    p: Point,
    s: Point,
    color: number,
    bevel = false,
    rotation: Point = [0, 0, 0],
    finish: Finish = 'paint',
  ) {
    this.shape(bevel ? rounded : box, p, s, color, rotation, finish)
  }

  shape(geo: THREE.BufferGeometry, p: Point, s: Point, color: number, rotation: Point, finish: Finish) {
    this.add(
      geo
        .clone()
        .scale(...s)
        .rotateX(rotation[0])
        .rotateY(rotation[1])
        .rotateZ(rotation[2])
        .translate(...p),
      color,
      finish,
    )
  }

  tube(
    points: Point[],
    radius: number,
    color: number,
    finish: Finish = 'paint',
    segments = 16,
    sides = 6,
    closed = false,
  ) {
    const curve = new THREE.CatmullRomCurve3(points.map(vector), closed, 'centripetal')
    this.add(new THREE.TubeGeometry(curve, segments, radius, sides, closed), color, finish)
  }

  beam(a: Point, b: Point, rA: number, rB: number, color: number, finish: Finish = 'paint') {
    const from = vector(a)
    const delta = vector(b).sub(from)
    const axis = new THREE.Quaternion().setFromUnitVectors(up, delta.clone().normalize())
    const position = from.addScaledVector(delta, 0.5)
    this.add(
      new THREE.CylinderGeometry(rB, rA, delta.length(), 8)
        .applyQuaternion(axis)
        .translate(position.x, position.y, position.z),
      color,
      finish,
    )
  }

  attach(parent: THREE.Object3D) {
    for (const key of Object.keys(this.pieces) as Finish[]) {
      const batch = this.pieces[key]
      if (!batch.length) continue
      const mesh = new THREE.Mesh(mergeGeometries(batch), surface[key])
      parent.add(mesh)
      for (const item of batch) item.dispose()
    }
  }
}

function star(parts: Parts, center: Point, size: number, color: number, angle: number, points = 8) {
  const shape = new THREE.Shape()
  for (let i = 0; i <= points * 2; i++) {
    const a = (i * Math.PI) / points
    const r = i % 2 ? size * 0.29 : size * (i % 4 ? 0.68 : 1)
    const x = Math.sin(a) * r
    const y = Math.cos(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  parts.add(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: false,
    })
      .rotateY(angle)
      .translate(...center),
    color,
    'metal',
  )
}

function lantern(parts: Parts, x: number, y: number, z: number) {
  parts.tube(
    [
      [x * 0.89, y + 0.18, z],
      [x, y + 0.21, z],
      [x, y + 0.1, z],
    ],
    0.022,
    gold,
    'metal',
    9,
  )
  parts.add(new THREE.CylinderGeometry(0.081, 0.064, 0.145, 6).translate(x, y, z), 0xffae4e, 'light')
  parts.oval([x, y + 0.012, z], [0.078, 0.064, 0.076], 0xffdf9e, [0, 0, 0], 'light', false)
  for (const offset of [-0.088, 0.087]) {
    parts.add(
      new THREE.CylinderGeometry(0.092, 0.095, 0.029, 6).translate(x, y + offset, z),
      gold,
      'metal',
    )
  }
  parts.add(new THREE.ConeGeometry(0.093, 0.075, 6).translate(x, y + 0.128, z), garnet)
  parts.oval([x, y - 0.119, z], [0.029, 0.028, 0.029], gold, [0, 0, 0], 'metal', false)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    parts.beam(
      [x + 0.065 * Math.sin(a), y - 0.079, z + 0.065 * Math.cos(a)],
      [x + 0.082 * Math.sin(a), y + 0.088, z + 0.082 * Math.cos(a)],
      0.008,
      0.009,
      gold,
      'metal',
    )
  }
}

function shell(parts: Parts) {
  // Profile in the sleigh's longitudinal plane. The high rear is the backrest for the cargo.
  const wall = new THREE.Shape()
  wall.moveTo(-1.51, 0.31)
  wall.bezierCurveTo(-1.66, 0.08, -1.35, -0.4, -0.95, -0.45)
  wall.bezierCurveTo(-0.22, -0.57, 0.88, -0.53, 1.27, -0.31)
  wall.bezierCurveTo(1.52, -0.15, 1.54, 0.22, 1.38, 0.57)
  wall.bezierCurveTo(1.19, 0.56, 1.04, 0.43, 0.81, 0.27)
  wall.bezierCurveTo(0.43, 0.03, -0.29, -0.02, -0.68, 0.06)
  wall.bezierCurveTo(-1.02, 0.12, -1.15, 0.47, -1.51, 0.31)
  const top: [number, number][] = [
    [-1.5, 0.31],
    [-1.31, 0.34],
    [-1.08, 0.24],
    [-0.72, 0.08],
    [-0.29, 0.02],
    [0.21, 0.06],
    [0.57, 0.15],
    [0.83, 0.29],
    [1.12, 0.47],
    [1.38, 0.57],
  ]
  const bottom: [number, number][] = [
    [-1.51, 0.31],
    [-1.45, -0.06],
    [-1.19, -0.33],
    [-0.79, -0.46],
    [-0.2, -0.5],
    [0.47, -0.48],
    [1.13, -0.36],
    [1.39, -0.17],
    [1.47, 0.12],
    [1.38, 0.57],
  ]
  const wallX = (s: number, y: number, z: number) =>
    s * (0.795 + y * 0.105 - 0.15 * Math.pow(Math.abs(z) / 1.55, 3))
  const sidePoints = (side: number, points: [number, number][], offset: number): Point[] =>
    points.map(([z, y]) => [wallX(side, y, z) + side * offset, y, z])
  parts.block([0, -0.38, 0], [1.43, 0.18, 2.48], garnet, true)
  parts.block([0, -0.255, -0.02], [1.36, 0.095, 2.46], 0x703228, true)
  for (const side of [-1, 1]) {
    const skin = new THREE.ExtrudeGeometry(wall, {
      depth: 0.041,
      bevelThickness: 0.025,
      bevelSize: 0.028,
      bevelSegments: 2,
      curveSegments: 12,
    }).rotateY(-Math.PI / 2)
    const vertices = skin.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i)
      const z = vertices.getZ(i)
      vertices.setX(i, vertices.getX(i) + wallX(side, y, z))
    }
    skin.computeVertexNormals()
    parts.add(skin, red)
    const trimOffset = side < 0 ? 0.067 : 0.026
    parts.tube(sidePoints(side, top, trimOffset), 0.028, gold, 'metal', 34)
    parts.tube(sidePoints(side, bottom, trimOffset), 0.022, gold, 'metal', 38)
    parts.tube(
      sidePoints(
        side,
        [
          [-1.44, 0.19],
          [-1.23, 0.15],
          [-0.74, -0.048],
          [-0.24, -0.1],
          [0.32, -0.055],
          [0.73, 0.08],
          [1.05, 0.29],
          [1.37, 0.39],
        ],
        trimOffset,
      ),
      0.012,
      paleGold,
      'metal',
      30,
    )
    for (const [z, y, size] of [
      [-0.38, -0.26, 0.15],
      [0.82, -0.15, 0.115],
      [-1.12, -0.14, 0.071],
    ]) {
      const x = wallX(side, y, z) + side * trimOffset
      star(parts, [x, y, z], size, paleGold, (side * Math.PI) / 2)
      parts.oval([x + side * 0.012, y, z], [0.015, 0.041, 0.041], 0x873444, [0, 0, 0], 'metal', false)
    }
    for (const [center, direction, height] of [
      [0.19, 1, -0.245],
      [0.09, -1, -0.34],
      [0.91, 1, 0.023],
    ]) {
      const flourish: [number, number][] = []
      for (let i = 0; i <= 20; i++) {
        const u = i / 20
        const a = u * Math.PI * 1.75
        const r = (1 - u) * 0.25 + 0.019
        flourish.push([
          center + direction * (0.13 * (1 - u) + Math.cos(a) * r),
          height + Math.sin(a) * r * 0.43,
        ])
      }
      parts.tube(sidePoints(side, flourish, trimOffset + 0.006), 0.01, gold, 'metal', 20, 4)
    }
    for (const [y, z] of [
      [-0.36, -0.96],
      [-0.36, 0.16],
      [-0.25, 1.01],
    ]) {
      const x = side * 0.59
      parts.tube(
        [
          [x, -0.779, z + 0.15],
          [x, -0.63, z + 0.081],
          [x - side * 0.064, y, z],
        ],
        0.045,
        garnet,
        'paint',
        10,
      )
      parts.tube(
        [
          [x + side * 0.024, -0.78, z + 0.15],
          [x + side * 0.024, -0.61, z + 0.062],
          [x - side * 0.037, y, z],
        ],
        0.016,
        gold,
        'metal',
        10,
      )
    }
    const x = side * 0.61
    const runner: Point[] = [
      [x, -0.61, 1.52],
      [x, -0.72, 1.34],
      [x, -0.8, 0.99],
      [x, -0.82, 0.2],
      [x, -0.8, -0.57],
      [x, -0.76, -1.2],
      [x, -0.61, -1.57],
      [x, -0.37, -1.74],
      [x, -0.17, -1.62],
      [x, -0.15, -1.43],
      [x, -0.28, -1.34],
      [x, -0.4, -1.43],
      [x, -0.34, -1.53],
    ]
    parts.tube(runner, 0.042, gold, 'metal', 46, 8)
    parts.tube(
      runner.map(([px, y, z]) => [px + side * 0.029, y + 0.004, z]),
      0.014,
      paleGold,
      'metal',
      46,
      5,
    )
    parts.oval(runner[0], [0.05, 0.049, 0.055], gold, [0, 0, 0], 'metal', false)
    parts.oval(runner[runner.length - 1], [0.054, 0.053, 0.055], paleGold, [0, 0, 0], 'metal', false)
    lantern(parts, side * 0.74, 0.35, 1.28)
  }
  const rear: Point[] = [
    [-0.67, 0.35, 1.39],
    [-0.5, 0.39, 1.47],
    [-0.25, 0.44, 1.51],
    [0, 0.53, 1.52],
    [0.25, 0.44, 1.51],
    [0.5, 0.39, 1.47],
    [0.67, 0.35, 1.39],
  ]
  parts.oval([0, 0.04, 1.286], [0.71, 0.43, 0.22], red)
  parts.oval([0, 0.095, 1.483], [0.315, 0.265, 0.067], garnet)
  parts.tube(rear, 0.028, gold, 'metal', 30)
  parts.tube(
    [
      [-0.62, -0.08, 1.38],
      [-0.38, -0.22, 1.46],
      [0, -0.27, 1.49],
      [0.38, -0.22, 1.46],
      [0.62, -0.08, 1.38],
    ],
    0.018,
    gold,
    'metal',
    22,
  )
  star(parts, [0, 0.1, 1.558], 0.235, paleGold, 0)
  for (const x of [-0.36, -0.48, 0.36, 0.48]) {
    const y = 0.21 + (Math.abs(x) - 0.36) * 0.5
    star(parts, [x, y, 1.471 - (Math.abs(x) - 0.36) * 0.32], 0.047, paleGold, 0, 4)
  }
  parts.oval([0, -0.012, -1.28], [0.66, 0.29, 0.27], red)
  parts.tube(
    [
      [-0.65, 0.295, -1.44],
      [-0.43, 0.37, -1.48],
      [0, 0.34, -1.57],
      [0.43, 0.37, -1.48],
      [0.65, 0.295, -1.44],
    ],
    0.021,
    gold,
    'metal',
    23,
  )
  parts.block([0, -0.08, -0.29], [0.94, 0.24, 0.57], 0x3f2233, true)
  parts.block([0, 0.065, -0.29], [0.97, 0.102, 0.6], garnet, true)
}

function parcel(parts: Parts, p: Point, [w, h, d]: Point, yaw: number, paper: number, ribbon: number) {
  const local = (x: number, y: number, z: number): Point => [
    p[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
    p[1] + y,
    p[2] - x * Math.sin(yaw) + z * Math.cos(yaw),
  ]
  const rotation: Point = [0, yaw, 0]
  parts.block(p, [w, h, d], paper, true, rotation)
  parts.block(local(0, h * 0.385, 0), [w * 1.035, h * 0.23, d * 1.035], paper, true, rotation)
  const rw = Math.min(w, d) * 0.18
  parts.block(local(0, 0, 0), [rw, h * 0.98, d * 1.043], ribbon, false, rotation)
  parts.block(local(0, 0, 0), [w * 1.043, h * 0.98, rw], ribbon, false, rotation)
  parts.block(local(0, h * 0.504, 0), [rw, 0.011, d * 1.039], ribbon, false, rotation)
  parts.block(local(0, h * 0.504, 0), [w * 1.04, 0.012, rw], ribbon, false, rotation)
  const knot = h * 0.515
  for (const s of [-1, 1]) {
    parts.tube(
      [
        local(0, knot, 0),
        local(s * w * 0.23, knot + 0.073, 0),
        local(s * w * 0.35, knot + 0.084, 0.015),
        local(s * w * 0.33, knot + 0.027, 0.042),
        local(s * w * 0.14, knot + 0.01, 0.028),
        local(0, knot, 0),
      ],
      Math.min(0.021, rw * 0.32),
      ribbon,
      'paint',
      13,
    )
    parts.tube(
      [
        local(0, knot, 0),
        local(s * w * 0.16, knot + 0.006, 0.1),
        local(s * w * 0.26, knot - 0.003, d * 0.47),
      ],
      0.011,
      ribbon,
      'paint',
      8,
      5,
    )
  }
  parts.oval(local(0, knot + 0.016, 0), [rw * 0.7, 0.029, 0.034], ribbon, rotation, 'paint', false)
}

function cargo(parts: Parts) {
  parts.oval([-0.37, 0.25, 0.82], [0.39, 0.53, 0.43], 0xa24e4a, [0.08, 0, 0.15])
  parts.oval([-0.42, 0.36, 0.7], [0.31, 0.48, 0.33], 0xb45b55, [-0.12, 0, 0.16])
  parts.oval([-0.44, 0.75, 0.737], [0.147, 0.157, 0.14], 0xa34c44, [0.12, 0, 0.34])
  parts.oval([-0.48, 0.82, 0.73], [0.166, 0.074, 0.17], 0xc16959, [0.24, 0, 0.25])
  parts.tube(
    [
      [-0.56, 0.73, 0.66],
      [-0.44, 0.75, 0.588],
      [-0.31, 0.76, 0.66],
      [-0.3, 0.744, 0.79],
      [-0.43, 0.719, 0.873],
      [-0.54, 0.713, 0.8],
    ],
    0.017,
    paleGold,
    'metal',
    20,
    5,
    true,
  )
  parts.tube(
    [
      [-0.44, 0.724, 0.865],
      [-0.41, 0.58, 0.94],
      [-0.56, 0.49, 1.01],
    ],
    0.016,
    paleGold,
    'paint',
    12,
  )
  parts.tube(
    [
      [-0.44, 0.724, 0.862],
      [-0.47, 0.6, 0.94],
      [-0.34, 0.52, 1.025],
    ],
    0.017,
    gold,
    'paint',
    12,
  )
  parts.oval([-0.48, 0.33, 1.205], [0.11, 0.107, 0.023], 0xc87259, [0, -0.4, -0.18], 'paint', false)
  star(parts, [-0.48, 0.33, 1.227], 0.089, paleGold, -0.4)
  parcel(parts, [0.38, 0.12, 0.62], [0.62, 0.57, 0.62], 0.14, 0x1c7468, gold)
  parcel(parts, [0.36, 0.49, 0.6], [0.47, 0.3, 0.46], -0.2, 0x214f88, 0xffd38e)
  parcel(parts, [0.44, 0.52, 1.0], [0.39, 0.39, 0.34], 0.24, 0xba244f, paleGold)
  parcel(parts, [0.005, 0.53, 1.12], [0.45, 0.41, 0.39], -0.2, 0x247d73, 0xffaa84)
  parcel(parts, [0.14, 0.77, 0.81], [0.33, 0.25, 0.35], -0.29, 0xd68747, 0xffedcc)
  parcel(parts, [0.04, 0.23, 0.31], [0.41, 0.38, 0.33], -0.36, 0x753764, 0xd2b5f6)
  parcel(parts, [-0.52, 0.16, 0.26], [0.37, 0.4, 0.35], 0.27, 0x315b87, 0xe9c060)
  star(parts, [0.1, 0.52, 1.328], 0.064, paleGold, -0.2, 4)
  star(parts, [0.56, 0.49, 1.168], 0.061, paleGold, 0.24, 4)
}

function makeSanta(parent: THREE.Group) {
  const body = new Parts()
  const torsoZ = -0.49
  body.oval([0, 0.38, torsoZ], [0.462, 0.48, 0.318], scarlet, [0.11, 0, 0])
  body.oval([0, 0.23, torsoZ + 0.02], [0.457, 0.21, 0.321], red)
  body.oval([0, 0.17, -0.492], [0.416, 0.103, 0.307], ivory)
  body.oval([0, 0.267, -0.494], [0.454, 0.063, 0.329], leather)
  body.block([0, 0.26, -0.817], [0.15, 0.105, 0.035], gold, true, [0, 0, 0], 'metal')
  body.block([0, 0.26, -0.841], [0.092, 0.066, 0.022], leather, true)
  body.beam([-0.051, 0.26, -0.857], [0.02, 0.26, -0.857], 0.009, 0.009, paleGold, 'metal')
  body.oval([0, 0.718, -0.52], [0.348, 0.129, 0.282], ivory, [0.1, 0, 0])
  body.oval([0, 0.757, -0.53], [0.284, 0.086, 0.255], 0x8c233b)
  for (const s of [-1, 1]) {
    body.oval([s * 0.237, 0.141, -0.77], [0.196, 0.16, 0.28], scarlet, [-0.24, 0, s * 0.1])
    body.oval([s * 0.241, -0.066, -1.0], [0.158, 0.177, 0.117], leather, [0.19, 0, 0])
    body.oval([s * 0.242, -0.174, -1.092], [0.152, 0.096, 0.215], 0x2c1a27)
    body.oval([s * 0.237, 0.007, -0.995], [0.161, 0.063, 0.136], ivory)
    body.tube(
      [
        [s * 0.32, 0.59, -0.5],
        [s * 0.474, 0.464, -0.59],
        [s * 0.468, 0.422, -0.81],
        [s * 0.356, 0.473, -0.995],
      ],
      0.121,
      scarlet,
      'paint',
      16,
      10,
    )
    body.oval([s * 0.346, 0.472, -1.008], [0.12, 0.114, 0.071], ivory, [0.19, s * -0.43, 0])
    body.oval([s * 0.326, 0.488, -1.095], [0.109, 0.08, 0.11], 0x5e2639, [0, s * -0.25, 0])
    body.oval([s * 0.266, 0.528, -1.087], [0.049, 0.048, 0.065], 0x713144, [0.22, 0, 0], 'paint', false)
  }
  body.attach(parent)

  const head = new THREE.Group()
  head.position.set(0, 0.87, -0.54)
  parent.add(head)
  const face = new Parts()
  face.oval([0, 0.09, 0.015], [0.244, 0.251, 0.226], 0xf2b18c)
  face.oval([0, 0.05, 0.115], [0.247, 0.213, 0.145], ivory)
  face.oval([0, -0.098, -0.151], [0.207, 0.241, 0.147], ivory, [-0.21, 0, 0])
  face.oval([0, -0.217, -0.145], [0.103, 0.142, 0.08], 0xffe2c9, [-0.23, 0, 0])
  for (const s of [-1, 1]) {
    face.oval([s * 0.202, -0.087, -0.047], [0.082, 0.149, 0.097], ivory, [-0.26, 0, s * -0.17])
    face.oval([s * 0.229, 0.053, -0.014], [0.057, 0.074, 0.055], 0xf2ad8c)
    face.oval([s * 0.126, 0.045, -0.156], [0.106, 0.088, 0.069], 0xea967b)
    face.oval([s * 0.095, 0.105, -0.191], [0.045, 0.037, 0.028], 0xffeee2)
    face.oval([s * 0.089, 0.105, -0.213], [0.023, 0.028, 0.013], 0x301f2b, [0, 0, 0], 'paint', false)
    face.oval(
      [s * 0.089 - 0.006, 0.115, -0.225],
      [0.007, 0.008, 0.004],
      ivory,
      [0, 0, 0],
      'light',
      false,
    )
    face.tube(
      [
        [s * 0.054, 0.166, -0.184],
        [s * 0.091, 0.176, -0.193],
        [s * 0.138, 0.161, -0.172],
      ],
      0.015,
      ivory,
      'paint',
      8,
    )
    face.tube(
      [
        [s * 0.016, -0.052, -0.271],
        [s * 0.062, -0.065, -0.271],
        [s * 0.127, -0.086, -0.223],
        [s * 0.191, -0.06, -0.157],
      ],
      0.027,
      ivory,
      'paint',
      12,
      8,
    )
    face.tube(
      [
        [s * 0.15, -0.112, -0.244],
        [s * 0.139, -0.174, -0.247],
        [s * 0.066, -0.233, -0.231],
      ],
      0.012,
      0xffdbbf,
      'paint',
      10,
      5,
    )
  }
  face.oval([0, 0.029, -0.215], [0.066, 0.048, 0.069], 0xf4a184)
  face.oval([0, -0.1, -0.27], [0.047, 0.019, 0.013], 0x703645, [0, 0, 0], 'paint', false)
  face.oval([0, -0.106, -0.279], [0.023, 0.006, 0.007], 0xe28f87, [0, 0, 0], 'paint', false)
  face.oval([0, 0.253, 0.01], [0.274, 0.081, 0.234], ivory, [0.1, 0, -0.12])
  for (let i = 0; i < 14; i++) {
    const a = (i * 2 * Math.PI) / 14
    face.oval(
      [Math.cos(a) * 0.233, 0.25 - Math.cos(a) * 0.027, 0.009 + Math.sin(a) * 0.198],
      [0.052, 0.049, 0.051],
      i % 3 ? ivory : 0xffe3cd,
      [0, 0, 0],
      'paint',
      false,
    )
  }
  face.attach(head)

  const cap = new Parts()
  const hat = new THREE.Group()
  hat.position.y = 0.273
  head.add(hat)
  const tip: Point[] = [
    [0, 0, 0.014],
    [0.033, 0.13, 0.054],
    [0.13, 0.224, 0.12],
    [0.262, 0.252, 0.176],
    [0.374, 0.196, 0.217],
    [0.402, 0.096, 0.23],
  ]
  const hatCurve = new THREE.CatmullRomCurve3(tip.map(vector))
  cap.add(taper(hatCurve, [0.221, 0.197, 0.131, 0.07, 0.039, 0.018], 22, 14, 0.86), scarlet)
  cap.oval(tip[tip.length - 1], [0.075, 0.077, 0.072], ivory)
  for (const [x, y, z] of [
    [0.44, 0.11, 0.243],
    [0.388, 0.044, 0.27],
    [0.398, 0.083, 0.18],
  ]) {
    cap.oval([x, y, z], [0.043, 0.045, 0.043], ivory, [0, 0, 0], 'paint', false)
  }
  cap.attach(hat)
  return { head, hat }
}

// Rings use parallel-transport frames so a curved taper keeps consistent normals.
function taper(
  curve: THREE.Curve<THREE.Vector3>,
  radii: number[],
  steps: number,
  sides: number,
  flatten = 1,
) {
  const positions: number[] = []
  const indices: number[] = []
  const frames = curve.computeFrenetFrames(steps, false)
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps)
    const f = (i / steps) * (radii.length - 1)
    const radius = THREE.MathUtils.lerp(radii[Math.floor(f)], radii[Math.ceil(f)], f % 1)
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2
      const a = Math.cos(angle) * radius
      const b = Math.sin(angle) * radius * flatten
      const n = frames.normals[i]
      const v = frames.binormals[i]
      positions.push(p.x + n.x * a + v.x * b, p.y + n.y * a + v.y * b, p.z + n.z * a + v.z * b)
      if (i < steps) {
        const here = i * sides + j
        const next = i * sides + ((j + 1) % sides)
        indices.push(here, next, here + sides, next, next + sides, here + sides)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const fur = 0xa76040
const russet = 0x8f4a37
const chest = 0xe4b487
const hoof = 0x3b2430
const strap = 0x862b3d
const antler = 0xd4aa79

function addAntler(parts: Parts, points: Point[], radii: number[], color = antler, steps = 13) {
  const curve = new THREE.CatmullRomCurve3(points.map(vector))
  parts.add(taper(curve, radii, steps, 7), color)
}

function makeLeg(parent: THREE.Group, s: number, rear: boolean) {
  const upper = new THREE.Group()
  const lower = new THREE.Group()
  const length = rear ? 0.424 : 0.405
  upper.position.set(s * (rear ? 0.229 : 0.218), -0.105, rear ? 0.514 : -0.475)
  lower.position.set(0, -length, rear ? 0.083 : 0.022)
  parent.add(upper)
  upper.add(lower)
  const thigh = new Parts()
  thigh.oval(
    [0, -0.072, 0.019],
    [rear ? 0.155 : 0.104, rear ? 0.252 : 0.185, rear ? 0.18 : 0.103],
    rear ? russet : fur,
    [rear ? -0.2 : -0.07, 0, 0],
  )
  thigh.beam([0, -0.106, 0.012], [0, -length, rear ? 0.083 : 0.022], rear ? 0.087 : 0.07, 0.049, fur)
  thigh.attach(upper)
  const shin = new Parts()
  const toeZ = rear ? -0.036 : -0.054
  shin.oval([0, 0.003, 0], [0.054, 0.062, 0.061], 0xb67855, [0, 0, 0], 'paint', false)
  shin.beam([0, -0.011, 0], [0, -0.288, toeZ + 0.016], 0.047, 0.033, 0xb77553)
  shin.oval([0, -0.252, toeZ + 0.012], [0.041, 0.053, 0.042], chest, [0.15, 0, 0], 'paint', false)
  shin.block([0, -0.31, toeZ], [0.101, 0.094, 0.131], hoof, true, [0.17, 0, 0])
  shin.block([0, -0.323, toeZ - 0.066], [0.01, 0.055, 0.01], 0x201c29, false, [0.17, 0, 0])
  shin.attach(lower)
  return { upper, lower, s, rear }
}

function makeDeer(parent: THREE.Group, x: number, z: number, lead: boolean, glow: THREE.DataTexture) {
  const body = new THREE.Group()
  body.position.set(x, 0.05, z)
  parent.add(body)
  const torso = new Parts()
  const coat = lead ? fur : 0xb77649
  torso.oval([0, 0.104, 0.067], [0.344, 0.348, 0.763], coat)
  torso.oval([0, 0.22, 0.298], [0.323, 0.289, 0.5], lead ? russet : 0x9e593b)
  torso.oval([0, -0.045, 0.03], [0.272, 0.231, 0.606], 0xc3835b)
  torso.oval([0, 0.1, 0.707], [0.209, 0.2, 0.142], chest)
  torso.oval([0, 0.139, -0.46], [0.32, 0.348, 0.335], coat)
  torso.oval([0, 0.382, -0.6], [0.218, 0.438, 0.219], coat, [-0.52, 0, 0])
  torso.oval([0, 0.326, -0.752], [0.166, 0.296, 0.134], chest, [-0.46, 0, 0])
  torso.oval([0, 0.173, -0.735], [0.188, 0.226, 0.101], 0xd29b73, [-0.2, 0, 0])
  for (const s of [-1, 1]) {
    torso.oval([s * 0.239, 0.157, 0.517], [0.125, 0.192, 0.207], coat, [0.1, 0, 0])
    for (const [y, z] of [
      [0.229, 0.3],
      [0.176, 0.44],
      [0.214, 0.57],
      [0.293, 0.44],
    ]) {
      torso.oval(
        [s * (z > 0.5 ? 0.327 : 0.337), y, z],
        [0.013, 0.02, 0.034],
        chest,
        [0.13, s * 0.19, 0],
        'paint',
        false,
      )
    }
  }
  const girth: Point[] = [
    [0, 0.462, -0.23],
    [0.222, 0.4, -0.23],
    [0.332, 0.215, -0.23],
    [0.301, -0.052, -0.23],
    [0.185, -0.195, -0.23],
    [0, -0.232, -0.23],
    [-0.185, -0.195, -0.23],
    [-0.301, -0.052, -0.23],
    [-0.332, 0.215, -0.23],
    [-0.222, 0.4, -0.23],
  ]
  torso.tube(girth, 0.021, strap, 'paint', 25, 6, true)
  for (const direction of [-1, 1]) {
    torso.tube(
      girth.map(([a, b, c]) => [a * 1.013, 0.113 + (b - 0.113) * 1.011, c + direction * 0.023]),
      0.0075,
      paleGold,
      'metal',
      25,
      5,
      true,
    )
  }
  torso.tube(
    [
      [-0.292, 0.17, -0.34],
      [-0.287, 0.29, -0.592],
      [-0.186, 0.248, -0.771],
      [0, 0.185, -0.835],
      [0.186, 0.248, -0.771],
      [0.287, 0.29, -0.592],
      [0.292, 0.17, -0.34],
    ],
    0.032,
    strap,
    'paint',
    24,
    7,
  )
  for (const s of [-1, 1]) {
    torso.oval([s * 0.323, 0.17, -0.306], [0.036, 0.072, 0.082], strap, [0, 0, 0], 'paint', false)
    torso.oval([s * 0.353, 0.17, -0.304], [0.019, 0.04, 0.044], paleGold, [0, 0, 0], 'metal', false)
  }
  for (const [a, b, c] of [
    [-0.22, 0.21, -0.749],
    [0, 0.143, -0.832],
    [0.22, 0.21, -0.749],
  ]) {
    torso.oval([a, b, c], [0.052, 0.053, 0.052], gold, [0, 0, 0], 'metal', false)
    torso.oval([a, b - 0.028, c - 0.046], [0.026, 0.008, 0.013], 0x683e25, [0.38, 0, 0], 'paint', false)
  }
  torso.attach(body)

  const tail = new THREE.Group()
  tail.position.set(0, 0.196, 0.761)
  body.add(tail)
  const tuft = new Parts()
  tuft.oval([0, 0.06, 0.135], [0.102, 0.085, 0.203], russet, [0.36, 0, 0])
  tuft.oval([0, 0.023, 0.143], [0.074, 0.06, 0.164], ivory, [0.34, 0, 0])
  tuft.attach(tail)

  const head = new THREE.Group()
  head.position.set(0, 0.581, -0.707)
  body.add(head)
  const face = new Parts()
  face.oval([0, 0.102, -0.106], [0.206, 0.235, 0.292], coat, [0.25, 0, 0])
  face.oval([0, 0.049, -0.29], [0.165, 0.135, 0.225], 0xc79062, [0.15, 0, 0])
  face.oval([0, -0.015, -0.346], [0.157, 0.107, 0.15], chest, [0.12, 0, 0])
  face.oval([0, 0.05, -0.451], [0.109, 0.081, 0.073], lead ? 0xb6333c : 0x51333a)
  if (lead) {
    face.oval([0, 0.055, -0.49], [0.083, 0.06, 0.044], 0xff5234, [0, 0, 0], 'light')
  }
  for (const s of [-1, 1]) {
    face.oval([s * 0.129, 0.077, -0.218], [0.088, 0.115, 0.137], chest, [0.12, 0, s * 0.08])
    face.oval([s * 0.171, 0.147, -0.202], [0.062, 0.073, 0.083], 0x573731, [0.13, 0, 0], 'paint', false)
    face.oval(
      [s * 0.201, 0.154, -0.225],
      [0.038, 0.047, 0.052],
      0x281e29,
      [0.05, s * 0.44, 0],
      'paint',
      false,
    )
    face.oval([s * 0.222, 0.172, -0.244], [0.012, 0.015, 0.012], ivory, [0, 0, 0], 'light', false)
    face.tube(
      [
        [s * 0.16, 0.225, -0.155],
        [s * 0.193, 0.231, -0.2],
        [s * 0.184, 0.209, -0.26],
      ],
      0.013,
      chest,
      'paint',
      8,
      5,
    )
    face.oval([s * 0.213, 0.232, 0.052], [0.202, 0.066, 0.085], coat, [0.09, s * 0.12, s * 0.54])
    face.oval([s * 0.256, 0.242, -0.007], [0.136, 0.041, 0.051], 0xcf927e, [0.08, s * 0.14, s * 0.54])
    face.oval(
      [s * 0.29, 0.27, 0.002],
      [0.082, 0.029, 0.032],
      0xedc1a0,
      [0.09, s * 0.15, s * 0.54],
      'paint',
      false,
    )
    face.tube(
      [
        [s * 0.114, -0.03, -0.425],
        [s * 0.15, -0.039, -0.368],
        [s * 0.163, -0.018, -0.317],
      ],
      0.008,
      0x653b38,
      'paint',
      8,
      5,
    )
    const arm = s * (lead ? 1.06 : 0.96)
    addAntler(
      face,
      [
        [s * 0.128, 0.267, 0.014],
        [s * 0.152, 0.39, 0.059],
        [arm * 0.21, 0.49, 0.12],
        [arm * 0.284, 0.62, 0.14],
        [arm * 0.35, 0.763, 0.116],
        [arm * 0.359, 0.85, 0.065],
      ],
      [0.058, 0.052, 0.043, 0.034, 0.019, 0.004],
      antler,
      20,
    )
    addAntler(
      face,
      [
        [arm * 0.204, 0.488, 0.115],
        [arm * 0.2, 0.555, 0.017],
        [arm * 0.155, 0.642, -0.073],
        [arm * 0.163, 0.721, -0.118],
      ],
      [0.035, 0.026, 0.016, 0.003],
      0xe1bd91,
    )
    addAntler(
      face,
      [
        [arm * 0.275, 0.619, 0.143],
        [arm * 0.35, 0.66, 0.229],
        [arm * 0.407, 0.743, 0.255],
        [arm * 0.417, 0.802, 0.228],
      ],
      [0.032, 0.025, 0.015, 0.002],
      antler,
    )
    addAntler(
      face,
      [
        [arm * 0.344, 0.735, 0.12],
        [arm * 0.318, 0.785, 0.036],
        [arm * 0.288, 0.821, -0.032],
      ],
      [0.028, 0.014, 0.002],
      0xe1bd91,
      9,
    )
    face.tube(
      [
        [s * 0.159, 0.248, -0.014],
        [s * 0.19, 0.06, -0.06],
        [s * 0.174, -0.034, -0.243],
        [s * 0.128, -0.043, -0.395],
      ],
      0.014,
      strap,
      'paint',
      14,
    )
    face.oval([s * 0.132, -0.03, -0.413], [0.02, 0.035, 0.037], paleGold, [0, 0, 0], 'metal', false)
  }
  face.tube(
    [
      [-0.133, -0.037, -0.412],
      [-0.15, 0.044, -0.404],
      [-0.103, 0.121, -0.39],
      [0, 0.149, -0.391],
      [0.103, 0.121, -0.39],
      [0.15, 0.044, -0.404],
      [0.133, -0.037, -0.412],
    ],
    0.017,
    strap,
    'paint',
    20,
  )
  face.attach(head)
  if (lead) placeGlow(head, glow, [0, 0.055, -0.526], 0xff5b48, 0.12, 0.39)
  const legs = [-1, 1].flatMap((s) => [makeLeg(body, s, false), makeLeg(body, s, true)])
  return { body, head, tail, legs, x, z, lead }
}

function makeGlowTexture() {
  const size = 32
  const rgba = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4
      const r = Math.hypot(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1)
      rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = 255
      rgba[offset + 3] = Math.round(255 * Math.max(0, 1 - r * r) ** 4)
    }
  }
  const texture = new THREE.DataTexture(rgba, size, size)
  texture.needsUpdate = true
  return texture
}

function placeGlow(
  parent: THREE.Group,
  map: THREE.Texture,
  p: Point,
  color: number,
  opacity: number,
  size: number,
) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color,
      opacity,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  sprite.position.set(...p)
  sprite.scale.setScalar(size)
  parent.add(sprite)
  return sprite
}

function makeScarf(parent: THREE.Group) {
  const steps = 24
  const positions = new Float32Array((steps + 1) * 2 * 3 * 2)
  const colors = new Float32Array(positions.length)
  const indices: number[] = []
  for (let tail = 0; tail < 2; tail++) {
    for (let i = 0; i <= steps; i++) {
      const n = (tail * (steps + 1) + i) * 2
      const color = new THREE.Color(
        i === 2 || i === 9 || i === 15 || i === 22 || i >= 23 ? gold : 0x8d294c,
      )
      color.toArray(colors, n * 3)
      color.toArray(colors, n * 3 + 3)
      if (i < steps) indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const scarf = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.9,
    }),
  )
  scarf.frustumCulled = false
  parent.add(scarf)
  return (t: number, bank: number, boost: number) => {
    for (let tail = 0; tail < 2; tail++) {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const n = (tail * (steps + 1) + i) * 2
        const wave = t * (6 + boost) - u * 9 + tail * 1.4
        const width = 0.058 - tail * 0.012
        const x = 0.195 + u * (0.83 - tail * 0.24) + u * Math.cos(wave) * 0.056
        const y = 0.756 + u * (0.13 - tail * 0.16 + boost * 0.1) + u * Math.sin(wave) * 0.13
        const z = -0.322 + u * (0.6 + tail * 0.06 + boost * 0.24) + bank * u * 0.12
        const twist = Math.sin(wave + Math.cos(u)) * u
        position.setXYZ(n, x + width * 0.24, y + width * twist, z - width)
        position.setXYZ(n + 1, x - width * 0.24, y - width * twist, z + width)
      }
    }
    geometry.computeVertexNormals()
    position.needsUpdate = true
  }
}

function makeReins(parent: THREE.Group) {
  const ropes = 4
  const steps = 20
  const sides = 5
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(new Float32Array(ropes * (steps + 1) * sides * 3), 3)
  position.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  const indices: number[] = []
  const colors = new Float32Array(position.array.length)
  for (let r = 0; r < ropes; r++) {
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j < sides; j++) {
        const index = (r * (steps + 1) + i) * sides + j
        const tint = new THREE.Color(r < 2 ? 0x9a693d : 0xc49c59)
        tint.toArray(colors, index * 3)
        if (i === steps) continue
        const next = (r * (steps + 1) + i) * sides + ((j + 1) % sides)
        indices.push(index, index + sides, next, next, index + sides, next + sides)
      }
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const mesh = new THREE.Mesh(geometry, surface.paint)
  mesh.frustumCulled = false
  parent.add(mesh)
  return (t: number, boost: number, deer: ReturnType<typeof makeDeer>[]) => {
    for (let r = 0; r < ropes; r++) {
      const d = deer[r % 2]
      const s = r % 2 ? 1 : -1
      const attachment =
        r < 2
          ? new THREE.Vector3(s * 0.35, 0.168, -0.304)
          : new THREE.Vector3(s * 0.119, -0.04, -0.408).applyMatrix4(d.head.matrix)
      const end = attachment.applyMatrix4(d.body.matrix)
      const start: Point = r < 2 ? [s * 0.53, 0.12, -1.42] : [s * 0.333, 0.507, -1.137]
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        const drop = Math.sin(u * Math.PI)
        const x = THREE.MathUtils.lerp(start[0], end.x, u) + s * drop * (r < 2 ? 0.095 : -0.12)
        const y =
          THREE.MathUtils.lerp(start[1], end.y, u) -
          (0.18 - 0.09 * boost) * drop +
          Math.sin(t * 6 + u * 7 + r) * 0.017 * drop
        const z = THREE.MathUtils.lerp(start[2], end.z, u)
        const radius = r < 2 ? 0.023 : 0.015
        for (let j = 0; j < sides; j++) {
          const theta = (j / sides) * Math.PI * 2
          position.setXYZ(
            (r * (steps + 1) + i) * sides + j,
            x + Math.cos(theta) * radius,
            y + Math.sin(theta) * radius,
            z,
          )
        }
      }
    }
    geometry.computeVertexNormals()
    position.needsUpdate = true
  }
}

export function makeSleigh() {
  const root = new THREE.Group()
  root.name = 'Santa and the reindeer'
  const sleigh = new THREE.Group()
  sleigh.name = 'Gilded sleigh'
  root.add(sleigh)
  const coach = new Parts()
  shell(coach)
  cargo(coach)
  coach.attach(sleigh)
  const santa = makeSanta(sleigh)
  const scarf = makeScarf(sleigh)
  const glow = makeGlowTexture()
  for (const side of [-1, 1]) {
    placeGlow(sleigh, glow, [side * 0.74, 0.35, 1.376], 0xffa94e, 0.22, 0.78)
    placeGlow(sleigh, glow, [side * 0.828, 0.35, 1.28], 0xffa94e, 0.19, 0.64)
  }
  const deer = [makeDeer(root, -0.65, -3.88, false, glow), makeDeer(root, 0.65, -4.12, true, glow)]
  const reins = makeReins(root)

  function update(t: number, bank: number, boost: number) {
    // A time-based gait keeps phases continuous as the boost throttle changes.
    const phase = t * 8
    santa.head.rotation.y = bank * -0.16 + Math.sin(t * 1.4) * 0.047
    santa.head.rotation.x = Math.sin(phase * 0.5) * 0.035 + boost * 0.09
    santa.hat.rotation.z = Math.sin(t * 6 - 0.7) * 0.075 + bank * 0.045
    santa.hat.rotation.x = Math.cos(t * 5 - 0.4) * 0.055 + boost * 0.16
    scarf(t, bank, boost)
    for (let i = 0; i < deer.length; i++) {
      const d = deer[i]
      const cycle = phase + i * 1.88
      const bound = Math.sin(cycle)
      const reach = 1 + boost * 0.23
      d.body.position.set(
        d.x,
        0.09 + 0.092 * bound + boost * 0.056,
        d.z + Math.cos(cycle) * 0.07 - boost * 0.1,
      )
      d.body.rotation.set(0.085 * Math.cos(cycle) - boost * 0.055, -bank * 0.12, bank * 0.1)
      d.head.rotation.set(-0.074 * Math.sin(cycle + 0.51) - boost * 0.043, -bank * 0.08, -bank * 0.055)
      d.tail.rotation.x = 0.17 * Math.sin(cycle + 0.93)
      d.tail.rotation.y = 0.3 * Math.sin(cycle * 0.53 + i)
      for (const leg of d.legs) {
        const step = cycle + (leg.s > 0 ? 0.76 : 0) + (leg.rear ? 2.32 : 0)
        const stride = Math.cos(step)
        const tucked = Math.max(0, Math.sin(step - 0.35))
        leg.upper.rotation.x = (leg.rear ? -0.13 : 0.07) + stride * 0.67 * reach
        leg.upper.rotation.z = leg.s * (0.053 + 0.036 * Math.sin(step))
        leg.lower.rotation.x = leg.rear ? 0.19 + tucked * 0.92 : -0.12 - tucked * 1.21
      }
      d.body.updateMatrix()
      d.head.updateMatrix()
    }
    reins(t, boost, deer)
  }

  update(0, 0, 0)
  return { root, update }
}
