import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import FacePad, {
  createStripTapGuard,
  DEFAULT_KEYMAP,
  FACE_MOVE_TOKENS,
  makeKeyMap,
  moveForKey,
  parseKeyMap,
  STRIP_MOVE_TOKENS,
} from '../../src/components/FacePad';
import KeyMapEditor from '../../src/components/KeyMapEditor';
import ControlBar from '../../src/components/ControlBar';
import { WCA_COLORS } from '../../src/cube3d/constants';

// Môi trường test là node (không có DOM lib trong deps): render tĩnh bằng
// react-dom/server để soát markup, và duyệt cây element để gọi onClick trực
// tiếp (đúng handler mà trình duyệt sẽ gọi khi bấm tile).
type AnyProps = Record<string, unknown> & { children?: ReactNode };

function collect(node: ReactNode, out: ReactElement<AnyProps>[] = []): ReactElement<AnyProps>[] {
  if (Array.isArray(node)) {
    node.forEach((child) => collect(child, out));
    return out;
  }
  if (isValidElement(node)) {
    const el = node as ReactElement<AnyProps>;
    out.push(el);
    collect(el.props.children, out);
  }
  return out;
}

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf((node.props as AnyProps).children);
  return '';
}

function buttonsOf(tree: ReactNode): ReactElement<AnyProps>[] {
  return collect(tree).filter((el) => el.type === 'button');
}

function click(el: ReactElement<AnyProps>): void {
  const onClick = el.props.onClick as (() => void) | undefined;
  onClick?.();
}

const EXPECTED_LABELS = [
  'Xoay mặt U Trên theo chiều kim đồng hồ',
  "Xoay mặt U' Trên ngược chiều kim đồng hồ",
  'Xoay mặt D Dưới theo chiều kim đồng hồ',
  "Xoay mặt D' Dưới ngược chiều kim đồng hồ",
  'Xoay mặt L Trái theo chiều kim đồng hồ',
  "Xoay mặt L' Trái ngược chiều kim đồng hồ",
  'Xoay mặt R Phải theo chiều kim đồng hồ',
  "Xoay mặt R' Phải ngược chiều kim đồng hồ",
  'Xoay mặt F Trước theo chiều kim đồng hồ',
  "Xoay mặt F' Trước ngược chiều kim đồng hồ",
  'Xoay mặt B Sau theo chiều kim đồng hồ',
  "Xoay mặt B' Sau ngược chiều kim đồng hồ",
];

describe('FACE_MOVE_TOKENS', () => {
  it('có đúng 12 token theo thứ tự đã chốt', () => {
    expect([...FACE_MOVE_TOKENS]).toEqual([
      'U',
      "U'",
      'D',
      "D'",
      'L',
      "L'",
      'R',
      "R'",
      'F',
      "F'",
      'B',
      "B'",
    ]);
    expect(FACE_MOVE_TOKENS).toHaveLength(12);
  });
});

describe('moveForKey', () => {
  it('keymap mặc định WASD+FX: W A S D F X → U L F R B D', () => {
    expect(moveForKey('w')).toBe('U');
    expect(moveForKey('a')).toBe('L');
    expect(moveForKey('s')).toBe('F');
    expect(moveForKey('d')).toBe('R');
    expect(moveForKey('f')).toBe('B');
    expect(moveForKey('x')).toBe('D');
  });

  it('Shift (chữ hoa hoặc shiftKey=true) → prime', () => {
    expect(moveForKey('W')).toBe("U'");
    expect(moveForKey('A')).toBe("L'");
    expect(moveForKey('S')).toBe("F'");
    expect(moveForKey('D')).toBe("R'");
    expect(moveForKey('F')).toBe("B'");
    expect(moveForKey('X')).toBe("D'");
    expect(moveForKey('w', DEFAULT_KEYMAP, true)).toBe("U'");
    expect(moveForKey('W', DEFAULT_KEYMAP, false)).toBe('U');
  });

  it('không phân biệt hoa/thường khi so khớp keymap tuỳ chỉnh', () => {
    const custom = makeKeyMap({ U: 'q', D: 'e', L: 'r', R: 't', F: 'y', B: 'u' });
    expect(moveForKey('Q', custom)).toBe("U'");
    expect(moveForKey('q', custom)).toBe('U');
    expect(moveForKey('E', custom)).toBe("D'");
    expect(moveForKey('y', custom, true)).toBe("F'");
    expect(moveForKey('w', custom)).toBeNull();
  });

  it("' / 2 / space / Đ / Enter / chuỗi rỗng → null", () => {
    for (const key of ["'", '2', ' ', 'Đ', 'Enter', '']) {
      expect(moveForKey(key)).toBeNull();
    }
  });

  it('parseKeyMap từ chối dữ liệu hỏng hoặc trùng phím', () => {
    expect(parseKeyMap(null)).toBeNull();
    expect(parseKeyMap({ U: 'w', D: 'x', L: 'a', R: 'd', F: 's', B: 'f' })).toEqual(DEFAULT_KEYMAP);
    expect(parseKeyMap({ U: 'w', D: 'w', L: 's', R: 'f', F: 'a', B: 'd' })).toBeNull();
    expect(parseKeyMap({ U: 'W!', D: 'x', L: 's', R: 'f', F: 'a', B: 'd' })).toBeNull();
  });
});

