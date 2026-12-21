/**
 * shared/types.ts
 *
 * Kiểu dữ liệu dùng chung cho frontend (React/Three.js), backend (Node/SQLite)
 * và unit test. File này KHÔNG được import DOM, Three.js hay bất kỳ thư viện
 * runtime nào — chỉ TypeScript thuần.
 */
export const LEARN_BUTTON_KEYS = [
    'prev',
    'next',
    'play',
    'reset',
    'random',
    'faceLabels',
    'speed',
    'glossary',
];
export const DEFAULT_LEARN_UI_PREFS = {
    panelPlacement: 'inside',
    notationPlacement: 'inside',
    leftCollapsed: false,
    visibleButtons: {
        prev: true,
        next: true,
        play: true,
        reset: true,
        random: true,
        faceLabels: true,
        speed: true,
        glossary: true,
    },
};
function isPlainRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
/**
 * Kiểm tra schema cho `learn_ui_prefs` trước khi ghi vào SQLite.
 * Chặn ẩn đồng thời cả nút Lùi và nút Tiến (anti-lockout).
 */
export function validateLearnUiPrefs(value) {
    if (!isPlainRecord(value)) {
        return 'learn_ui_prefs phải là object.';
    }
    if (value.panelPlacement !== 'inside' && value.panelPlacement !== 'outside') {
        return 'panelPlacement phải là "inside" hoặc "outside".';
    }
    if (value.notationPlacement !== 'inside' && value.notationPlacement !== 'outside') {
        return 'notationPlacement phải là "inside" hoặc "outside".';
    }
    if (typeof value.leftCollapsed !== 'boolean') {
        return 'leftCollapsed phải là true/false.';
    }
    if (!isPlainRecord(value.visibleButtons)) {
        return 'visibleButtons phải là object.';
    }
    for (const key of LEARN_BUTTON_KEYS) {
        if (typeof value.visibleButtons[key] !== 'boolean') {
            return `visibleButtons.${key} phải là true/false.`;
        }
    }
    if (value.visibleButtons.prev === false && value.visibleButtons.next === false) {
        return 'Không thể ẩn cùng lúc cả nút Lùi và nút Tiến.';
    }
    return null;
}
/** Chuẩn hoá `learn_ui_prefs` an toàn, giữ mặc định và bảo đảm không khoá cả Lùi lẫn Tiến. */
export function normalizeLearnUiPrefs(value) {
    if (!isPlainRecord(value))
        return DEFAULT_LEARN_UI_PREFS;
    const panelPlacement = value.panelPlacement === 'outside' ? 'outside' : 'inside';
    const notationPlacement = value.notationPlacement === 'outside' ? 'outside' : 'inside';
    const leftCollapsed = typeof value.leftCollapsed === 'boolean'
        ? value.leftCollapsed
        : DEFAULT_LEARN_UI_PREFS.leftCollapsed;
    const rawButtons = isPlainRecord(value.visibleButtons) ? value.visibleButtons : {};
    const visibleButtons = {
        ...DEFAULT_LEARN_UI_PREFS.visibleButtons,
    };
    for (const key of LEARN_BUTTON_KEYS) {
        if (typeof rawButtons[key] === 'boolean') {
            visibleButtons[key] = rawButtons[key];
        }
    }
    if (!visibleButtons.prev && !visibleButtons.next) {
        visibleButtons.next = true;
    }
    return {
        panelPlacement,
        notationPlacement,
        leftCollapsed,
        visibleButtons,
    };
}
