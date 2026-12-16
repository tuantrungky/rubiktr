import { useEffect, useMemo, useRef, useState } from 'react'

// Asset được Vite xử lý đường dẫn/base giúp; glob để không phải khai 28 dòng import.
const videosGlob = import.meta.glob('../assets/videos/algo-*.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const postersGlob = import.meta.glob('../assets/videos/posters/*.{webp,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

function pick(map: Record<string, string>, file: string): string | undefined {
  const hit = Object.keys(map).find((k) => k.endsWith('/' + file))
  return hit ? map[hit] : undefined
}

interface Props {
  algorithmId: string
  name: string
  notation: string
}

export default function AlgorithmDemoMedia({ algorithmId, name, notation }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const frameRef = useRef<HTMLDivElement | null>(null)
  const [slow, setSlow] = useState(false)
  const [armed, setArmed] = useState(false)

  const src = useMemo(() => pick(videosGlob, `${algorithmId}.mp4`), [algorithmId])
  const poster = useMemo(
    () => pick(postersGlob, `${algorithmId}.webp`) ?? pick(postersGlob, `${algorithmId}.jpg`),
    [algorithmId],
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
  }, [algorithmId])

  useEffect(() => {
    const v = videoRef.current
    if (v) v.playbackRate = slow ? 0.25 : 1
  }, [slow, armed])

  if (!src) return null

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  return (
    <figure className="algo-media">
      <div className="algo-media-frame" ref={frameRef}>
        <video
          key={algorithmId}
          ref={videoRef}
          src={armed ? src : undefined}
          poster={armed ? poster : undefined}
          muted
          loop
          playsInline
          controls
          preload="none"
          autoPlay={!reducedMotion}
          aria-label={`Video minh hoạ thuật toán ${name}: ${notation}`}
        />
      </div>
      <figcaption>
        Video minh hoạ: {name} — {notation}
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
