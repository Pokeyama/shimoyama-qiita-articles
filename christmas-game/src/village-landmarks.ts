import { Flares, MeshBatches, Yard } from './village-meshes'

const STONE = 0xad817a
const CREAM = 0xc8b4a7
const SNOW = 0xe0e9fc
const DARK = 0x503e4b
const SLATE = 0x385e71
const GOLD = 0xd9ae64

function pointedWindow(
  yard: Yard,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  color: number,
) {
  const peak = width * 0.58
  yard.box(x, y, z, width + 0.31, height + 0.21, 0.22, DARK)
  yard.part('gable', x, y + height / 2 + peak / 2, z, width + 0.31, peak + 0.14, 0.22, DARK)
  yard.glow(x, y, z + 0.129, width, height, 0.09, color)
  yard.part('gable', x, y + height / 2 + peak / 2, z + 0.129, width, peak, 0.09, color, 0, 0, 0, 'glow')
  yard.box(x, y, z + 0.193, 0.11, height, 0.09, DARK)
  yard.box(x, y + height * 0.07, z + 0.193, width, 0.09, 0.095, DARK)
  yard.box(x, y - height / 2 - 0.13, z + 0.06, width + 0.52, 0.17, 0.36, SNOW)
}

function towerRoof(yard: Yard, bottom: number, w: number, h: number) {
  yard.part('spike', 0, bottom + h * 0.5, 0, w * Math.SQRT2, h, w * Math.SQRT2, SLATE, Math.PI / 4)
  yard.part(
    'spike',
    0,
    bottom + h * 0.32,
    0,
    w * 0.97 * Math.SQRT2,
    h * 0.64,
    w * 0.97 * Math.SQRT2,
    0x9cbbd0,
    Math.PI / 4,
  )
  yard.box(0, bottom, 0, w + 0.29, 0.24, w + 0.29, SNOW)
  yard.part('ball', 0, bottom + h, 0, 0.64, 0.61, 0.64, GOLD)
  yard.part('cylinder', 0, bottom + h + 0.78, 0, 0.12, 1.36, 0.12, GOLD)
  yard.box(0, bottom + h + 1.02, 0, 0.93, 0.14, 0.12, GOLD)
}

export function clocktower(batch: MeshBatches, flares: Flares, x: number, z: number) {
  const yard = new Yard(batch, x, z)
  yard.part('disc', 0, 0.049, 0, 14.6, 0.13, 14.6, 0x8d9db8)
  yard.box(0, 0.54, 0, 9.8, 0.98, 9.8, 0x7c6f83)
  yard.box(0, 1.24, 0, 9.14, 0.4, 9.14, CREAM)
  yard.box(0, 8.05, 0, 8.07, 13.6, 8.07, STONE)
  yard.box(0, 16.75, 0, 7.47, 7.5, 7.47, 0xb07b6b)
  yard.box(0, 23.17, 0, 6.05, 6.6, 6.05, 0x9d7978)
  for (const course of [1.49, 4.62, 9.47, 14.52, 20.42, 24.67, 26.48]) {
    const width = course <= 14.52 ? 8.51 : course === 20.42 ? 7.96 : 6.77
    yard.box(0, course, 0, width, 0.27, width, CREAM)
    yard.box(0, course + 0.15, 0, width + 0.14, 0.13, width + 0.14, SNOW)
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 18; i++) {
        const y = 1.85 + i * 0.704
        const w = i % 2 ? 0.77 : 0.98
        yard.box(sx * 3.91, y, sz * 3.91, w, 0.49, w, CREAM)
      }
      yard.box(sx * 3.15, 26.81, sz * 3.15, 0.65, 0.55, 0.65, STONE)
      yard.part('spike', sx * 3.15, 27.62, sz * 3.15, 0.89, 1.54, 0.89, SLATE, Math.PI / 4)
    }
  }
  for (let face = 0; face < 4; face++) {
    const yaw = (face * Math.PI) / 2
    const side = new Yard(batch, x, z, yaw)
    const clockY = 17.03,
      edge = 3.74
    side.part('disc', 0, clockY, edge + 0.031, 5.8, 0.25, 5.8, DARK, 0, Math.PI / 2)
    side.part('disc', 0, clockY, edge + 0.188, 5.43, 0.192, 5.43, GOLD, 0, Math.PI / 2)
    side.part('disc', 0, clockY, edge + 0.303, 5.03, 0.12, 5.03, 0xffd691, 0, Math.PI / 2, 0, 'glow')
    for (let hour = 0; hour < 12; hour++) {
      const a = (hour / 12) * Math.PI * 2
      side.box(
        Math.sin(a) * 2.08,
        clockY + Math.cos(a) * 2.08,
        edge + 0.378,
        hour % 3 === 0 ? 0.17 : 0.09,
        hour % 3 === 0 ? 0.46 : 0.25,
        0.08,
        DARK,
        -a,
      )
    }
    for (const { angle, length } of [
      { angle: -0.94, length: 1.71 },
      { angle: 0.56, length: 1.25 },
    ]) {
      side.box(
        Math.sin(angle) * length * 0.44,
        clockY + Math.cos(angle) * length * 0.44,
        edge + 0.44,
        0.17,
        length,
        0.1,
        DARK,
        -angle,
      )
    }
    side.part('ball', 0, clockY, edge + 0.51, 0.29, 0.29, 0.14, DARK)
    for (const sx of [-1, 1]) {
      pointedWindow(side, sx * 1.38, 22.48, 3.04, 1.22, 2.42, face % 2 ? 0xffbd73 : 0xffcc8a)
      pointedWindow(side, sx * 1.56, 10.9, 4.04, 1.24, 1.86, 0xfac389)
      pointedWindow(side, sx * 1.56, 6.95, 4.04, 1.09, 1.7, 0xe5aa77)
    }
    const point = side.point(0, edge + 0.48)
    flares.add(point.x, clockY, point.z, 11, 0xffb874)
  }
  pointedWindow(yard, 0, 2.22, 4.05, 1.7, 2.16, 0xdca468)
  yard.box(0, 0.45, 4.77, 3, 0.25, 1.32, SNOW)
  towerRoof(yard, 26.68, 6.45, 6.7)
}

