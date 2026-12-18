import type { Route } from './route'

// Heading-up projection. Render scores and coordinates locally, without any network calls.
export function makeRadar(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  canvas.width = canvas.height = 320
  let previous = -1
  return (route: Route) => {
    if (Math.abs(previous - route.time) < 0.08) return
    previous = route.time
    ctx.setTransform(1, 0, 0, 1, 160, 160)
    ctx.clearRect(-160, -160, 320, 320)
    const disk = (r: number) => {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
    }
    disk(155)
    ctx.fillStyle = '#071231cd'
    ctx.fill()
    ctx.strokeStyle = '#ffdc95c7'
    ctx.lineWidth = 2
    ctx.stroke()
    disk(138)
    ctx.strokeStyle = '#ffe6a434'
    ctx.stroke()
    ctx.save()
    disk(151)
    ctx.clip()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-100, -150)
    ctx.lineTo(100, -150)
    ctx.closePath()
    ctx.fillStyle = '#b5daff25'
    ctx.fill()
    ctx.rotate(-route.yaw)
    ctx.translate(-route.pos.x * 1.15, -route.pos.z * 1.15)
    disk(205)
    ctx.strokeStyle = '#fcbe877a'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = '#79ffce'
    ctx.font = 'bold 25px serif'
    ctx.textAlign = 'center'
    ctx.fillText('✦', 0, 8)
    for (let i = 0; i < route.houses.length; i++) {
      const h = route.houses[i]
      const x = h.x * 1.15,
        y = h.z * 1.15
      if (Math.abs(h.x - route.pos.x) > 135 || Math.abs(h.z - route.pos.z) > 135) continue
      const done = route.done.has(i)
      ctx.fillStyle = done ? '#85c8ff73' : '#ffdc87'
      const side = done ? 3 : 5.5
      ctx.fillRect(x - side * 0.5, y - side * 0.5, side, side)
    }
    ctx.restore()
    ctx.fillStyle = 'white'
    ctx.strokeStyle = '#263063'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, -17)
    ctx.lineTo(12, 13)
    ctx.lineTo(0, 8)
    ctx.lineTo(-12, 13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}
