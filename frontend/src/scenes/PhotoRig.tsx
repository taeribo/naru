import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { photoMode, usePhotoMode } from '../features/photoState'

/** 사진을 그릴 해상도 배율의 아래·위 한계. 화면이 낮은 배율로 돌고 있어도 사진은 또렷하게 남긴다. */
const PHOTO_MIN_RATIO = 1.5
const PHOTO_MAX_RATIO = 2

/** 사진 아래쪽 귀퉁이에 넣는 작은 서명. */
function signature(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const size = Math.round(Math.max(18, Math.min(width, height) * 0.045))
  const now = new Date()
  const date = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
  context.save()
  context.textAlign = 'right'
  context.textBaseline = 'alphabetic'
  context.shadowColor = 'rgba(0,0,0,0.55)'
  context.shadowBlur = size * 0.35
  context.fillStyle = 'rgba(255, 236, 200, 0.92)'
  context.font = `${size * 1.25}px "Nanum Brush Script", serif`
  context.fillText('새 해', width - size * 0.9, height - size * 1.35)
  context.font = `${Math.round(size * 0.5)}px system-ui, sans-serif`
  context.fillStyle = 'rgba(255, 236, 200, 0.8)'
  context.fillText(date, width - size * 0.9, height - size * 0.6)
  context.restore()
}

/**
 * 장면 안에서 사진을 찍는 부분. 사진 모드에서는 바닥 누르기·건물 누르기 같은 장면 클릭을 끄고
 * (카메라 돌리기·당기기만 남긴다), 찰칵하면 지금 카메라로 한 장을 새로 그려 서명을 얹은 JPEG로 만든다.
 */
export function PhotoRig() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const setEvents = useThree((state) => state.setEvents)
  const active = usePhotoMode()

  useEffect(() => {
    setEvents({ enabled: !active })
    return () => setEvents({ enabled: true })
  }, [active, setEvents])

  useEffect(() => {
    photoMode.register((crop) => {
      // 화면은 프레임에 따라 해상도를 낮춰 그리기도 하므로, 사진 한 장만 선명하게(최대 2배) 다시 그린다.
      // 그리기 버퍼는 화면에 올라가면 비워지므로 같은 작업 안에서 그리고 바로 옮겨 담는다.
      const previous = gl.getPixelRatio()
      const sharp = Math.min(
        PHOTO_MAX_RATIO,
        Math.max(previous, window.devicePixelRatio || 1, PHOTO_MIN_RATIO),
      )
      if (sharp !== previous) gl.setPixelRatio(sharp)
      gl.render(scene, camera)
      const source = gl.domElement
      // 뷰파인더 틀 안쪽만 잘라 담는다(화면 좌표 → 그리기 버퍼 픽셀).
      const view = source.getBoundingClientRect()
      const scaleX = source.width / view.width
      const scaleY = source.height / view.height
      const left = crop ? Math.max(0, (crop.left - view.left) * scaleX) : 0
      const top = crop ? Math.max(0, (crop.top - view.top) * scaleY) : 0
      const width = crop
        ? Math.min(source.width - left, crop.width * scaleX)
        : source.width
      const height = crop
        ? Math.min(source.height - top, crop.height * scaleY)
        : source.height
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(width)
      canvas.height = Math.round(height)
      const context = canvas.getContext('2d')
      if (context)
        context.drawImage(
          source,
          left,
          top,
          width,
          height,
          0,
          0,
          canvas.width,
          canvas.height,
        )
      if (sharp !== previous) gl.setPixelRatio(previous)
      if (!context) return Promise.resolve(null)
      signature(context, canvas.width, canvas.height)
      return new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      )
    })
    return () => photoMode.register(null)
  }, [camera, gl, scene])

  return null
}
