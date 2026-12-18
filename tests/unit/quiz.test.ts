import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import LessonQuiz, {
  LessonQuizView,
  initialQuizState,
  quizReducer,
} from '../../src/components/LessonQuiz';
import type { QuizQuestion } from '../../shared/types';

// Môi trường test là node (không có DOM): render tĩnh bằng react-dom/server
// để soát markup, và duyệt cây element của LessonQuizView (view thuần mà
// LessonQuiz dùng) để bấm đáp án — gọi đúng handler mà trình duyệt gọi khi
// bé bấm, rồi chạy reducer để sinh trạng thái kế tiếp (giống useReducer thật).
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

function click(el: ReactElement<AnyProps>): void {
  const onClick = el.props.onClick as (() => void) | undefined;
  onClick?.();
}

// 2 câu giả; không dùng ' " & trong chuỗi để so khớp nguyên văn với markup
// đã escape của react-dom/server.
const QUIZ: readonly QuizQuestion[] = [
  {
    id: 'test-quiz-1',
    question: 'Viên nào có 3 màu?',
    options: ['Viên tâm', 'Viên cạnh', 'Viên góc'],
    correctIndex: 2,
    explanation: 'Đáp án đúng: Viên góc chạm 3 mặt nên có 3 màu.',
  },
  {
    id: 'test-quiz-2',
    question: 'Mặt nào đối diện mặt U?',
    options: ['Mặt D', 'Mặt F', 'Mặt B'],
    correctIndex: 0,
    explanation: 'Đáp án đúng: Mặt D nằm đối diện mặt U.',
  },
];

function radiosOf(state: ReturnType<typeof quizReducer>, onSelect = vi.fn()) {
  // Gọi view trực tiếp như hàm (không có hook bên trong) để lấy cây element
  // mà trình duyệt sẽ dựng — đúng cách tests/unit/facepad.test.ts làm.
  const tree = LessonQuizView({ quiz: QUIZ, state, onSelect });
  return {
    tree,
    onSelect,
    radios: collect(tree).filter((el) => el.props.role === 'radio'),
    groups: collect(tree).filter((el) => el.props.role === 'radiogroup'),
  };
}

describe('LessonQuiz render', () => {
  it('LessonQuiz mặc định: 2 câu radiogroup, 4 đáp án, chưa có ✓/✗/explanation', () => {
    const html = renderToStaticMarkup(createElement(LessonQuiz, { quiz: QUIZ }));
    expect(html).toContain('Viên nào có 3 màu?');
    expect(html).toContain('Mặt nào đối diện mặt U?');
    expect(html).toContain('Câu 1.');
    expect(html).toContain('Câu 2.');
    expect(html).toContain('Viên góc');
    expect(html).not.toContain('✓');
    expect(html).not.toContain('✗');
    expect(html).not.toContain(QUIZ[0].explanation);
    expect(html).not.toContain('Hoàn thành quiz');
  });

  it('mỗi câu là radiogroup có aria-label câu hỏi, mỗi đáp án là role=radio', () => {
    const { groups, radios } = radiosOf(initialQuizState);
    expect(groups).toHaveLength(2);
    expect(groups.map((group) => group.props['aria-label'])).toEqual(QUIZ.map((q) => q.question));
    expect(radios).toHaveLength(6); // 3 + 3 đáp án của 2 câu
    for (const radio of radios) {
      expect(radio.props['aria-checked']).toBe(false);
      expect(radio.props.type).toBe('button');
    }
  });

  it('chọn đáp án ĐÚNG: gọi onSelect đúng câu/đáp án, hiện ✓, chưa hiện explanation', () => {
    const { onSelect, radios } = radiosOf(initialQuizState);
    click(radios[QUIZ[0].correctIndex]);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(QUIZ[0].id, QUIZ[0].correctIndex);

    const answered = quizReducer(initialQuizState, {
      type: 'select',
      questionId: QUIZ[0].id,
      optionIndex: QUIZ[0].correctIndex,
    });
    const html = renderToStaticMarkup(
      createElement(LessonQuizView, { quiz: QUIZ, state: answered, onSelect }),
    );
    expect(html).toContain('✓');
    expect(html).not.toContain('✗');
    expect(html).not.toContain(QUIZ[0].explanation);
    expect(html).not.toContain('Hoàn thành quiz'); // câu 2 chưa trả lời
  });

  it('chọn đáp án SAI: hiện ✗ dưới nút, ✓ ở đáp án đúng, explanation hiện nguyên văn', () => {
    const wrongIndex = 1; // QUIZ[1].correctIndex = 0 → chọn F là sai
    const { onSelect, radios } = radiosOf(initialQuizState);
    click(radios[QUIZ[1].options.length + wrongIndex]);
    expect(onSelect).toHaveBeenCalledWith(QUIZ[1].id, wrongIndex);

    const answered = quizReducer(initialQuizState, {
      type: 'select',
      questionId: QUIZ[1].id,
      optionIndex: wrongIndex,
    });
    const html = renderToStaticMarkup(
      createElement(LessonQuizView, { quiz: QUIZ, state: answered, onSelect }),
    );
    expect(html).toContain('✗');
    expect(html).toContain('✓'); // đáp án đúng được gắn ✓ để bé so lại
    expect(html).toContain(QUIZ[1].explanation); // nguyên văn, không diễn giải lại
    expect(html).not.toContain('Hoàn thành quiz'); // câu 1 chưa trả lời
  });

  it('trả lời đủ 2 câu: hiện thông báo Hoàn thành quiz và aria-checked=true', () => {
    let state = quizReducer(initialQuizState, {
      type: 'select',
      questionId: QUIZ[0].id,
      optionIndex: QUIZ[0].correctIndex,
    });
    state = quizReducer(state, {
      type: 'select',
      questionId: QUIZ[1].id,
      optionIndex: QUIZ[1].correctIndex,
    });

    const { radios } = radiosOf(state);
    expect(radios.filter((radio) => radio.props['aria-checked'] === true)).toHaveLength(2);

    const html = renderToStaticMarkup(
      createElement(LessonQuizView, { quiz: QUIZ, state, onSelect: vi.fn() }),
    );
    expect(html).toContain('Hoàn thành quiz');
    expect(html).toContain('✓');
    expect(html).not.toContain('✗');
    expect(html).not.toContain(QUIZ[0].explanation);
    expect(html).not.toContain(QUIZ[1].explanation);
  });

  it('bấm nhầm thì chọn lại được: đáp án mới ghi đè đáp án cũ', () => {
    const first = quizReducer(initialQuizState, {
      type: 'select',
      questionId: QUIZ[0].id,
      optionIndex: 0,
    });
    expect(first.answers[QUIZ[0].id]).toBe(0);
    const second = quizReducer(first, {
      type: 'select',
      questionId: QUIZ[0].id,
      optionIndex: QUIZ[0].correctIndex,
    });
    expect(second.answers[QUIZ[0].id]).toBe(QUIZ[0].correctIndex);
    expect(quizReducer(initialQuizState, { type: 'noop' } as never)).toEqual(initialQuizState);
  });
});
