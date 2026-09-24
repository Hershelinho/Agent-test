import { v4 as uuid } from 'uuid'
import { runAddAnnotation } from './commands'
import type { ImageAnnotation } from '@/types/annotation'

export function pickAndInsertImage(documentId: string, pageIndex: number) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/png,image/jpeg'
  input.onchange = () => {
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      const img = new Image()
      img.onload = () => {
        const aspect = img.naturalWidth / img.naturalHeight || 1
        const width = 240
        const height = width / aspect
        const annotation: ImageAnnotation = {
          id: uuid(),
          type: 'image',
          pageIndex,
          x: 80,
          y: 80,
          width,
          height,
          rotationDeg: 0,
          color: '#000000',
          opacity: 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          imageDataUrl: dataUrl,
        }
        runAddAnnotation(documentId, annotation)
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  }
  input.click()
}
