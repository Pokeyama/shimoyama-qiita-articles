import { Vector3, MathUtils } from 'three'
const { clamp, damp } = MathUtils
export type House = { x: number; y: number; z: number }
export const lengthSeconds = 180
const anchors = [
  { x: 0, z: 0, r: 12, y: 35 },
  { x: -27, z: -27, r: 13, y: 42 },
  { x: 26, z: -22, r: 15, y: 35 },
]
export class Route {
  altitude = 19
  pos = new Vector3(0, 19, 106)
  front = new Vector3(0, 0, -1)
  yaw = 0
  bank = 0
  pitch = 0
  speed = 15
  energy = 1
  boost = 0
  rush = 0
  magic = 0
  turning = false
  time = lengthSeconds
  score = 0
  combo = 0
  max = 0
  attempts = 0
  success = 0
  cooldown = 0
  done = new Set<number>()
  skimmed = new Set<number>()
  readonly houses: House[]
  constructor(houses: House[]) {
    this.houses = houses
  }
  advance(dt: number, x: number, y: number, fast: boolean) {
    const p = this.pos
    this.time = Math.max(0, this.time - dt)
    this.cooldown -= dt
    this.magic = Math.max(0, this.magic - dt)
    this.rush = Math.max(0, this.rush - dt)
    const r = Math.hypot(p.x, p.z)
    if (r > 176 && p.x * this.front.x + p.z * this.front.z > 0) this.turning = true
    if (this.turning) {
      const angle = Math.atan2(-p.x, p.z) - this.yaw
      const delta = Math.atan2(Math.sin(angle), Math.cos(angle))
      x = clamp(delta * 2, -1, 1)
      if (Math.abs(delta) < 0.24) this.turning = false
    }
    this.bank = damp(this.bank, x, 6, dt)
    this.pitch = damp(this.pitch, y, 5, dt)
    this.yaw += this.bank * dt * 1.56
    this.front.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw))
    const turbo = this.rush > 0 || (fast && this.energy > 0.01)
    this.boost = damp(this.boost, turbo ? 1 : 0, 5, dt)
    this.energy = clamp(this.energy + dt * (fast && this.rush <= 0 ? -0.26 : 0.11), 0, 1)
    this.speed = 15 + this.boost * 14
    p.addScaledVector(this.front, this.speed * dt)
    this.altitude = clamp(this.altitude + this.pitch * dt * 12, 13.5, 39)
    p.y = this.altitude
    // Apply the same clearance to the camera, scoring and collision volume.
    for (const a of anchors) {
      const d = Math.hypot(p.x - a.x, p.z - a.z)
      p.y = Math.max(p.y, MathUtils.lerp(a.y, 13, MathUtils.smoothstep(d, a.r * 0.55, a.r + 19)))
    }
    if (Math.hypot(p.x, p.z) > 198) {
      const k = 198 / Math.hypot(p.x, p.z)
      p.x *= k
      p.z *= k
    }
  }
  targets() {
    const p = this.pos
    return this.houses
      .map((h, i) => {
        const dx = h.x - p.x,
          dz = h.z - p.z
        const along = dx * this.front.x + dz * this.front.z,
          side = Math.abs(dx * this.front.z - dz * this.front.x)
        const dist = Math.hypot(dx, dz),
          ideal = 11 + this.boost * 5
        const ready = side < 10 && along > 1 && along < 24 + this.boost * 5
        const error = Math.hypot(side, (along - ideal) * 0.62)
        return {
          h,
          i,
          along,
          side,
          dist,
          ready,
          error,
          priority: (ready ? 0 : 100) + error + side * 0.28,
        }
      })
      .filter((a) => !this.done.has(a.i) && a.dist < 96 && a.along > 1 && a.side < a.along * 1.2 + 10)
      .sort((a, b) => a.priority - b.priority)
  }
  direction() {
    let distance = Infinity,
      dir = 0
    this.houses.forEach((h, i) => {
      if (this.done.has(i)) return
      const dx = h.x - this.pos.x,
        dz = h.z - this.pos.z
      const d = Math.hypot(dx, dz)
      if (d < distance) {
        distance = d
        dir = this.front.x * dz - this.front.z * dx
      }
    })
    return dir < 0 ? '← 左に旋回' : '右に旋回 →'
  }
  drop() {
    if (this.cooldown > 0) return
    this.cooldown = 0.36
    this.attempts++
    const target = this.targets()[0]
    if (!target?.ready) {
      this.combo = 0
      return { ids: [], perfect: false, points: 0 }
    }
    this.success++
    this.combo++
    this.max = Math.max(this.max, this.combo)
    const perfect = target.error < 3.5 && this.altitude < 24
    const ids = [target.i]
    if (this.magic > 0) {
      this.houses.forEach((h, i) => {
        if (i !== target.i && !this.done.has(i) && Math.hypot(h.x - target.h.x, h.z - target.h.z) < 25)
          ids.push(i)
      })
    }
    ids.forEach((i) => this.done.add(i))
    const points =
      (perfect ? 200 : 100) * (1 + Math.min(5, this.combo - 1) * 0.2) + 100 * (ids.length - 1)
    this.score += Math.round(points)
    return { ids, perfect, points: Math.round(points) }
  }
  get accuracy() {
    return this.attempts ? Math.round((this.success / this.attempts) * 100) : 0
  }
}
