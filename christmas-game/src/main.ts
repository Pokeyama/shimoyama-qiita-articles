import './style.css'
import { makeRadar } from './radar'
import * as T from 'three'
import { makeVillage } from './village'
import { makeSleigh } from './sleigh'
import { Music } from './music'
import { effects } from './effects'
import { night } from './night'
import { Route, lengthSeconds } from './route'
const $ = (id: string) => document.getElementById(id)!
const V = T.Vector3
const boot = $('loading')
const radar = makeRadar($('radar') as HTMLCanvasElement)
const sound = new Music()
const read = (key: string) => {
  try {
    return localStorage.getItem('flight.' + key)
  } catch {
    return null
  }
}
const save = (key: string, v: string) => {
  try {
    localStorage.setItem('flight.' + key, v)
  } catch {}
}
const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
let muted = read('muted') === 'yes',
  best = Number(read('best')) || 0
function syncAudio() {
  sound.mute(muted)
  $('music')
    .querySelector('use')!
    .setAttribute('href', muted ? '#silent' : '#speaker')
  $('music').setAttribute('aria-pressed', String(!muted))
}
syncAudio()
$('music').onclick = () => {
  muted = !muted
  save('muted', muted ? 'yes' : 'no')
  sound.start()
  syncAudio()
}
const scene = new T.Scene()
scene.fog = new T.FogExp2(0x303f7e, 0.0062)
const camera = new T.PerspectiveCamera(53, 1, 0.16, 1000)
const surface = $('world') as HTMLCanvasElement
surface.addEventListener('webglcontextlost', () => {
  boot.style.display = 'grid'
  boot.textContent = '描画が中断されました。ページを再読み込みしてください。'
})
surface.addEventListener('webglcontextrestored', () => location.reload())
function renderer() {
  try {
    return new T.WebGLRenderer({
      canvas: surface,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
  } catch (e) {
    boot.textContent =
      'WebGL 2を使用できません。ブラウザのハードウェアアクセラレーションを確認してください。'
    throw e
  }
}
const display = renderer()
const hemi = new T.HemisphereLight(0xc3caff, 0x9973a3, 0.92)
const moon = new T.DirectionalLight(0x98baff, 1.14)
moon.position.set(45, 76, 35)
scene.add(hemi, moon)
const sky = night(scene),
  town = makeVillage(scene),
  hero = makeSleigh(),
  fx = effects(scene)
scene.add(hero.root)
const lantern = new T.PointLight(0xffc477, 34, 10)
hero.root.add(lantern)
lantern.position.set(1.6, 2.5, -1.5)
const rim = new T.PointLight(0xffc58f, 32, 9)
hero.root.add(rim)
rim.position.set(-2, 1.6, -2.45)
let density = Math.min(devicePixelRatio, mobile ? 1.45 : 1.6)
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  display.setPixelRatio(density)
  display.setSize(innerWidth, innerHeight, false)
}
addEventListener('resize', resize)
resize()
let state = 'title',
  run = new Route(town.houses),
  clock = 0,
  last = 0,
  finish = 0,
  firework = 0,
  feedback = 0,
  feedbackMax = 0
let endPos = new V(),
  endLook = new V()
const keys = new Set<string>()
let stickId = -1,
  stickX = 0,
  stickY = 0,
  boostTouch = false,
  fireTouch = false
function clearInputs() {
  keys.clear()
  stickId = -1
  stickX = stickY = 0
  boostTouch = fireTouch = false
  $('stick').children[0].setAttribute('style', '')
}
function setState(next: string) {
  state = document.body.dataset.state = next
  clearInputs()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
function start() {
  last = performance.now()
  run = new Route(town.houses)
  town.reset()
  fx.clear()
  feedback = 0
  finish = 0
  setState('play')
  sound.start()
  sound.pause(false)
  sound.mode('play')
  $('feedback').textContent = ''
  $('share').textContent = '結果をシェア'
}
function pause() {
  if (state === 'play') {
    setState('pause')
    sound.pause(true)
  } else if (state === 'pause') {
    setState('play')
    sound.pause(false)
    last = performance.now()
  }
}
function title() {
  setState('title')
  sound.pause(false)
  sound.speed(0)
  sound.mode('title')
  town.reset()
  fx.clear()
  finish = 0
}
$('commands').innerHTML = (
  mobile
    ? [
        ['旋回・上昇下降', '左のスティック'],
        ['投下', '右のギフト'],
        ['ブースト', '» 長押し'],
      ]
    : [
        ['左右に旋回', '← → ／ A D'],
        ['上昇・下降', '↑ ↓ ／ W S'],
        ['投下', 'スペース'],
        ['ブースト', 'Shift'],
        ['一時停止', 'Esc ／ P'],
      ]
)
  .map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>')
  .join('')
$('help').onclick = () => {
  sound.start()
  setState('help')
}
$('close').onclick = () => setState('title')
for (const id of ['start', 'retry', 'again']) $(id).onclick = start
for (const btn of document.querySelectorAll<HTMLButtonElement>('.home')) btn.onclick = title
$('pause').onclick = $('resume').onclick = pause
$('share').onclick = async () => {
  const url = location.href.split(/[?#]/)[0]
  const text =
    'Santa’s Last Flight で' +
    run.done.size +
    '軒に配達！ ' +
    run.score +
    '点 / ' +
    $('rank').textContent
  try {
    if (navigator.share) await navigator.share({ title: document.title, text, url })
    else {
      await navigator.clipboard.writeText(text + ' ' + url)
      $('share').textContent = '結果をコピーしたよ'
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') prompt('結果をコピー', text + ' ' + url)
  }
}
function report() {
  setState('result')
  const record = run.score > best
  best = Math.max(run.score, best)
  save('best', String(best))
  $('rank').textContent =
    run.score >= 8000
      ? 'S 級・伝説のサンタ'
      : run.score >= 4500
        ? 'A 級・星空の達人'
        : run.score >= 1800
          ? 'B 級・街の人気者'
          : run.score
            ? 'C 級・見習いサンタ'
            : '初めての空の旅'
  $('total').textContent = run.score.toLocaleString()
  $('best').textContent = (record ? 'NEW BEST  ' : 'BEST  ') + best.toLocaleString()
  $('stats').innerHTML =
    '<div><strong>' +
    run.done.size +
    '軒</strong>配達成功</div><div><strong>' +
    run.max +
    '</strong>最大コンボ</div><div><strong>' +
    run.accuracy +
    '%</strong>投下成功率</div>'
}
function notify(text: string, duration = 1.2) {
  feedback = feedbackMax = duration
  $('feedback').textContent = text
}
function drop() {
  if (state !== 'play') return
  const result = run.drop()
  if (!result) return
  const { ids, perfect, points } = result
  sound.fx('drop')
  if (ids.length === 0) {
    fx.drop(run.pos, run.pos.clone().addScaledVector(run.front, 9).setY(4))
    notify('MISS', 0.6)
    sound.fx('miss')
    return
  }
  for (const i of ids) {
    const target = town.houses[i],
      p = new V(target.x, target.y, target.z)
    fx.drop(run.pos, p)
    town.light(i)
    fx.burst(p)
  }
  sound.fx(perfect ? 'perfect' : 'hit', run.combo)
  notify(
    (ids.length > 1 ? 'MAGIC × ' + ids.length : perfect ? 'PERFECT!' : 'DELIVERED!') + '  +' + points,
  )
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'Escape' && state === 'help') {
    setState('title')
    return
  }
  if (!e.repeat && ['Escape', 'KeyP'].includes(e.code)) {
    pause()
    return
  }
  if (state !== 'play') return
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
  if (e.code === 'Space' && !e.repeat) drop()
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  if (state === 'play') pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'play') pause()
  sound.pause(document.hidden || state === 'pause')
})
const stick = $('stick')
function drag(e: PointerEvent) {
  if (stickId !== e.pointerId) return
  const rect = stick.getBoundingClientRect(),
    dx = e.clientX - rect.left - rect.width / 2,
    dy = e.clientY - rect.top - rect.height / 2
  const len = Math.max(41, Math.hypot(dx, dy))
  stickX = dx / len
  stickY = -dy / len
  stick.children[0].setAttribute(
    'style',
    'transform:translate(' + stickX * 33 + 'px,' + -stickY * 33 + 'px)',
  )
}
if (mobile) $('flight').classList.add('touchable')
stick.onpointerdown = (e) => {
  stickId = e.pointerId
  stick.setPointerCapture(stickId)
  drag(e)
}
stick.onpointermove = drag
stick.onlostpointercapture = (e) => {
  if (stickId === e.pointerId) {
    stickX = stickY = 0
    stickId = -1
    stick.children[0].setAttribute('style', '')
  }
}
for (const id of ['boost', 'fire']) {
  const el = $(id)
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    if (id === 'boost') boostTouch = true
    else {
      fireTouch = true
      drop()
    }
  }
  el.onlostpointercapture = () => {
    if (id === 'boost') boostTouch = false
    else fireTouch = false
  }
}
const ringPos = new V()
function step(dt: number) {
  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  run.advance(
    dt,
    stickX || key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'),
    stickY || key('ArrowUp', 'KeyW') - key('ArrowDown', 'KeyS'),
    boostTouch || !!key('ShiftLeft', 'ShiftRight'),
  )
  const p = run.pos
  for (const g of fx.gates) {
    g.wait -= dt
    if (g.wait <= 0 && g.obj.position.distanceTo(p) < 5.6) {
      g.wait = 14
      run.energy = 1
      run.rush = 2.8
      run.score += 75
      if (g.magic) run.magic = 9
      notify(g.magic ? 'MAGIC!  一斉配達' : 'BOOST!  +75')
      sound.fx(g.magic ? 'magic' : 'ring')
      fx.burst(g.obj.position)
    }
  }
  let targets = run.targets(),
    first = targets[0]
  if ((fireTouch || keys.has('Space')) && first?.ready && run.cooldown <= 0) {
    drop()
    targets = run.targets()
    first = targets[0]
  }
  if (p.y < 16) {
    const close = targets.find((o) => o.dist < 6 && o.h.y > p.y - 6 && !run.skimmed.has(o.i))
    if (close) {
      run.skimmed.add(close.i)
      run.score += 50
      notify('NEAR MISS  +50')
      sound.fx('near')
    }
  }
  sound.speed(run.boost)
  $('count').textContent = String(run.done.size)
  $('score').textContent = run.score.toLocaleString()
  const seconds = Math.ceil(run.time)
  const stamp = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  if ($('clock').textContent !== stamp && seconds <= 10) sound.fx('tick')
  $('clock').textContent = stamp
  $('clock').style.color = seconds <= 10 ? '#ff9284' : ''
  $('combo').textContent = run.combo > 1 ? run.combo + ' COMBO' : ''
  $('charge').querySelector('i')!.style.width = run.energy * 100 + '%'
  $('hint').textContent = run.turning
    ? '街の中心へ自動旋回中'
    : run.magic > 0
      ? '一斉配達  ' + Math.ceil(run.magic) + '秒'
      : run.time > lengthSeconds - 12
        ? mobile
          ? '左で旋回・ギフト長押しで自動投下'
          : '← → 旋回　↑ ↓ 高度　スペース長押しで自動投下　Shift 加速'
        : ''
  $('call').className = first?.ready ? 'ready' : ''
  $('call').textContent = first?.ready
    ? mobile
      ? 'タップで配達！'
      : 'スペースで配達！'
    : first
      ? Math.round(first.dist) + ' m'
      : run.done.size === town.houses.length
        ? 'すべて配達完了！'
        : run.direction()
  feedback = Math.max(0, feedback - dt)
  $('feedback').style.opacity = String(Math.min(1, feedback * 4))
  $('feedback').style.marginTop = -32 * (1 - feedback / (feedbackMax || 1)) + 'px'
  if (run.time <= 0 || run.done.size === town.houses.length) {
    setState('finish')
    sound.speed(0)
    sound.mode('end')
    endPos.copy(camera.position)
    endLook.copy(camera.getWorldDirection(new V()).multiplyScalar(32).add(endPos))
    finish = firework = 0
  }
}

function fly() {
  radar(run)
  const p = run.pos.clone()
  hero.root.position.copy(p)
  hero.root.position.y += 0.16 * Math.sin(clock * 3)
  hero.root.rotation.set(run.pitch * 0.25, -run.yaw, -0.34 * run.bank, 'YXZ')
  const portrait = camera.aspect < 1
  camera.position.copy(p).addScaledVector(run.front, portrait ? -10 : -8.1)
  camera.position.y += portrait ? 5.7 : 4.55
  camera.lookAt(
    p
      .clone()
      .addScaledVector(run.front, 15)
      .setY(p.y - 2.8 + run.pitch * 1.3 - Math.max(0, p.y - 19) * 0.69),
  )
  camera.rotateZ(-run.bank * 0.063)
  camera.updateMatrixWorld()
  const targets = run.targets()
  fx.beams.forEach(({ obj, beam }, i) => {
    const a = targets[i]
    obj.visible = beam.visible = !!a
    if (!a) return
    obj.position.set(a.h.x, a.h.y + 4 + Math.sin(clock * 3 + i) * 0.28, a.h.z)
    beam.position.copy(obj.position)
    beam.position.y -= 2.2
    const green = a.ready && i === 0
    obj.material.color.setHex(green ? 0x5bffb4 : 0xffce50)
    beam.material.color.copy(obj.material.color)
    obj.material.opacity = i === 0 ? 1 : 0.77
    if (i === 0) {
      ringPos.copy(obj.position).project(camera)
      const r = $('reticle')
      r.style.left = T.MathUtils.clamp((ringPos.x + 1) * 50, 9, 91) + '%'
      r.style.top = T.MathUtils.clamp((1 - ringPos.y) * 50, 10, 87) + '%'
      r.className = green ? 'lock' : ''
      r.dataset.arrow = ringPos.x < -0.96 ? '←' : ringPos.x > 0.96 ? '→' : ringPos.y < -0.88 ? '↓' : '✦'
      r.style.display = ringPos.z < 1 ? 'block' : 'none'
    }
  })
  if (!targets.length) $('reticle').style.display = 'none'
  for (const g of fx.gates) g.obj.visible = g.wait <= 0 && g.obj.position.distanceTo(p) < 104
}
const titleAim = new V()
function attract() {
  const narrow = camera.aspect < 1
  camera.position.set(
    -10 + 10 * Math.sin(clock * 0.08),
    20 + 1.5 * Math.sin(clock * 0.17),
    79 + 11 * Math.cos(clock * 0.13),
  )
  camera.lookAt(titleAim.set(0, narrow ? 13 : 11, 0))
  const z = narrow ? Math.max(10, 6.7 / camera.aspect) : Math.max(8.6, 14.7 / camera.aspect)
  hero.root.position
    .copy(camera.position)
    .add(
      new V(
        narrow ? 1.53 : z * camera.aspect * 0.199 + 1.25,
        narrow ? -0.56 : -0.67,
        -z,
      ).applyQuaternion(camera.quaternion),
    )
  hero.root.position.y += Math.sin(clock * 1.7) * 0.15
  hero.root.rotation.set(
    0.1 + 0.04 * Math.sin(clock * 1.7),
    0.875 + Math.sin(clock * 0.28) * 0.095,
    0.09 * Math.cos(clock * 1.7),
    'YXZ',
  )
}
function finale(dt: number) {
  finish += dt
  firework -= dt
  const f = T.MathUtils.smoothstep(finish, 0, 5.6)
  const a = 0.27 * finish,
    r = camera.aspect < 1 ? 155 : 113
  camera.position.copy(endPos).lerp(new V(Math.sin(a * 0.39) * r, 72, Math.cos(a * 0.39) * r), f)
  camera.lookAt(endLook.clone().lerp(new V(0, 18, 0), f))
  hero.root.position.addScaledVector(run.front, dt * 17)
  hero.root.position.y += dt * 8
  if (firework < 0) {
    firework = 0.4 + Math.random() * 0.45
    fx.burst(
      new V((Math.random() - 0.5) * 94, 24 + Math.random() * 38, (Math.random() - 0.5) * 80),
      true,
    )
    if (state === 'finish') sound.fx('firework')
  }
  if (state === 'finish' && finish > 8) report()
}
let totalFrames = 0,
  slow = 0,
  windowStart = 0
function frame(ms: number) {
  const raw = last ? (ms - last) / 1000 : 0
  last = ms
  const dt = Math.max(0, Math.min(1, raw))
  if (state === 'pause') {
    requestAnimationFrame(frame)
    return
  }
  clock += dt
  if (state === 'play') {
    let remaining = dt
    while (remaining > 0 && state === 'play') {
      const h = Math.min(1 / 60, remaining)
      step(h)
      remaining -= h
    }
  }
  const playing = state === 'play',
    ended = state === 'finish' || state === 'result'
  camera.fov = playing ? (camera.aspect < 1 ? 71 : 57) + 7 * run.boost : camera.aspect < 1 ? 64 : 51
  camera.updateProjectionMatrix()
  if (!playing) {
    for (const g of fx.gates) g.obj.visible = false
    for (const { obj, beam } of fx.beams) obj.visible = beam.visible = false
  }
  if (playing) fly()
  else if (ended) finale(dt)
  else attract()
  hero.update(clock, playing ? run.bank : 0, playing ? run.boost : 0)
  const f = ended ? Math.min(1, finish / 5) : 0
  sky(camera, clock, f, density)
  town.update(clock, f)
  fx.update(dt, hero.root, playing ? run.boost : 0, !playing && !ended)
  display.render(scene, camera)
  if (!totalFrames++) boot.style.display = 'none'
  if (!windowStart) windowStart = ms
  if (raw > 0.035) slow++
  if (ms - windowStart > 2300) {
    if (slow > 8 && density > 0.76) {
      density = Math.max(0.75, density * 0.81)
      resize()
    }
    slow = 0
    windowStart = ms
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
