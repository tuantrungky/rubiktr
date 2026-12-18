/**
 * LearnSidePanels — nhóm nút màn Học thành 2 thanh dọc hai bên khung Rubik.
 *
 * - Panel TRÁI (quay về + hành động): Lùi (xanh dương), Phát/Tạm dừng, Đặt lại, Ngẫu nhiên (xanh lá)
 * - Panel PHẢI (tiến + cài đặt): Tiến + ký hiệu kế tiếp (xanh dương), xem trước công thức,
 *   nhãn mặt, tốc độ xoay, nút Tuỳ chỉnh (cam)
 * - Desktop >=1100px: rail dọc hai bên (không che khối 3D), panel trái thu gọn được thành icon-only
 * - Tablet 769-1099px & tuỳ chọn outside: hàng trên/dưới ngoài khung khối
 * - Mobile <=768px: ẩn rail dọc, dùng thanh tab dưới màn hình .learn-mobile-bar
 */
import type { ReactNode } from 'react'
import type { LearnUiPrefs } from '../../shared/types'
import type { Speed } from '../cube3d/constants'

export interface LearnSidePanelsProps {
  moveIndex: number
  totalMoves: number
  learnMoves: readonly { token: string }[]
  freeCube: boolean
  busy: boolean
  isPlaying: boolean
  prefs: LearnUiPrefs
  onToggleLeftCollapsed: () => void
  speeds: readonly Speed[]
  speed: Speed
  onSpeedChange: (speed: Speed) => void
  showFaceLabelsToggle: boolean
  effectiveFaceLabels: boolean
  onFaceLabelsToggle: () => void
  onPrevStep: () => void
  onNextStep: () => void
  onPlayPause: () => void
  onResetLesson: () => void
  onRandom: () => void
  onOpenCustomize: () => void
  cubeFrame: ReactNode
  children: ReactNode
}

function IconPrev() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  )
}

function IconNext() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M12 5l7 7-7 7" />
    </svg>
  )
}

function IconPlay() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5v14l12-7z" />
    </svg>
  )
}

function IconPause() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  )
}

function IconPlayReplay() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="6 7 14 12 6 17 6 7" fill="currentColor" stroke="none" />
      <path d="M15 7a6 6 0 1 1-1.5 9.8" />
      <path d="M15 4v3h3" />
    </svg>
  )
}

function IconRestart() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 5v14" />
      <polygon points="18 6 9 12 18 18 18 6" fill="currentColor" stroke="none" />
    </svg>
  )
}

function IconRandom() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" />
      <circle cx="15" cy="9" r="1.2" fill="currentColor" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" />
      <circle cx="9" cy="15" r="1.2" fill="currentColor" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" />
    </svg>
  )
}

function IconSettings() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

function IconCollapse({ collapsed }: { collapsed: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {collapsed ? <path d="M9 18l6-6-6-6" /> : <path d="M15 18l-6-6 6-6" />}
    </svg>
  )
}

