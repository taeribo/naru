/**
 * 휴대폰(좁은 화면이거나 마우스 없이 손가락으로 쓰는 기기)인지.
 * 휴대폰에서만 로딩·그리기 부담을 줄이는 설정을 고를 때 쓴다. PC 설정은 이 값과 상관없다.
 */
export const IS_PHONE =
  typeof window !== 'undefined' &&
  (window.matchMedia('(max-width: 679px)').matches ||
    window.matchMedia('(hover: none) and (pointer: coarse)').matches)
