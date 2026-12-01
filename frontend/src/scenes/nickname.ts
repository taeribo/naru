/**
 * 광장 방문자 닉네임. 살짝 우스운 꾸밈말과 동물 이름을 하나씩 짝짓는다.
 * 입장 화면에서 주사위로 고르거나, 고르지 않은 방문자는 접속 ID로 정한다.
 * 단어는 목록 끝에 덧붙여 늘릴 수 있다(바꾸면 같은 ID의 조합도 달라진다).
 */
/** 짧고 우스운 꾸밈말. '졸린 스컹크', '심심한 너구리'처럼 붙는다. */
const MODIFIERS = [
  '졸린',
  '심심한',
  '배부른',
  '배고픈',
  '시무룩한',
  '신난',
  '엉뚱한',
  '느긋한',
  '덜렁대는',
  '투덜대는',
  '어리둥절한',
  '뒤뚱대는',
  '수줍은',
  '소심한',
  '해맑은',
  '꼬질꼬질한',
  '까칠한',
  '딸꾹질하는',
  '멍때리는',
  '코 고는',
]

/** 축제에 놀러 온 동물들. */
const NAMES = [
  '스컹크',
  '너구리',
  '펭귄',
  '카피바라',
  '수달',
  '오리',
  '햄스터',
  '알파카',
  '고슴도치',
  '하마',
  '나무늘보',
  '미어캣',
  '두더지',
  '오소리',
  '판다',
  '물개',
  '다람쥐',
  '코알라',
  '레서판다',
  '부엉이',
]

function hash(text: string) {
  let value = 2166136261
  for (const char of text) {
    value ^= char.charCodeAt(0)
    value = Math.imul(value, 16777619)
  }
  return value >>> 0
}

/** 꾸밈말과 이름을 무작위로 하나씩 고른다. except와 같은 조합은 피한다. */
export function randomNickname(except?: string) {
  for (;;) {
    const modifier = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)]
    const name = NAMES[Math.floor(Math.random() * NAMES.length)]
    const nickname = `${modifier} ${name}`
    if (nickname !== except) return nickname
  }
}

export function nicknameFor(id: string) {
  const seed = hash(`nickname:${id}`)
  const modifier = MODIFIERS[seed % MODIFIERS.length]
  const name = NAMES[Math.floor(seed / MODIFIERS.length) % NAMES.length]
  return `${modifier} ${name}`
}

/** 같은 화면에 같은 닉네임이 겹치면 접속 ID 순서대로 뒤에 숫자를 붙인다. */
export function nicknamesFor(ids: string[]) {
  const result = new Map<string, string>()
  const seen = new Map<string, number>()
  for (const id of [...ids].sort()) {
    const base = nicknameFor(id)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    result.set(id, count === 1 ? base : `${base} ${count}`)
  }
  return result
}
