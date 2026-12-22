import { useEffect, useMemo, useRef, useState } from 'react'
import { useMediaQuery } from '../hooks/useMediaQuery'

// Asset được Vite xử lý đường dẫn/base giúp; glob để không phải khai 28 dòng import.
const videosGlob = import.meta.glob('../assets/videos/algo-*.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const postersGlob = import.meta.glob('../assets/videos/posters/*.{webp,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

function pick(map: Record<string, string>, file: string): string | undefined {
  const hit = Object.keys(map).find((k) => k.endsWith('/' + file))
  return hit ? map[hit] : undefined
}

interface LessonAlgoOption {
  readonly id: string
  readonly name: string
  readonly notation: string
}

interface Props {
  algorithmId: string
  name: string
  notation: string
  lessonAlgorithms?: readonly LessonAlgoOption[]
  /** Đổi thuật toán từ dropdown để màn Học đồng bộ khối 3D + ký hiệu + chip. */
  onSelectAlgorithm?: (algorithmId: string) => void
}

export default function AlgorithmDemoMedia({
  algorithmId,
  name,
  notation,
  lessonAlgorithms,
  onSelectAlgorithm,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [selectedId, setSelectedId] = useState(algorithmId)
  const [slow, setSlow] = useState(false)
  const [armed, setArmed] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [videoLoaded, setVideoLoaded] = useState(false)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  )
  const isMobile = useMediaQuery('(max-width: 768px)')

  useEffect(() => {
    setSelectedId(algorithmId)
  }, [algorithmId])

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false)
      setVideoError(false)
    }
    const onOffline = () => setIsOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const activeAlgo = useMemo(() => {
    const match = lessonAlgorithms?.find((item) => item.id === selectedId)
    return match ?? { id: algorithmId, name, notation }
  }, [algorithmId, lessonAlgorithms, name, notation, selectedId])

  const src = useMemo(() => pick(videosGlob, `${activeAlgo.id}.mp4`), [activeAlgo.id])
  const poster = useMemo(
    () => pick(postersGlob, `${activeAlgo.id}.webp`) ?? pick(postersGlob, `${activeAlgo.id}.jpg`),
    [activeAlgo.id],
  )

  // Chỉ gắn src khi khung media gần viewport (lazy), đổi thuật toán thì reset.
  // Mobile: video nằm trong <details> đóng mặc định nên chỉ gắn khi bé mở ra.
  useEffect(() => {
    setSlow(false)
    setArmed(false)
    setVideoError(false)
    setVideoLoaded(false)
    if (isMobile && !detailsOpen) return
    const el = frameRef.current
    if (!el || !('IntersectionObserver' in window)) {
      setArmed(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setArmed(true)
          io.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [activeAlgo.id, detailsOpen, isMobile])

  useEffect(() => {
    const v = videoRef.current
    if (v) v.playbackRate = slow ? 0.25 : 1
  }, [slow, armed])

  if (!src) return null

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const hasMultiple = Boolean(lessonAlgorithms && lessonAlgorithms.length > 1)

  const selector = hasMultiple && lessonAlgorithms && (
    <div className="algo-media-selector">
      <label htmlFor={`algo-video-select-${algorithmId}`}>Chọn video công thức:</label>
      <select
        id={`algo-video-select-${algorithmId}`}
        value={activeAlgo.id}
        onChange={(event) => {
          const next = event.target.value
          setSelectedId(next)
          onSelectAlgorithm?.(next)
        }}
      >
        {lessonAlgorithms.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name} ({item.notation})
          </option>
        ))}
      </select>
    </div>
  )

  const showOfflineFallback = videoError || (isOffline && !videoLoaded)

  const mediaFrame = (
    <div className="algo-media-frame" ref={frameRef}>
      {showOfflineFallback ? (
        <div className="algo-media-fallback">
          {poster && (
            <img
              className="algo-media-fallback-poster"
              src={poster}
              alt=""
              loading="lazy"
              decoding="async"
            />
          )}
          <p className="algo-media-offline-note" role="status">
            Cần mạng để xem video minh hoạ — bạn vẫn có thể xem khối 3D từng bước!
          </p>
        </div>
      ) : (
        <video
          key={activeAlgo.id}
          ref={videoRef}
          src={armed ? src : undefined}
          poster={poster}
          muted
          loop
          playsInline
          controls
          preload="none"
          autoPlay={!reducedMotion}
          onLoadedData={() => setVideoLoaded(true)}
          onError={() => setVideoError(true)}
          aria-label={`Video minh hoạ thuật toán ${activeAlgo.name}: ${activeAlgo.notation}`}
        />
      )}
    </div>
  )

  const caption = (
    <figcaption>
      Video minh hoạ: {activeAlgo.name} — {activeAlgo.notation}
    </figcaption>
  )

  const slowButton = !showOfflineFallback && (
    <button
      type="button"
      className="button algo-media-slow"
      aria-pressed={slow}
      onClick={() => setSlow((s) => !s)}
    >
      {slow ? 'Tắt xem chậm' : 'Xem chậm 0,25×'}
    </button>
  )

  if (isMobile) {
    return (
      <details
        className="algo-media algo-media-collapsible"
        onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
      >
        <summary className="algo-media-summary">
          {poster && (
            <img
              className="algo-media-poster"
              src={poster}
              alt=""
              loading="lazy"
              decoding="async"
            />
          )}
          <span>Xem video minh hoạ: {activeAlgo.name}</span>
        </summary>
        {detailsOpen && (
          <div className="algo-media-body">
            {selector}
            {mediaFrame}
            {caption}
            {slowButton}
          </div>
        )}
      </details>
    )
  }

  return (
    <figure className="algo-media">
      {selector}
      {mediaFrame}
      {caption}
      {slowButton}
    </figure>
  )
}
