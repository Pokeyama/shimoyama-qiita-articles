import * as THREE from 'three'

export type Shape = 'box' | 'cone' | 'fir' | 'cylinder' | 'disc' | 'gem' | 'ball' | 'gable' | 'spike'
export type Finish = 'lit' | 'glow' | 'tree'
export type Tint = number | THREE.Color
type Part = { matrix: THREE.Matrix4; color: THREE.Color }
type Key = `${Shape}:${Finish}`

function makeGable() {
  const geometry = new THREE.BufferGeometry()
  const a = [-0.5, -0.5, 0.5],
    b = [0.5, -0.5, 0.5],
    c = [0, 0.5, 0.5]
  const d = [-0.5, -0.5, -0.5],
    e = [0.5, -0.5, -0.5],
    f = [0, 0.5, -0.5]
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        ...a,
        ...b,
        ...c,
        ...d,
        ...f,
        ...e,
        ...a,
        ...c,
        ...f,
        ...a,
        ...f,
        ...d,
        ...b,
        ...e,
        ...f,
        ...b,
        ...f,
        ...c,
        ...a,
        ...d,
        ...e,
        ...a,
        ...e,
        ...b,
      ],
      3,
    ),
  )
  geometry.computeVertexNormals()
  return geometry
}

const shapes: Record<Shape, THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  fir: new THREE.ConeGeometry(0.5, 1, 9),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  gem: new THREE.OctahedronGeometry(0.5),
  ball: new THREE.IcosahedronGeometry(0.5, 0),
  gable: makeGable(),
  spike: new THREE.CylinderGeometry(0.035, 0.5, 1, 4),
}

const dummy = new THREE.Object3D()
const HONEY_LIGHT = new THREE.Color(0xffae45)
const toColor = (color: Tint) => (typeof color === 'number' ? new THREE.Color(color) : color.clone())

export class MeshBatches {
  private readonly groups = new Map<Key, Part[]>()
  private readonly meshes = new Map<Key, THREE.InstancedMesh>()
  private readonly lit = new THREE.MeshLambertMaterial({ color: 0xffffff })
  private readonly glow = new THREE.MeshBasicMaterial({ color: 0xffffff })
  readonly treeGlow = new THREE.MeshBasicMaterial({ color: 0xffffff })

  add(
    shape: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Tint,
    yaw = 0,
    rx = 0,
    rz = 0,
    finish: Finish = 'lit',
  ) {
    const key: Key = `${shape}:${finish}`
    let items = this.groups.get(key)
    if (!items) {
      items = []
      this.groups.set(key, items)
    }
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, yaw, rz, 'YXZ')
    dummy.updateMatrix()
    items.push({ matrix: dummy.matrix.clone(), color: toColor(color) })
    return items.length - 1
  }

  mount(parent: THREE.Object3D) {
    for (const [key, parts] of this.groups) {
      const [shape, finish] = key.split(':') as [Shape, Finish]
      const material = finish === 'lit' ? this.lit : finish === 'glow' ? this.glow : this.treeGlow
      const mesh = new THREE.InstancedMesh(shapes[shape], material, parts.length)
      mesh.name = `${parent.name} ${key}`
      for (let i = 0; i < parts.length; i++) {
        mesh.setMatrixAt(i, parts[i].matrix)
        mesh.setColorAt(i, parts[i].color)
      }
      mesh.computeBoundingSphere()
      parent.add(mesh)
      this.meshes.set(key, mesh)
    }
  }

  setWindowRange(first: number, end: number, delivered: boolean) {
    const parts = this.groups.get('box:glow')
    const mesh = this.meshes.get('box:glow')
    if (!parts || !mesh?.instanceColor) return
    for (let i = first; i < end; i++) {
      const color = parts[i].color.clone()
      if (delivered) color.lerp(HONEY_LIGHT, 0.5).multiplyScalar(2.25)
      mesh.setColorAt(i, color)
    }
    mesh.instanceColor.needsUpdate = true
  }

  get windowCount() {
    return this.groups.get('box:glow')?.length ?? 0
  }
}

export class Yard {
  private readonly sin: number
  private readonly cos: number

  constructor(
    private readonly batch: MeshBatches,
    readonly x: number,
    readonly z: number,
    readonly yaw = 0,
    private readonly altitude = 0,
  ) {
    this.sin = Math.sin(yaw)
    this.cos = Math.cos(yaw)
  }

  point(x: number, z: number) {
    return { x: this.x + x * this.cos + z * this.sin, z: this.z - x * this.sin + z * this.cos }
  }

  part(
    shape: Shape,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Tint,
    yaw = 0,
    rx = 0,
    rz = 0,
    finish: Finish = 'lit',
  ) {
    const p = this.point(x, z)
    return this.batch.add(
      shape,
      p.x,
      y + this.altitude,
      p.z,
      w,
      h,
      d,
      color,
      this.yaw + yaw,
      rx,
      rz,
      finish,
    )
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: Tint, rz = 0) {
    return this.part('box', x, y, z, w, h, d, color, 0, 0, rz)
  }

  glow(x: number, y: number, z: number, w: number, h: number, d: number, color: Tint, rz = 0) {
    return this.part('box', x, y, z, w, h, d, color, 0, 0, rz, 'glow')
  }
}

export class Flares {
  private readonly points: { x: number; y: number; z: number; size: number; color: THREE.Color }[] = []
  readonly material: THREE.ShaderMaterial

  constructor(ground = false, softShadow = false) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { strength: { value: 0.37 }, density: { value: 0.0058 } },
      defines: ground ? { GROUND: 1 } : {},
      depthWrite: false,
      transparent: true,
      blending: softShadow ? THREE.NormalBlending : THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 coord;
        varying vec3 hue;
        varying float distanceToCamera;
        void main() {
          coord = uv;
          hue = instanceColor;
          vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          distanceToCamera = -center.z;
          #ifdef GROUND
            center = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          #else
            center.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          #endif
          gl_Position = projectionMatrix * center;
        }
      `,
      fragmentShader: `
        uniform float strength;
        uniform float density;
        varying vec2 coord;
        varying vec3 hue;
        varying float distanceToCamera;
        void main() {
          float radius = length(coord - 0.5) * 2.0;
          float glow = pow(max(0.0, 1.0 - radius), 2.4);
          float haze = distanceToCamera * density;
          gl_FragColor = vec4(hue, strength * glow * exp(-haze * haze));
          #include <colorspace_fragment>
        }
      `,
    })
    this.ground = ground
    this.softShadow = softShadow
  }

  private readonly ground: boolean
  private readonly softShadow: boolean

  add(x: number, y: number, z: number, size: number, color: Tint) {
    this.points.push({ x, y, z, size, color: toColor(color) })
  }

  mount(parent: THREE.Object3D) {
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      this.material,
      this.points.length,
    )
    for (let i = 0; i < this.points.length; i++) {
      const { x, y, z, size, color } = this.points[i]
      dummy.position.set(x, y, z)
      dummy.rotation.set(this.ground ? -Math.PI / 2 : 0, 0, 0)
      dummy.scale.set(size, size, size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color)
    }
    mesh.computeBoundingSphere()
    mesh.renderOrder = this.softShadow ? 0 : this.ground ? 1 : 2
    parent.add(mesh)
  }
}
