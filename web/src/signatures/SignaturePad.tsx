import { useEffect, useRef } from 'react'

interface SignaturePadProps {
  width?: number
  height?: number
  onChange: (hasContent: boolean) => void
}

export interface SignaturePadHandle {
  clear: () => void
  toDataUrl: () => string
}

export default function SignaturePad({ width = 480, height = 180, onChange, apiRef }: SignaturePadProps & { apiRef: React.MutableRefObject<SignaturePadHandle | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const hasContent = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111827'

    const getPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }

    const down = (e: PointerEvent) => {
      drawing.current = true
      const p = getPos(e)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
    }
    const move = (e: PointerEvent) => {
      if (!drawing.current) return
      const p = getPos(e)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      if (!hasContent.current) {
        hasContent.current = true
        onChange(true)
      }
    }
    const up = () => {
      drawing.current = false
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)

    apiRef.current = {
      clear: () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        hasContent.current = false
        onChange(false)
      },
      toDataUrl: () => canvas.toDataURL('image/png'),
    }

    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [apiRef, onChange])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="w-full touch-none rounded border border-dashed border-[var(--color-border)] bg-white"
    />
  )
}
