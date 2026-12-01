import brushFontUrl from '../assets/fonts/NanumBrushScript-Regular.ttf?url'

let requested = false

/**
 * 제목과 운세 한지에 쓰는 붓글씨 글꼴(3.5MB)을 받는다.
 * CSS @font-face로 두면 첫 화면에서 3D 파일과 대역폭을 다투므로,
 * 장면이 처음 그려진 뒤에 받아 끼운다. 받기 전에는 대체 글꼴로 보인다.
 */
export function loadBrushFont() {
  if (requested || typeof FontFace === 'undefined') return
  requested = true
  const face = new FontFace('Nanum Brush Script', `url(${brushFontUrl})`, {
    style: 'normal',
    weight: '400',
    display: 'swap',
  })
  face
    .load()
    .then((loaded) => document.fonts.add(loaded))
    .catch(() => {
      requested = false
    })
}