export const LearnSidePanels = ({
  moveIndex,
  totalMoves,
  learnMoves,
  freeCube,
  busy,
  isPlaying,
  prefs,
  onToggleLeftCollapsed,
  speeds,
  speed,
  onSpeedChange,
  showFaceLabelsToggle,
  effectiveFaceLabels,
  onFaceLabelsToggle,
  onPrevStep,
  onNextStep,
  onPlayPause,
  onResetLesson,
  onRandom,
  onOpenCustomize,
  cubeFrame,
  children,
}: LearnSidePanelsProps) => {
  const stepLabel = totalMoves > 0 ? `${Math.min(moveIndex + 1, totalMoves)}/${totalMoves}` : '—'
  const prevDisabled = busy || moveIndex === 0 || freeCube
  const nextDisabled = busy || freeCube || moveIndex >= totalMoves
  const nextToken = !freeCube ? (learnMoves[moveIndex]?.token ?? null) : null
  const { visibleButtons } = prefs
  const isAtEnd = totalMoves > 0 && moveIndex >= totalMoves && !isPlaying
  const playLabel = isPlaying ? 'Tạm dừng' : isAtEnd ? 'Chơi lại' : 'Phát'
  const playTitle = isPlaying
    ? 'Tạm dừng phát tự động'
    : isAtEnd
      ? 'Chơi lại công thức từ đầu'
      : 'Phát tự động từng bước'
  const hasMobileMoreSettings =
    (showFaceLabelsToggle && visibleButtons.faceLabels) || visibleButtons.speed

  return (
    <div className="learn-stage">
      <div
        className={`learn-panels-row placement-${prefs.panelPlacement}${prefs.leftCollapsed ? ' left-collapsed' : ''}`}
      >
        {/* Rail trái — quay lại & hành động */}
        <aside className="learn-rail learn-rail-left" aria-label="Điều khiển quay lại và thao tác">
          <button
            type="button"
            className="button learn-rail-toggle"
            aria-expanded={!prefs.leftCollapsed}
            aria-label={
              prefs.leftCollapsed
                ? 'Mở rộng nhãn thanh điều khiển trái'
                : 'Thu gọn nhãn thanh điều khiển trái'
            }
            title={prefs.leftCollapsed ? 'Mở rộng nhãn nút' : 'Thu gọn nhãn'}
            onClick={onToggleLeftCollapsed}
          >
            <IconCollapse collapsed={prefs.leftCollapsed} />
            {!prefs.leftCollapsed && <span className="learn-rail-toggle-text">Thu gọn</span>}
          </button>

          <div className="learn-rail-group">
            {visibleButtons.prev && (
              <button
                type="button"
                className="button button-nav button-prev learn-rail-btn"
                disabled={prevDisabled}
                onClick={onPrevStep}
                title="Lùi nước — xem lại nước trước"
                aria-label="Lùi nước"
              >
                <IconPrev />
                <span className="learn-rail-label">Lùi</span>
              </button>
            )}

            {visibleButtons.play && (
              <button
                type="button"
                className="button button-action button-play learn-rail-btn"
                disabled={totalMoves === 0 || freeCube}
                onClick={onPlayPause}
                title={playTitle}
                aria-label={playLabel}
              >
                {isPlaying ? <IconPause /> : isAtEnd ? <IconPlayReplay /> : <IconPlay />}
                <span className="learn-rail-label">{playLabel}</span>
              </button>
            )}

            {visibleButtons.reset && (
              <button
                type="button"
                className="button button-action button-reset learn-rail-btn"
                onClick={onResetLesson}
                title="Làm lại phần này từ đầu"
                aria-label="Làm lại từ đầu"
              >
                <IconRestart />
                <span className="learn-rail-label">Làm lại từ đầu</span>
              </button>
            )}

            {visibleButtons.random && (
              <button
                type="button"
                className="button button-action button-random learn-rail-btn"
                onClick={onRandom}
                title="Tráo khối Rubik ngẫu nhiên"
                aria-label="Ngẫu nhiên"
              >
                <IconRandom />
                <span className="learn-rail-label">Ngẫu nhiên</span>
              </button>
            )}
          </div>

          <span className="learn-rail-step" aria-live="polite">
            {prefs.leftCollapsed ? stepLabel : `Nước ${stepLabel}`}
          </span>
        </aside>

        {/* Trung tâm — khung khối Rubik 3D (0px chồng lấn) */}
        <div className="learn-panel-center">{cubeFrame}</div>

        {/* Rail phải — tiến bước + công thức + cài đặt */}
        <aside className="learn-rail learn-rail-right" aria-label="Tiến bước và cài đặt">
          <div className="learn-rail-group">
            {visibleButtons.next && (
              <button
                type="button"
                className="button button-nav button-next learn-rail-btn"
                disabled={nextDisabled}
                onClick={onNextStep}
                title="Tiến nước — áp dụng nước tiếp theo"
                aria-label={nextToken ? `Tiến ${nextToken}` : 'Tiến'}
              >
                <IconNext />
                <span className="learn-rail-label">Tiến</span>{' '}
                {nextToken && <span className="next-notation">{nextToken}</span>}
              </button>
            )}
          </div>

          <div className="learn-rail-settings">
            {showFaceLabelsToggle && visibleButtons.faceLabels && (
              <label
                className="label-toggle learn-rail-toggle-setting"
                title="Bật/tắt chữ U D L R F B trên các mặt khối"
              >
                <input
                  type="checkbox"
                  checked={effectiveFaceLabels}
                  onChange={onFaceLabelsToggle}
                  aria-label="Hiện nhãn mặt U D L R F B"
                />
                <span>Nhãn mặt</span>
              </label>
            )}

            {visibleButtons.speed && (
              <div
                className="speed-group speed-group-vertical learn-speed-setting"
                role="group"
                aria-label="Tốc độ xoay"
              >
                {speeds.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`speed-button${value === speed ? ' active' : ''}`}
                    aria-pressed={value === speed}
                    onClick={() => onSpeedChange(value)}
                    disabled={busy}
                    title={`Tốc độ xoay ${String(value).replace('.', ',')}×`}
                  >
                    {`${String(value).replace('.', ',')}×`}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="button button-setting button-customize learn-rail-btn"
              onClick={onOpenCustomize}
              title="Cài đặt và sắp xếp nút học (cho người lớn)"
              aria-label="Cài đặt nút"
            >
              <IconSettings />
              <span className="learn-rail-label">Cài đặt</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Nội dung bên dưới khung khối (gợi ý, từ điển, FacePad, chip công thức...) */}
      <div className="learn-below-stage">{children}</div>

      {/* Mobile ≤768px — nút Làm lại từ đầu / Ngẫu nhiên luôn hiện, không bị ẩn khi co chiều ngang */}
      {(visibleButtons.reset || visibleButtons.random) && (
        <div className="learn-mobile-quick-actions">
          {visibleButtons.reset && (
            <button
              type="button"
              className="button button-action button-reset"
              onClick={onResetLesson}
            >
              <IconRestart />
              <span>Làm lại từ đầu</span>
            </button>
          )}
          {visibleButtons.random && (
            <button
              type="button"
              className="button button-action button-random"
              onClick={onRandom}
            >
              <IconRandom />
              <span>Ngẫu nhiên</span>
            </button>
          )}
        </div>
      )}

      {/* Mobile ≤768px — công cụ phụ thu gọn */}
      {hasMobileMoreSettings && (
        <details className="learn-mobile-more">
          <summary>Thêm nút &amp; cài đặt</summary>
          <div className="learn-mobile-more-body">
            {showFaceLabelsToggle && visibleButtons.faceLabels && (
              <label className="label-toggle learn-rail-toggle-setting">
                <input
                  type="checkbox"
                  checked={effectiveFaceLabels}
                  onChange={onFaceLabelsToggle}
                  aria-label="Hiện nhãn mặt U D L R F B"
                />
                <span>Hiện nhãn mặt U D L R F B</span>
              </label>
            )}

            {visibleButtons.speed && (
              <div className="speed-group learn-speed-setting" role="group" aria-label="Tốc độ xoay">
                {speeds.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`speed-button${value === speed ? ' active' : ''}`}
                    aria-pressed={value === speed}
                    onClick={() => onSpeedChange(value)}
                    disabled={busy}
                  >
                    {`${String(value).replace('.', ',')}×`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </details>
      )}

      {/* Mobile ≤768px — thanh tab dưới màn hình */}
      <nav className="learn-mobile-bar" aria-label="Điều khiển bước (di động)">
        {visibleButtons.prev && (
          <button
            type="button"
            className="button button-nav button-prev"
            disabled={prevDisabled}
            onClick={onPrevStep}
            aria-label="Lùi nước"
          >
            <IconPrev />
            <span>Lùi</span>
          </button>
        )}

        {visibleButtons.play && (
          <button
            type="button"
            className="button button-action button-play"
            disabled={totalMoves === 0 || freeCube}
            onClick={onPlayPause}
            aria-label={playLabel}
            title={playTitle}
          >
            {isPlaying ? <IconPause /> : isAtEnd ? <IconPlayReplay /> : <IconPlay />}
          </button>
        )}

        <span className="learn-mobile-step">
          {nextToken ? `${nextToken} · ` : ''}
          {stepLabel}
        </span>

        {visibleButtons.next && (
          <button
            type="button"
            className="button button-nav button-next"
            disabled={nextDisabled}
            onClick={onNextStep}
            aria-label="Tiến nước"
          >
            <span>Tiến</span>
            <IconNext />
          </button>
        )}

        <button
          type="button"
          className="button button-setting button-customize"
          onClick={onOpenCustomize}
          aria-label="Cài đặt nút"
          title="Cài đặt nút"
        >
          <IconSettings />
        </button>
      </nav>
    </div>
  )
}
