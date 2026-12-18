import * as THREE from 'three'
import { Flares, MeshBatches, Yard } from './village-meshes'

const TAU = Math.PI * 2
const GOLD = 0xd9a15b
const IRON = 0x323a4a
const RED = 0xa94151
const GREEN = 0x376d69
const SNOW = 0xdbe9f7

function trackAt(angle: number) {
  return {
    x: 172 * Math.sin(angle),
    z: -31 + 112 * Math.cos(angle),
    yaw: Math.atan2(172 * Math.cos(angle), -112 * Math.sin(angle)),
  }
}

function railSpeed(angle: number) {
  return Math.hypot(172 * Math.cos(angle), 112 * Math.sin(angle))
}

function trailingAngle(angle: number, meters: number) {
  const estimate = meters / railSpeed(angle)
  return angle - meters / railSpeed(angle - estimate * 0.5)
}

export function railDistance(x: number, z: number) {
  return Math.abs(Math.hypot(x / 172, (z + 31) / 112) - 1) * 112
}

function rails(batch: MeshBatches, riverZ: (x: number) => number) {
  const count = 380
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU
    const middle = trackAt(angle + Math.PI / count)
    const a = trackAt(angle)
    const b = trackAt(angle + TAU / count)
    const length = Math.hypot(a.x - b.x, a.z - b.z)
    const track = new Yard(batch, middle.x, middle.z, middle.yaw)
    track.box(0, 0.075, 0, 3.36, 0.16, length + 0.18, 0x8a8b9f)
    track.box(0, 0.163, 0, 2.98, 0.11, 0.34, 0x665762)
    track.box(0, 0.163, length * 0.49, 2.98, 0.11, 0.34, 0x665762)
    for (const side of [-1, 1]) {
      track.box(side * 1.02, 0.224, 0, 0.11, 0.12, length + 0.18, 0x576578)
      if (Math.abs(middle.z - riverZ(middle.x)) < 8.8) {
        track.box(side * 1.98, 0.23, 0, 0.24, 0.72, length + 0.13, 0x746b7c)
        track.box(side * 1.98, 0.63, 0, 0.37, 0.16, length + 0.13, SNOW)
      }
    }
  }
}

function wheelset(
  yard: Yard,
  centers: readonly number[],
  diameter: number,
  width: number,
  color: number,
) {
  for (const z of centers) {
    for (const side of [-1, 1]) {
      yard.part(
        'cylinder',
        (side * width) / 2,
        diameter / 2 + 0.24,
        z,
        diameter,
        0.25,
        diameter,
        IRON,
        0,
        0,
        Math.PI / 2,
      )
      yard.part(
        'cylinder',
        side * (width / 2 + 0.145),
        diameter / 2 + 0.24,
        z,
        diameter * 0.81,
        0.09,
        diameter * 0.81,
        color,
        0,
        0,
        Math.PI / 2,
      )
      yard.part(
        'cylinder',
        side * (width / 2 + 0.2),
        diameter / 2 + 0.24,
        z,
        diameter * 0.24,
        0.1,
        diameter * 0.24,
        GOLD,
        0,
        0,
        Math.PI / 2,
      )
    }
  }
}

function engine(parent: THREE.Object3D) {
  const group = new THREE.Group()
  group.name = 'Holly Valley locomotive'
  parent.add(group)
  const pieces = new MeshBatches()
  const train = new Yard(pieces, 0, 0)
  wheelset(train, [-2.25, 0.12, 2.31], 1.56, 2.66, RED)
  train.box(0, 1.19, 0, 2.91, 0.33, 7, RED)
  train.box(0, 1.47, 0, 2.92, 0.16, 7.04, GOLD)
  train.box(0, 1.16, 3.68, 3.23, 0.35, 0.33, RED)
  train.part('cylinder', 0, 2.52, 1.28, 1.98, 4.92, 1.98, IRON, 0, Math.PI / 2)
  train.part('cylinder', 0, 2.52, 3.76, 1.93, 0.21, 1.93, GOLD, 0, Math.PI / 2)
  train.part('cylinder', 0, 2.52, 3.89, 1.66, 0.19, 1.66, 0x594658, 0, Math.PI / 2)
  for (const z of [-0.43, 1.66, 3.1])
    train.part('cylinder', 0, 2.52, z, 2.04, 0.11, 2.04, GOLD, 0, Math.PI / 2)
  for (const side of [-1, 1]) train.box(side * 1.58, 1.1, 0, 0.09, 0.12, 4.89, GOLD, -0.026)
  train.box(0, 2.77, -2.28, 2.65, 2.57, 2.76, RED)
  train.box(0, 4.08, -2.28, 3.01, 0.23, 3.06, IRON)
  train.box(0, 4.24, -2.35, 2.91, 0.13, 2.93, SNOW)
  for (const face of [-1, 1]) {
    train.part('box', face * 1.33, 3.25, -2.21, 1.37, 0.95, 0.14, GOLD, (face * Math.PI) / 2)
    train.part(
      'box',
      face * 1.42,
      3.25,
      -2.21,
      1.21,
      0.8,
      0.05,
      0xffcb84,
      (face * Math.PI) / 2,
      0,
      0,
      'glow',
    )
    train.box(face * 1.48, 3.25, -2.21, 0.075, 0.8, 0.056, RED)
  }
  train.part('cylinder', 0, 3.79, 2.88, 0.68, 1.29, 0.68, IRON)
  train.part('cylinder', 0, 4.46, 2.88, 0.96, 0.23, 0.96, RED)
  train.part('cylinder', 0, 4.61, 2.88, 1.08, 0.12, 1.08, GOLD)
  train.part('ball', 0, 3.59, 0.32, 0.63, 0.68, 0.63, GOLD)
  train.part('cylinder', 0, 3.42, 3.73, 0.74, 0.46, 0.74, GOLD, 0, Math.PI / 2)
  train.part('cylinder', 0, 3.42, 3.99, 0.54, 0.11, 0.54, 0xffd496, 0, Math.PI / 2, 0, 'glow')
  for (let i = -2; i <= 2; i++) train.box(i * 0.49, 0.79, 3.59, 0.16, 0.45, 0.16, RED)
  pieces.mount(group)
  const headlight = new Flares()
  headlight.add(0, 3.43, 4.1, 5.3, 0xffbf75)
  headlight.mount(group)
  headlight.material.uniforms.strength.value = 0.73
  return group
}

