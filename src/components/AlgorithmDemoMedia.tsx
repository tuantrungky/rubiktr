import { useEffect, useMemo, useRef, useState } from 'react'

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
}

export default function AlgorithmDemoMedia({
  algorithmId,
  name,
  notation,
  lessonAlgorithms,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [selectedId, setSelectedId] = useState(algorithmId)
  const [slow, setSlow] = useState(false)
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    setSelectedId(algorithmId)
  }, [algorithmId])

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
  useEffect(() => {
    setSlow(false)
    setArmed(false)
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
  }, [activeAlgo.id])

  useEffect(() => {
    const v = videoRef.current
    if (v) v.playbackRate = slow ? 0.25 : 1
  }, [slow, armed])

  if (!src) return null

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const hasMultiple = Boolean(lessonAlgorithms && lessonAlgorithms.length > 1)

  return (
    <figure className="algo-media">
      {hasMultiple && lessonAlgorithms && (
        <div className="algo-media-selector">
          <label htmlFor={`algo-video-select-${algorithmId}`}>Chọn video công thức:</label>
          <select
            id={`algo-video-select-${algorithmId}`}
            value={activeAlgo.id}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {lessonAlgorithms.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.notation})
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="algo-media-frame" ref={frameRef}>
        <video
          key={activeAlgo.id}
          ref={videoRef}
          src={armed ? src : undefined}
          poster={armed ? poster : undefined}
          muted
          loop
          playsInline
          controls
          preload="none"
          autoPlay={!reducedMotion}
          aria-label={`Video minh hoạ thuật toán ${activeAlgo.name}: ${activeAlgo.notation}`}
        />
      </div>
      <figcaption>
        Video minh hoạ: {activeAlgo.name} — {activeAlgo.notation}
      </figcaption>
      <button
        type="button"
        className="button algo-media-slow"
        aria-pressed={slow}
        onClick={() => setSlow((s) => !s)}
      >
        {slow ? 'Tắt xem chậm' : 'Xem chậm 0,25×'}
      </button>
    </figure>
  )
}
