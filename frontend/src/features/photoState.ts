import { useSyncExternalStore } from 'react'
import type { PhotoPose } from '../scenes/VisitorModel'

/**
 * 사진 모드 상태. 화면(PhotoMode)과 장면(PhotoRig·VisitorCamera)이 함께 읽는다.
 * 사진은 내 기기에서만 만들고 저장한다. 서버로 보내지 않는다.
 */
let active = false
/** 셀카: 카메라가 내 캐릭터 앞으로 돌아와 얼굴을 마주 본다. */
let selfie = false
/** 사진 포즈(내 캐릭터, 내 화면에서만). null이면 평소처럼 서 있다. */
let pose: PhotoPose | null = null
const listeners = new Set<() => void>()

/** 찍을 범위(화면 좌표, CSS 픽셀). 뷰파인더 틀 안쪽만 사진으로 남긴다. */
export interface PhotoCrop {
  left: number
  top: number
  width: number
  height: number
}
/** 장면 안의 PhotoRig가 등록하는 촬영 함수: 지금 화면을 한 장 그려 틀 안쪽을 이미지로 돌려준다. */
type Shutter = (crop: PhotoCrop | null) => Promise<Blob | null>
let shutter: Shutter | null = null

function notify() {
  listeners.forEach((listener) => listener())
}

export const photoMode = {
  get active() {
    return active
  },
  get selfie() {
    return selfie
  },
  get pose() {
    return pose
  },
  set(next: boolean) {
    if (active === next) return
    active = next
    // 사진 모드를 나오면 셀카와 포즈도 푼다(카메라는 다시 캐릭터 뒤로).
    if (!next) {
      selfie = false
      pose = null
    }
    notify()
  },
  setSelfie(next: boolean) {
    if (selfie === next || !active) return
    selfie = next
    notify()
  },
  setPose(next: PhotoPose | null) {
    if (pose === next || !active) return
    pose = next
    notify()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  register(take: Shutter | null) {
    shutter = take
  },
  take(crop: PhotoCrop | null) {
    return shutter ? shutter(crop) : Promise.resolve(null)
  },
}

export function usePhotoMode() {
  return useSyncExternalStore(photoMode.subscribe, () => active)
}

export function usePhotoSelfie() {
  return useSyncExternalStore(photoMode.subscribe, () => selfie)
}

export function usePhotoPose() {
  return useSyncExternalStore(photoMode.subscribe, () => pose)
}