function carriage(parent: THREE.Object3D, index: number) {
  const group = new THREE.Group()
  group.name = `Holly Valley carriage ${index + 1}`
  parent.add(group)
  const pieces = new MeshBatches()
  const yard = new Yard(pieces, 0, 0)
  const color = index === 1 ? RED : GREEN
  wheelset(yard, [-2.39, 2.39], 1.21, 2.47, color)
  yard.box(0, 1.03, 0, 2.8, 0.25, 6.51, IRON)
  yard.box(0, 1.4, 0, 2.72, 0.26, 6.55, GOLD)
  yard.box(0, 2.25, 0, 2.66, 2.04, 6.37, color)
  yard.box(0, 3.32, 0, 2.99, 0.25, 6.69, IRON)
  yard.box(0, 3.53, 0, 2.64, 0.22, 6.73, SNOW)
  for (const face of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      yard.part('box', face * 1.34, 2.53, i * 1.11, 0.92, 1.05, 0.13, GOLD, Math.PI / 2)
      yard.part(
        'box',
        face * 1.413,
        2.53,
        i * 1.11,
        0.76,
        0.9,
        0.04,
        i % 2 ? 0xf7ab72 : 0xffd997,
        Math.PI / 2,
        0,
        0,
        'glow',
      )
      yard.box(face * 1.448, 2.53, i * 1.11, 0.05, 0.87, 0.06, color)
    }
    yard.box(0, 1.08, face * 3.49, 0.33, 0.19, 0.55, IRON)
    yard.box(0, 2.16, face * 3.215, 0.84, 1.73, 0.13, IRON)
    yard.glow(0, 2.55, face * 3.29, 0.53, 0.61, 0.045, 0xeebd95)
  }
  pieces.mount(group)
  return group
}

function smoke(parent: THREE.Object3D) {
  const count = 11
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.5, 1),
    new THREE.MeshBasicMaterial({
      color: 0xb9c5d9,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    count,
  )
  mesh.name = 'Drifting locomotive steam'
  mesh.frustumCulled = false
  parent.add(mesh)
  const dummy = new THREE.Object3D()
  return (t: number, distance: number) => {
    for (let i = 0; i < count; i++) {
      const age = (t * 0.67 + i / count) % 1
      const prev = trackAt(distance - age * 0.125)
      const size = 0.45 + age * 2.05
      dummy.position.set(
        prev.x + Math.sin(prev.yaw) * 2.82 + age * 1.6,
        4.6 + age * 7.8,
        prev.z + Math.cos(prev.yaw) * 2.82 + Math.sin(age * 8) * 0.96,
      )
      dummy.scale.set(size * 1.17, size * 0.77, size)
      dummy.rotation.set(age * 2.9, i, age * 1.71)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function makeTrain(parent: THREE.Object3D, batch: MeshBatches, riverZ: (x: number) => number) {
  rails(batch, riverZ)
  const cars = [engine(parent), carriage(parent, 0), carriage(parent, 1), carriage(parent, 2)]
  const drift = smoke(parent)
  const run = (t: number) => {
    const distance = -0.25 + t * 0.074
    for (let i = 0; i < cars.length; i++) {
      const pose = trackAt(trailingAngle(distance, i * 7.55))
      cars[i].position.set(pose.x, 0, pose.z)
      cars[i].rotation.y = pose.yaw
    }
    drift(t, distance)
  }
  run(0)
  return run
}