describe('FacePad render', () => {
  it('có 12 tile type=button trong 1 group, aria-label đúng từng tile', () => {
    const tiles = buttonsOf(FacePad({ onFaceMove: vi.fn() }));
    expect(tiles).toHaveLength(12);
    expect(tiles.map((tile) => tile.props['aria-label'])).toEqual(EXPECTED_LABELS);
    for (const tile of tiles) {
      expect(tile.props.type).toBe('button');
      expect(String(tile.props.className)).toContain('face-pad-tile');
    }

    const groups = collect(FacePad({ onFaceMove: vi.fn() })).filter(
      (el) => el.props.role === 'group' && el.props['aria-label'] === 'Nút xoay mặt',
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].props.className).toBe('face-pad-grid');
  });

  it('mỗi tile có dot màu WCA_COLORS (aria-hidden) và tên mặt tiếng Việt', () => {
    const elements = collect(FacePad({ onFaceMove: vi.fn() }));
    const dots = elements.filter((el) => String(el.props.className ?? '').includes('face-pad-dot'));
    expect(dots).toHaveLength(12);
    for (const dot of dots) expect(dot.props['aria-hidden']).toBe('true');

    const tiles = buttonsOf(FacePad({ onFaceMove: vi.fn() }));
    const faces = ['U', 'D', 'L', 'R', 'F', 'B'] as const;
    FACE_MOVE_TOKENS.forEach((token, index) => {
      const face = faces[Math.floor(index / 2)];
      const style = tiles[index].props.style as Record<string, string>;
      expect(style['--face-color']).toBe(WCA_COLORS[face]);
      expect(String(tiles[index].props.className)).toContain(`face-${face.toLowerCase()}`);
    });

    const html = renderToStaticMarkup(createElement(FacePad, { onFaceMove: vi.fn() }));
    for (const name of ['Trên', 'Dưới', 'Trái', 'Phải', 'Trước', 'Sau']) {
      expect(html).toContain(name);
    }
    expect(html).toContain('↻');
    expect(html).toContain('↺');
  });

  it("tile expectedToken có class expected và '+ , bước tiếp theo' trong aria-label", () => {
    const tiles = buttonsOf(FacePad({ onFaceMove: vi.fn(), expectedToken: "R'" }));
    const expected = tiles[7];
    expect(String(expected.props.className)).toContain('expected');
    expect(expected.props['aria-label']).toBe(`${EXPECTED_LABELS[7]}, bước tiếp theo`);
    tiles.forEach((tile, index) => {
      if (index === 7) return;
      expect(String(tile.props.className)).not.toContain('expected');
      expect(String(tile.props['aria-label'])).not.toContain('bước tiếp theo');
    });
    expect(FacePad({ onFaceMove: vi.fn(), expectedToken: null })).toBeTruthy();
  });

  it('có kbd hint R / Shift+R, tắt được bằng showKeyboardHints=false, và details trợ giúp phím', () => {
    const elements = collect(FacePad({ onFaceMove: vi.fn() }));
    const hints = elements.filter((el) => el.type === 'kbd').map((el) => textOf(el.props.children));
    expect(hints).toEqual([
      'W', 'Shift+W',
      'X', 'Shift+X',
      'A', 'Shift+A',
      'D', 'Shift+D',
      'S', 'Shift+S',
      'F', 'Shift+F',
    ]);

    const hiddenHints = collect(FacePad({ onFaceMove: vi.fn(), showKeyboardHints: false })).filter(
      (el) => el.type === 'kbd',
    );
    expect(hiddenHints).toHaveLength(0);

    // showKeyboardHints=false cũng ẩn khối <details> trợ giúp phím (trang Học).
    const hiddenHtml = renderToStaticMarkup(
      createElement(FacePad, { onFaceMove: vi.fn(), showKeyboardHints: false }),
    );
    expect(hiddenHtml).not.toContain('keyboard-help');
    expect(hiddenHtml).not.toContain('⌨️ Phím tắt bàn phím');

    const html = renderToStaticMarkup(createElement(FacePad, { onFaceMove: vi.fn() }));
    expect(html).toContain('keyboard-help');
    expect(html).toContain('⌨️ Phím tắt bàn phím');
    expect(html).toContain('W X A D S F');
    expect(html).toContain('giữ Shift + phím');
    expect(html).toContain('Trên điện thoại, bấm các nút mặt');
  });
});

