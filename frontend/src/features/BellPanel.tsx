/**
 * 종 울리기 창. 공간에 접속해 있으면 이 창 없이 종울리기를 한 번 누르는 것으로 바로 종각에 간다(App의 openPanel).
 * 아직 접속 전일 때만 열려, 버튼이 꺼진 채 방법을 알려 준다.
 */
export function BellPanel({
  onRing,
  disabled,
}: {
  onRing: () => void
  disabled: boolean
}) {
  return (
    <div className="zone-panel">
      <button
        type="button"
        className="plaza-button"
        disabled={disabled}
        onClick={onRing}
      >
        종 울리기
      </button>
      <p>
        종각으로 가서 당줄을 길게 누르세요. 오래 누를수록 크고 길게 울리고, 금빛
        구간에서 놓으면 맑은 울림이 나요.
      </p>
    </div>
  )
}
