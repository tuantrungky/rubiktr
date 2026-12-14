import { rmSync } from 'node:fs'

/** Xoá DB + file WAL/SHM của riêng lần chạy E2E. */
export default function globalTeardown(): void {
  const dir = process.env.E2E_DIR ?? '/tmp/rubik-trainer-e2e'
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
