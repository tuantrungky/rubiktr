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