describe('KeyMapEditor render', () => {
  it('có 6 hàng tên mặt tiếng Việt, nút phím hiện tại và nút đặt lại mặc định', () => {
    const html = renderToStaticMarkup(
      createElement(KeyMapEditor, { keymap: DEFAULT_KEYMAP, onChange: vi.fn() }),
    );
    for (const label of ['U Mặt trên', 'D Mặt dưới', 'L Trái', 'R Phải', 'F Trước', 'B Sau']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('Đặt lại mặc định');
    expect(html).toContain('>W</button>');
    expect(html).toContain('>X</button>');
    expect(html).toContain('>F</button>');
    expect((html.match(/<button/g) ?? []).length).toBe(7);
  });
});

describe('FacePad click', () => {
  it('click tile gọi onFaceMove đúng token, đúng một lần', () => {
    const onFaceMove = vi.fn();
    const tiles = buttonsOf(FacePad({ onFaceMove }));
    click(tiles[6]); // R
    expect(onFaceMove).toHaveBeenCalledTimes(1);
    expect(onFaceMove).toHaveBeenLastCalledWith('R');
    click(tiles[7]); // R'
    expect(onFaceMove).toHaveBeenCalledTimes(2);
    expect(onFaceMove).toHaveBeenLastCalledWith("R'");
    click(tiles[0]); // U
    expect(onFaceMove).toHaveBeenCalledTimes(3);
    expect(onFaceMove).toHaveBeenLastCalledWith('U');
  });

  it('disabled (busy) thì tile disabled và click không gọi onFaceMove', () => {
    const onFaceMove = vi.fn();
    const tiles = buttonsOf(FacePad({ onFaceMove, disabled: true }));
    expect(tiles).toHaveLength(12);
    for (const tile of tiles) expect(tile.props.disabled).toBe(true);
    click(tiles[6]);
    click(tiles[7]);
    expect(onFaceMove).not.toHaveBeenCalled();

    const html = renderToStaticMarkup(
      createElement(FacePad, { onFaceMove: vi.fn(), disabled: true }),
    );
    expect(html).toContain('disabled=""');
  });
});

describe('ControlBar label', () => {
  it('nút tráo khối đã đổi nhãn thành 🎲 Ngẫu nhiên, giữ nguyên Về Solved + tốc độ', () => {
    const onScramble = vi.fn();
    const onReset = vi.fn();
    const onSpeedChange = vi.fn();
    const tree = ControlBar({ speed: 1, onSpeedChange, onScramble, onReset });
    const buttons = buttonsOf(tree);
    const labels = buttons.map((button) => textOf(button.props.children).trim());
    expect(labels).toContain('🎲 Ngẫu nhiên');
    expect(labels).not.toContain('Tráo khối');
    expect(labels).toContain('Về Solved');
    expect(labels).toEqual(expect.arrayContaining(['0,5×', '1×', '1,5×', '2×']));

    const scrambleButton = buttons.find(
      (button) => textOf(button.props.children).trim() === '🎲 Ngẫu nhiên',
    );
    const resetButton = buttons.find(
      (button) => textOf(button.props.children).trim() === 'Về Solved',
    );
    expect(scrambleButton).toBeDefined();
    expect(resetButton).toBeDefined();
    if (scrambleButton) click(scrambleButton);
    if (resetButton) click(resetButton);
    expect(onScramble).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledTimes(1);

    const html = renderToStaticMarkup(
      createElement(ControlBar, { speed: 1, onSpeedChange: vi.fn(), onScramble: vi.fn(), onReset: vi.fn() }),
    );
    expect(html).toContain('🎲 Ngẫu nhiên');
    expect(html).not.toContain('Tráo khối');
  });
});

describe('FacePad mode="strip"', () => {
  const EXPECTED_STRIP_LABELS = [
    'Xoay mặt U Trên theo chiều kim đồng hồ',
    'Xoay mặt D Dưới theo chiều kim đồng hồ',
    'Xoay mặt L Trái theo chiều kim đồng hồ',
    'Xoay mặt R Phải theo chiều kim đồng hồ',
    'Xoay mặt F Trước theo chiều kim đồng hồ',
    'Xoay mặt B Sau theo chiều kim đồng hồ',
    "Xoay mặt U' Trên ngược chiều kim đồng hồ",
    "Xoay mặt D' Dưới ngược chiều kim đồng hồ",
    "Xoay mặt L' Trái ngược chiều kim đồng hồ",
    "Xoay mặt R' Phải ngược chiều kim đồng hồ",
    "Xoay mặt F' Trước ngược chiều kim đồng hồ",
    "Xoay mặt B' Sau ngược chiều kim đồng hồ",
  ];

  it('render 12 nút đúng thứ tự thuận (U D L R F B) rồi ngược (U\'..B\') + aria-label', () => {
    expect([...STRIP_MOVE_TOKENS]).toEqual([
      'U', 'D', 'L', 'R', 'F', 'B',
      "U'", "D'", "L'", "R'", "F'", "B'",
    ]);
    const html = renderToStaticMarkup(
      createElement(FacePad, { mode: 'strip', onFaceMove: vi.fn() }),
    );
    expect(html).toContain('class="face-strip"');
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Nút xoay mặt"');
    const ariaLabels = [...html.matchAll(/aria-label="([^"]+)"/g)]
      .map((m) => m[1].replace(/&#x27;/g, "'"))
      .filter((label) => label.startsWith('Xoay mặt '));
    expect(ariaLabels).toEqual(EXPECTED_STRIP_LABELS);
    expect(html).not.toContain('keyboard-help');
  });

  it('khi disabled (busy) dùng aria-disabled="true" + class is-busy, không dùng thuộc tính disabled', () => {
    const html = renderToStaticMarkup(
      createElement(FacePad, { mode: 'strip', onFaceMove: vi.fn(), disabled: true }),
    );
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('is-busy');
    expect(html).not.toContain('disabled=""');
  });

  it('expectedToken render class expected, aria-current="step", dot và aria-live', () => {
    const html = renderToStaticMarkup(
      createElement(FacePad, { mode: 'strip', onFaceMove: vi.fn(), expectedToken: "R'" }),
    );
    expect(html).toContain('face-strip-tile face-r expected');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('face-strip-expected-dot');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Bước tiếp theo: R&#x27;");
    expect(html).not.toContain('Làm bước này');
  });

  it('createStripTapGuard: ngưỡng drag 10px, busy và chống double-fire 30ms', () => {
    const guard = createStripTapGuard();
    // Click bình thường
    guard.onPointerDown(100, 100);
    expect(guard.consumeClick(false, 1000, true)).toBe(true);

    // Move 4px <= 10px vẫn cho click
    guard.onPointerDown(100, 100);
    guard.onPointerMove(103, 102);
    expect(guard.consumeClick(false, 1100, true)).toBe(true);

    // Move 12px > 10px chặn click
    guard.onPointerDown(100, 100);
    guard.onPointerMove(112, 100);
    expect(guard.consumeClick(false, 1200, true)).toBe(false);

    // Busy chặn click
    guard.onPointerDown(100, 100);
    expect(guard.consumeClick(true, 1300, true)).toBe(false);

    // Double-fire < 30ms bị chặn, >= 30ms cho qua
    guard.onPointerDown(100, 100);
    expect(guard.consumeClick(false, 2000, true)).toBe(true);
    guard.onPointerDown(100, 100);
    expect(guard.consumeClick(false, 2015, true)).toBe(false);
    guard.onPointerDown(100, 100);
    expect(guard.consumeClick(false, 2035, true)).toBe(true);
  });
});
