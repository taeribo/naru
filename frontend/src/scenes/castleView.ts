/**
 * 성 안에서 내 캐릭터가 어디 있는지(카메라와 실내 조명, 지붕 숨김에 쓴다).
 * 0 = 성 밖, 1 = 1층 안, 2 = 2층 방 안, 3 = 2층 회랑(바깥 전망). Castle이 매 프레임 갱신한다.
 * firstPerson은 카메라가 캐릭터 바로 앞까지 다가가 1인칭처럼 볼 때 켜진다(내 캐릭터를 숨긴다).
 */
export const castleView = {
  mode: 0 as 0 | 1 | 2 | 3,
  firstPerson: false,
  onStair: false,
}
