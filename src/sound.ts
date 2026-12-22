/**
 * Âm thanh Web Audio nhẹ (không file ngoài), dùng cho cài đặt `sound_enabled`.
 * Chỉ gọi trong thao tác người dùng (click / thả tay) để trình duyệt cho phép phát.
 */

let context: AudioContext | null = null

export function playChime(): void {
  if (typeof window === 'undefined') return

  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime

    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(880, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)

    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + 0.3)
  } catch {
    /* Trình duyệt chặn âm thanh — bỏ qua, không làm hỏng timer. */
  }
}

const PB_FANFARE_NOTES = [523.25, 659.25, 783.99] as const // C5 - E5 - G5

/** Phát chuỗi 3 nốt vui C5–E5–G5 khi phá kỷ lục cá nhân (PB). */
export function playPbFanfare(): void {
  if (typeof window === 'undefined') return

  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()

    const baseTime = context.currentTime
    PB_FANFARE_NOTES.forEach((freq, index) => {
      if (!context) return
      const start = baseTime + index * 0.09
      const oscillator = context.createOscillator()
      const gain = context.createGain()

      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)

      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.24)
    })
  } catch {
    /* Trình duyệt chặn âm thanh — bỏ qua, không làm hỏng timer. */
  }
}
