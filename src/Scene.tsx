import { useEffect, useRef } from 'react'
import { FINISH, OBSTACLES, jumpHeight } from './game'
import type { Run } from './game'

export function Scene({ run, active }: { run: Run; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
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
    const dangerX = 230 - run.gap * 2.1
    ctx.fillStyle = '#d1bb9e'
    for (let i = 0; i < 7; i++) {
      ctx.globalAlpha = .18 + i * .06
      ctx.beginPath(); ctx.arc(dangerX - i * 16, 300 - i * 11, 48 + i * 8, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#786f60'; ctx.beginPath(); ctx.arc(dangerX, 277, 36, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#afa187'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(dangerX - 18, 254); ctx.lineTo(dangerX + 12, 278); ctx.lineTo(dangerX - 8, 302); ctx.stroke()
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
    const stride = active && run.jumpTime === 0 ? Math.sin(run.distance * .7) * 13 : 0
    ctx.strokeStyle = '#e8c393'; ctx.lineWidth = 9; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(245, y - 36); ctx.lineTo(232 - stride, y - 21)
    ctx.moveTo(253, y - 36); ctx.lineTo(272 + stride, y - 25); ctx.stroke()
    ctx.strokeStyle = '#283936'
    ctx.beginPath(); ctx.moveTo(247, y - 18); ctx.lineTo(238 + stride, y - 3)
    ctx.moveTo(253, y - 18); ctx.lineTo(263 - stride, y - 3); ctx.stroke()
    ctx.fillStyle = run.slow > 0 ? '#df9b69' : '#efc55b'; ctx.fillRect(240, y - 46, 20, 29)
    ctx.fillStyle = '#dcae82'; ctx.beginPath(); ctx.arc(251, y - 57, 11, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#d6ae5e'; ctx.fillRect(233, y - 69, 36, 6); ctx.fillRect(241, y - 77, 20, 10)
    ctx.fillStyle = '#22372e'; ctx.fillRect(256, y - 59, 3, 3)
  }, [run, active])
  return <canvas ref={ref} className="scene" role="img" aria-label="A jungle explorer running from a rolling temple stone. Jump over stone blocks." />
}