function naveRoof(yard: Yard, base: number, w: number, h: number, d: number) {
  yard.part('gable', 0, base + h / 2, 0, w, h, d, CREAM)
  const run = w / 2
  const angle = Math.atan2(h, run)
  const slope = Math.hypot(run, h)
  for (const side of [-1, 1]) {
    yard.box(side * run * 0.5, base + h * 0.5, 0, slope + 0.92, 0.32, d + 0.94, SLATE, -side * angle)
    yard.box(
      side * run * 0.5,
      base + h * 0.5 + 0.22,
      0,
      slope + 0.63,
      0.28,
      d + 0.79,
      SNOW,
      -side * angle,
    )
  }
  yard.box(0, base + h + 0.11, 0, 0.48, 0.32, d + 0.71, SNOW)
}

export function church(batch: MeshBatches, flares: Flares, x: number, z: number) {
  const yaw = -0.27
  const yard = new Yard(batch, x, z, yaw)
  yard.box(0.32, 0.051, 0.17, 14.41, 0.13, 22.1, 0x8d9db8)
  yard.box(0, 0.66, 0, 12.68, 1.29, 18.72, 0x8d8194)
  yard.box(0, 4.66, 0, 12.15, 8.76, 18.19, 0xc0ada5)
  yard.box(0, 8.95, 0, 12.49, 0.32, 18.48, 0xa49397)
  naveRoof(yard, 9.05, 12.19, 4.65, 18.19)
  for (const side of [-1, 1]) {
    const front = yard.point(side * 6.08, 0)
    const wall = new Yard(batch, front.x, front.z, yaw + (side * Math.PI) / 2)
    for (const dx of [-6, -2, 2, 6]) {
      pointedWindow(wall, dx, 4.78, 0.04, 1.73, 3.17, dx > 0 ? 0xffbc86 : 0xfed39c)
      wall.box(dx - 2.006, 3.54, 0.13, 0.55, 7.08, 0.78, 0xa19ca5)
      wall.box(dx - 2.006, 7.15, 0.18, 0.71, 0.23, 0.91, SNOW)
    }
  }
  for (const side of [-1, 1]) {
    pointedWindow(yard, side * 4.32, 5.3, 9.13, 1.61, 3.22, 0xffca8d)
    yard.box(side * 5.71, 4.36, 9.18, 0.65, 8.35, 0.52, CREAM)
  }
  const steeple = yard.point(0, 8.18)
  const tower = new Yard(batch, steeple.x, steeple.z, yaw)
  tower.box(0, 7.84, 0, 6.51, 15.65, 6.51, 0xbaa59e)
  tower.box(0, 0.54, 0.74, 7.03, 1.01, 6.81, 0x938a9b)
  tower.box(0, 11.86, 0, 7.01, 0.33, 7.01, CREAM)
  tower.box(0, 15.45, 0, 7.18, 0.33, 7.18, CREAM)
  tower.box(0, 15.65, 0, 7.36, 0.16, 7.36, SNOW)
  pointedWindow(tower, 0, 2.43, 3.32, 2.23, 3.32, 0xb9896b)
  pointedWindow(tower, 0, 13.33, 3.28, 1.58, 1.96, 0xffbd7f)
  tower.part('disc', 0, 8.08, 3.3, 3.53, 0.29, 3.53, DARK, 0, Math.PI / 2)
  tower.part('disc', 0, 8.08, 3.49, 3.16, 0.16, 3.16, 0xe6a66b, 0, Math.PI / 2, 0, 'glow')
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const color = i % 2 ? 0xffd7a7 : 0xbd786e
    tower.part(
      'gem',
      Math.sin(a) * 0.96,
      8.08 + Math.cos(a) * 0.96,
      3.63,
      0.55,
      0.71,
      0.13,
      color,
      0,
      0,
      -a,
      'glow',
    )
    tower.box(Math.sin(a) * 0.83, 8.08 + Math.cos(a) * 0.83, 3.63, 0.07, 1.35, 0.07, DARK, -a + 0.39)
  }
  tower.part('ball', 0, 8.08, 3.7, 0.5, 0.5, 0.13, 0xffdfa2, 0, 0, 0, 'glow')
  tower.box(0, 0.18, 3.69, 3.42, 0.28, 1.02, SNOW)
  tower.box(0, 0.39, 3.41, 3.32, 0.26, 0.95, CREAM)
  towerRoof(tower, 15.78, 6.66, 8.64)
  const p = tower.point(0, 3.78)
  flares.add(p.x, 8.08, p.z, 8, 0xffac73)
  flares.add(p.x, 2.8, p.z, 5.45, 0xff9e6d)
}
