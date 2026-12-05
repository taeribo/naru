import type { Html } from '@react-three/drei'
import type { ComponentProps } from 'react'

type CalculatePosition = NonNullable<
  ComponentProps<typeof Html>['calculatePosition']
>

/** 체험 버튼은 카메라나 건물 위치와 관계없이 화면 하단 가운데에 둔다. */
export const nearbyActionPosition: CalculatePosition = (
  _object,
  _camera,
  size,
) => [size.width / 2, size.height * 0.86]

// 화면 고정 버튼은 기준 오브젝트가 카메라 뒤로 가도 그대로 표시한다.
export function keepNearbyActionVisible() {}
