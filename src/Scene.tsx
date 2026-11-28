import { useEffect, useRef } from 'react'
import { FINISH, OBSTACLES, fallingRocks, jumpHeight } from './game'
import type { Run } from './game'

export function Scene({ run, active, onTouchTap }: { run: Run; active: boolean; onTouchTap?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    canvas.width = 1000
    canvas.height = 380
    const sky = ctx.createLinearGradient(0, 0, 0, 380)
    sky.addColorStop(0, '#122e2b'); sky.addColorStop(1, '#53705a')
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1000, 380)
    ctx.fillStyle = '#b2c4a0'; ctx.globalAlpha = .2
    ctx.beginPath(); ctx.arc(770, 80, 55, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1
    const camera = run.distance * 3
    for (let i = -1; i < 10; i++) {
      const x = i * 170 - camera * .25 % 170
      ctx.fillStyle = '#21483b'; ctx.fillRect(x, 40, 30, 265)
      ctx.beginPath(); ctx.moveTo(x - 70, 130); ctx.lineTo(x + 15, -60); ctx.lineTo(x + 110, 130); ctx.fill()
      ctx.strokeStyle = '#789267'; ctx.lineWidth = 4
      ctx.beginPath(); ctx.moveTo(x + 35, 0); ctx.quadraticCurveTo(x + 75, 80, x + 55, 150); ctx.stroke()
    }
    ctx.fillStyle = '#1b3830'; ctx.fillRect(0, 265, 1000, 80)
    for (let i = -1; i < 9; i++) {
      const x = i * 145 - camera * .65 % 145
      ctx.fillStyle = '#516358'; ctx.fillRect(x, 235, 90, 70)
      ctx.strokeStyle = '#344a40'; ctx.strokeRect(x, 235, 90, 70)
      ctx.fillStyle = '#3c5f45'; ctx.fillRect(x, 235, 90, 9)
    }
    ctx.fillStyle = '#b7a57a'; ctx.fillRect(0, 310, 1000, 16)
    ctx.fillStyle = '#4b4539'; ctx.fillRect(0, 326, 1000, 54)
    ctx.strokeStyle = '#77715a'; ctx.lineWidth = 2
    for (let i = -1; i < 15; i++) {
      const x = i * 85 - camera % 85
      ctx.strokeRect(x, 327, 82, 23); ctx.strokeRect(x + 42, 352, 82, 27)
    }
    const dangerX = Math.max(65, 230 - run.gap * 1.1)
    ctx.fillStyle = '#d1bb9e'
    for (let i = 0; i < 7; i++) {
      ctx.globalAlpha = .18 + i * .06
      ctx.beginPath(); ctx.arc(dangerX - i * 16, 300 - i * 11, 48 + i * 8, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#786f60'; ctx.beginPath(); ctx.arc(dangerX, 277, 36, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#afa187'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(dangerX - 18, 254); ctx.lineTo(dangerX + 12, 278); ctx.lineTo(dangerX - 8, 302); ctx.stroke()
    for (const rock of fallingRocks(run)) {
      const { x, y: rockY } = rock
      ctx.strokeStyle = '#d8c9a7'; ctx.lineWidth = 2; ctx.globalAlpha = .45
      ctx.beginPath(); ctx.moveTo(x - 9, rockY - 40); ctx.lineTo(x - 4, rockY - 17); ctx.stroke()
      ctx.globalAlpha = 1
      ctx.save(); ctx.translate(x, rockY); ctx.rotate(rock.age * 3)
      ctx.fillStyle = '#b7a27b'
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(1, -17); ctx.lineTo(17, -4)
      ctx.lineTo(12, 12); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fill()
      ctx.fillStyle = '#ead5a5'
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(1, -17); ctx.lineTo(2, 1); ctx.closePath(); ctx.fill()
      ctx.restore()
    }
    for (const obstacle of OBSTACLES) {
      const x = 250 + (obstacle - run.distance) * 3
      if (x < -50 || x > 1050) continue
      ctx.fillStyle = '#948469'; ctx.fillRect(x - 18, 273, 36, 37)
      ctx.fillStyle = '#c0b28e'; ctx.fillRect(x - 22, 269, 44, 8)
      ctx.fillStyle = '#425f3f'; ctx.fillRect(x - 20, 267, 25, 5)
    }
    const exitX = 250 + (FINISH - run.distance) * 3
    if (exitX < 1100) {
      ctx.fillStyle = '#ead08a'; ctx.fillRect(exitX - 32, 177, 65, 133)
      ctx.fillStyle = '#314739'; ctx.fillRect(exitX - 17, 196, 35, 114)
    }
    const y = 310 - jumpHeight(run.jumpTime)
    ctx.save()
    if (run.rockFlash > 0) ctx.globalAlpha = Math.floor(run.rockFlash * 4) % 2 ? .25 : 1
    const stride = active && run.moving && run.blocked === null && run.jumpTime === 0 ? Math.sin(run.distance * .7) * 13 : 0
    ctx.strokeStyle = '#c99470'; ctx.lineWidth = 8; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(245, y - 36); ctx.lineTo(232 - stride, y - 21)
    ctx.moveTo(253, y - 36); ctx.lineTo(272 + stride, y - 25); ctx.stroke()
    ctx.strokeStyle = '#b98465'
    ctx.beginPath(); ctx.moveTo(247, y - 18); ctx.lineTo(238 + stride, y - 3)
    ctx.moveTo(253, y - 18); ctx.lineTo(263 - stride, y - 3); ctx.stroke()
    ctx.fillStyle = '#e8b4b8'; ctx.fillRect(232 + stride, y - 5, 12, 5); ctx.fillRect(257 - stride, y - 5, 12, 5)
    ctx.fillStyle = run.slow > 0 || run.rockSlow > 0 ? '#e99c87' : '#b8a4db'; ctx.fillRect(240, y - 46, 21, 24)
    ctx.fillStyle = '#334c4f'; ctx.fillRect(240, y - 23, 21, 9)
    ctx.fillStyle = '#c99470'; ctx.beginPath(); ctx.arc(251, y - 57, 12, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#292321'
    for (let i = 0; i < 9; i++) {
      const angle = Math.PI + i * Math.PI / 8
      ctx.beginPath(); ctx.arc(251 + Math.cos(angle) * 11, y - 61 + Math.sin(angle) * 11, 5, 0, Math.PI * 2); ctx.fill()
    }
    ctx.strokeStyle = '#30282c'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(247, y - 58, 4, 0, Math.PI * 2); ctx.arc(258, y - 58, 4, 0, Math.PI * 2); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(251, y - 58); ctx.lineTo(254, y - 58); ctx.moveTo(240, y - 59); ctx.lineTo(243, y - 59); ctx.stroke()
    ctx.fillStyle = '#30282c'; ctx.fillRect(248, y - 59, 1.5, 2); ctx.fillRect(259, y - 59, 1.5, 2)
    ctx.strokeStyle = '#784b3c'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(255, y - 53, 3, .2, 1.5); ctx.stroke()
    ctx.restore()
  }, [run, active])
  return <canvas ref={ref} className="scene" role="img" aria-label="Sasha, a teenage explorer with light brown skin, black curly hair and glasses, escaping falling rocks and a rolling temple stone. On touch screens, tap this temple scene to stop or run."
    onPointerDown={event => {
      if (event.pointerType === 'touch' && active) touchStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    }}
    onPointerCancel={() => { touchStart.current = null }}
    onPointerUp={event => {
      const start = touchStart.current
      touchStart.current = null
      if (active && event.pointerType === 'touch' && start?.id === event.pointerId &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) < 12) onTouchTap?.()
    }} />
}
