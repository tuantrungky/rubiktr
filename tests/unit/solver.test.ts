import { describe, expect, it } from 'vitest'
import {
  CubeEngine,
  FACELET_GEOMETRY,
  SOLVED_STATE_STRING,
  createSolvedCube,
  isSolved,
} from '../../shared/cubeEngine'
import {
  SolveError,
  deriveScheme,
  solveCube,
  type ColorScheme,
} from '../../src/solver/solve'

const randomScramble = (seed: number): string => {
  const faces = ['U', 'D', 'L', 'R', 'F', 'B']
  const suffixes = ['', "'", '2']
  let value = seed * 9301 + 49297
  const next = () => {
    value = (value * 9301 + 49297) % 233280
    return value / 233280
  }
  const tokens: string[] = []
  let previous = ''
  for (let i = 0; i < 20; i += 1) {
    let face = faces[Math.floor(next() * faces.length)]
    while (face === previous) face = faces[Math.floor(next() * faces.length)]
    previous = face
    tokens.push(face + suffixes[Math.floor(next() * 3)])
  }
  return tokens.join(' ')
}

const applySolution = (state: string, moves: readonly string[]): CubeEngine =>
  new CubeEngine(state).applyMoves(moves)

describe('solveCube', () => {
  it('trả mảng rỗng cho khối đã giải', () => {
    expect(solveCube(SOLVED_STATE_STRING)).toEqual([])
  })

  it('giải được khối xáo trộn, deterministic và áp lên khối thì solved', () => {
    const scramble = "R U R' F2 D L2 B U2 R' D2 F L F' U B2 R2 D' L'"
    const state = createSolvedCube().applyMoves(scramble).getStateString()
    const first = solveCube(state)
    const second = solveCube(state)
    expect(first).toEqual(second)
    expect(first.length).toBeGreaterThan(0)
    expect(first.every((token) => /^[UDLRFB](?:'|2)?$/.test(token))).toBe(true)
    expect(isSolved(applySolution(state, first))).toBe(true)
  })

  it('giải được nhiều trạng thái xáo trộn ngẫu nhiên', () => {
    for (let trial = 1; trial <= 100; trial += 1) {
      const state = createSolvedCube().applyMoves(randomScramble(trial)).getStateString()
      const solution = solveCube(state)
      expect(isSolved(applySolution(state, solution))).toBe(true)
    }
  })

  it('giải theo sơ đồ màu khác do 6 viên tâm quy định', () => {
    const relabel: Record<string, string> = {
      U: 'D',
      D: 'U',
      F: 'B',
      B: 'F',
      L: 'R',
      R: 'L',
    }
    const scheme: ColorScheme = {
      U: 'D',
      D: 'U',
      F: 'B',
      B: 'F',
      L: 'R',
      R: 'L',
    }
    const scramble = "R U' F2 L D B2 R2 U F'"
    const canonical = createSolvedCube().applyMoves(scramble).getStateString()
    const relabelled = [...canonical].map((color) => relabel[color] ?? color).join('')
    expect(deriveScheme(relabelled)).toEqual(scheme)

    const solution = solveCube(relabelled, scheme)
    expect(solution.length).toBeGreaterThan(0)
    expect(isSolved(applySolution(relabelled, solution))).toBe(true)

    const solvedRelabelled = [...SOLVED_STATE_STRING]
      .map((color) => relabel[color] ?? color)
      .join('')
    expect(solveCube(solvedRelabelled, scheme)).toEqual([])
  })

  it('từ chối trạng thái sai số viên, màu lạ hoặc sơ đồ tâm trùng', () => {
    expect(() => solveCube('U'.repeat(53))).toThrow(SolveError)
    expect(() => solveCube(`${SOLVED_STATE_STRING.slice(0, 53)}X`)).toThrow(/không hợp lệ/)
    const wrongCount = `R${SOLVED_STATE_STRING.slice(1)}`
    expect(() => solveCube(wrongCount)).toThrow(/Mỗi màu chỉ có 9 viên/)

    // Đổi chỗ tâm U với một viên màu D để tâm U và D trùng màu nhưng đủ 9 viên/màu.
    const stickers = [...SOLVED_STATE_STRING]
    const dFaceIndex = 27
    ;[stickers[4], stickers[dFaceIndex]] = [stickers[dFaceIndex], stickers[4]]
    const duplicateCenters = stickers.join('')
    expect(() => solveCube(duplicateCenters)).toThrow(/đối diện|trùng/)
  })

  it('từ chối khối không thể giải: cạnh lật, góc xoắn, hoán vị lệch chẵn lẻ', () => {
    // Lật 1 viên cạnh UF: đổi chỗ 2 sticker của cùng viên.
    const flipped = [...SOLVED_STATE_STRING]
    const ufFacelets = FACELET_GEOMETRY.filter(
      (g) =>
        g.position.x === 0 &&
        g.position.y === 1 &&
        g.position.z === 1,
    )
    expect(ufFacelets).toHaveLength(2)
    const [a, b] = ufFacelets.map((g) => g.index)
    ;[flipped[a], flipped[b]] = [flipped[b], flipped[a]]
    expect(() => solveCube(flipped.join(''))).toThrow(/cạnh|lật/)

    // Xoắn 1 viên góc URF: xoay vòng 3 sticker của cùng viên.
    const twisted = [...SOLVED_STATE_STRING]
    const urfFacelets = FACELET_GEOMETRY.filter(
      (g) => g.position.x === 1 && g.position.y === 1 && g.position.z === 1,
    )
    expect(urfFacelets).toHaveLength(3)
    const [c0, c1, c2] = urfFacelets.map((g) => g.index)
    ;[twisted[c0], twisted[c1], twisted[c2]] = [twisted[c1], twisted[c2], twisted[c0]]
    expect(() => solveCube(twisted.join(''))).toThrow(/góc|xoắn/)

    // Hoán vị 2 viên cạnh (UF và UR) nhưng giữ nguyên hướng: lệch parity.
    const swapped = [...SOLVED_STATE_STRING]
    const urFacelets = FACELET_GEOMETRY.filter(
      (g) => g.position.x === 1 && g.position.y === 1 && g.position.z === 0,
    )
    const ufPositions = ufFacelets.map((g) => g.index)
    const urPositions = urFacelets.map((g) => g.index)
    // UF có U/F, UR có U/R; đổi cả cặp để tạo hoán vị cạnh hợp lệ về màu.
    for (let i = 0; i < 2; i += 1) {
      ;[swapped[ufPositions[i]], swapped[urPositions[i]]] = [
        swapped[urPositions[i]],
        swapped[ufPositions[i]],
      ]
    }
    expect(() => solveCube(swapped.join(''))).toThrow(/chẵn lẻ|không thể giải|hoán vị/)
  })
})
