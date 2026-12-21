import { useCallback, useEffect, useRef, useState } from 'react'
import {
  deleteSolve,
  getSolves,
  patchSolve,
  type Solve,
  type SolveStatus,
} from '../api'
import { formatTimeMs } from '../../shared/stats'

const STATUS_LABEL: Record<Solve['status'], string> = {
  ok: 'Hợp lệ',
  plus2: '+2 giây',
  dnf: 'DNF',
}

interface HistoryPageProps {
  /** Gọi sau khi sửa/xóa để trang khác tải lại thống kê mới. */
  onChanged?: () => void | Promise<void>
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : 'Không lưu được thay đổi. Bé thử lại nhé!'
}

/** Trang lịch sử: xem, sửa +2/DNF và xóa lượt giải nhầm. */
export default function HistoryPage({ onChanged }: HistoryPageProps) {
  const [items, setItems] = useState<Solve[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  // Ref chặn đồng bộ: hai cú click liên tiếp (trước khi React re-render
  // setBusyId) không thể gửi 2 PATCH/DELETE — state busyId trong closure
  // vẫn còn giá trị cũ. Khi có lượt chạy, khóa toàn bộ lượt sửa/xóa,
  // không chỉ khóa đúng dòng như rowBusy cũ.
  const busyRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const page = await getSolves(100)
      setItems(page.items)
      setTotal(page.total)
      setOffset(page.items.length)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadMore = useCallback(async () => {
    if (loadingMore || items.length >= total) return
    setLoadingMore(true)
    setError(null)
    try {
      const page = await getSolves(100, offset)
      setItems((prev) => [...prev, ...page.items])
      setTotal(page.total)
      setOffset((prev) => prev + page.items.length)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoadingMore(false)
    }
  }, [items.length, loadingMore, offset, total])

  useEffect(() => {
    void load()
  }, [load])

  const changeStatus = useCallback(
    async (solve: Solve, status: SolveStatus) => {
      if (solve.status === status || busyRef.current) return
      busyRef.current = true
      setBusyId(solve.id)
      setActionError(null)
      try {
        await patchSolve(solve.id, status)
        await load()
        await onChanged?.()
      } catch (cause) {
        setActionError(errorMessage(cause))
        // Lưu cục bộ: không cần xử lý lỗi 404 như server cũ.
      } finally {
        busyRef.current = false
        setBusyId(null)
      }
    },
    [load, onChanged],
  )

  const removeSolve = useCallback(
    async (solve: Solve) => {
      if (busyRef.current) return
      busyRef.current = true
      setBusyId(solve.id)
      setActionError(null)
      try {
        await deleteSolve(solve.id)
        setConfirmDeleteId(null)
        await load()
        await onChanged?.()
      } catch (cause) {
        setActionError(errorMessage(cause))
        // Lưu cục bộ: không cần xử lý lỗi 404 như server cũ.
      } finally {
        busyRef.current = false
        setBusyId(null)
      }
    },
    [load, onChanged],
  )

  return (
    <section className="history-page">
      <div className="history-header">
        <div>
          <p className="eyebrow">Lịch sử</p>
          <h2>Các lượt giải của bạn</h2>
          <p className="muted">
            {total > 0 ? `${total} lượt đã lưu trên trình duyệt này.` : 'Chưa có lượt giải nào.'}
          </p>
        </div>
        <button type="button" className="button" onClick={() => void load()} disabled={loading || busyId !== null}>
          {loading ? 'Đang tải…' : 'Tải lại'}
        </button>
      </div>

      {error && (
        <p className="history-error" role="alert">
          {error}
        </p>
      )}

      {actionError && (
        <p className="history-error" role="alert">
          {actionError}
        </p>
      )}

      {!error && !loading && items.length === 0 && (
        <p className="history-empty">
          Hãy sang trang <strong>Bấm giờ</strong>, bấm giờ một lượt rồi lưu để thấy lịch sử ở
          đây.
        </p>
      )}

      {items.length > 0 && (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th scope="col">Thời gian</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Scramble</th>
                <th scope="col">Ngày</th>
                <th scope="col">Sửa</th>
              </tr>
            </thead>
            <tbody>
              {items.map((solve) => {
                const confirming = confirmDeleteId === solve.id
                return (
                  <tr key={solve.id}>
                    <td className="history-time" data-label="Thời gian">
                      {solve.status === 'dnf' || solve.effectiveMs === null
                        ? 'DNF'
                        : formatTimeMs(solve.effectiveMs)}
                    </td>
                    <td data-label="Trạng thái">
                      <span className={`status-pill status-${solve.status}`}>
                        {STATUS_LABEL[solve.status]}
                      </span>
                    </td>
                    <td className="history-scramble" data-label="Scramble">
                      <code>{solve.scramble}</code>
                    </td>
                    <td className="history-date" data-label="Ngày">
                      {formatDate(solve.createdAt)}
                    </td>
                    <td className="history-actions" data-label="Sửa">
                      <div className="history-action-row">
                        <button
                          type="button"
                          className="button small"
                          aria-pressed={solve.status === 'ok'}
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(solve, 'ok')}
                        >
                          Hợp lệ
                        </button>
                        <button
                          type="button"
                          className="button small"
                          aria-pressed={solve.status === 'plus2'}
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(solve, 'plus2')}
                        >
                          +2
                        </button>
                        <button
                          type="button"
                          className="button small"
                          aria-pressed={solve.status === 'dnf'}
                          disabled={busyId !== null}
                          onClick={() => void changeStatus(solve, 'dnf')}
                        >
                          DNF
                        </button>
                        {!confirming && (
                          <button
                            type="button"
                            className="button small danger"
                            disabled={busyId !== null}
                            onClick={() => {
                              setActionError(null)
                              setConfirmDeleteId(solve.id)
                            }}
                          >
                            Xóa
                          </button>
                        )}
                      </div>

                      {confirming && (
                        <div className="history-confirm" role="group" aria-label="Xác nhận xóa">
                          <span>Xóa lượt này?</span>
                          <button
                            type="button"
                            className="button small danger"
                            disabled={busyId !== null}
                            onClick={() => void removeSolve(solve)}
                          >
                            Xóa luôn
                          </button>
                          <button
                            type="button"
                            className="button small"
                            disabled={busyId !== null}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Thôi
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {items.length > 0 && (
        <div className="history-pagination">
          <button
            type="button"
            className="button"
            onClick={() => void loadMore()}
            disabled={loading || loadingMore || busyId !== null || items.length >= total}
          >
            {items.length >= total ? 'Đã tải hết' : loadingMore ? 'Đang tải…' : 'Tải thêm'}
          </button>
        </div>
      )}
    </section>
  )
}
