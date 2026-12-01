import { useSceneReady } from './sceneReady'

/**
 * 휴대폰 전용: 3D 장면이 처음 그려지기 전까지 입구 풍경 사진을 깔아 둔다.
 * 빈 보라색 화면 대신 맵이 바로 보이고, 장면이 뜨면 천천히 사라진다.
 */
export function SceneCover() {
  const ready = useSceneReady()
  return <div className="scene-cover" data-ready={ready} aria-hidden="true" />
}
