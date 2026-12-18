import { useReducer } from 'react'
import type { QuizQuestion } from '../../shared/types'

/**
 * Trạng thái quiz: đáp án bé đã chọn cho từng câu (khóa theo id câu hỏi).
 * Tách `quizReducer` + `LessonQuizView` khỏi component dùng `useReducer` để
 * unit test chạy được trong môi trường node (không có DOM): test gọi trực
 * tiếp view với trạng thái do reducer sinh ra — đúng chuỗi trạng thái mà
 * `LessonQuiz` dùng khi bé bấm đáp án.
 */
export interface QuizState {
  readonly answers: Readonly<Record<string, number>>
}

export type QuizAction = {
  readonly type: 'select'
  readonly questionId: string
  readonly optionIndex: number
}

export const initialQuizState: QuizState = { answers: {} }

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  if (action.type !== 'select') return state
  if (state.answers[action.questionId] === action.optionIndex) return state
  return { answers: { ...state.answers, [action.questionId]: action.optionIndex } }
}

interface LessonQuizViewProps {
  quiz: readonly QuizQuestion[]
  state: QuizState
  onSelect: (questionId: string, optionIndex: number) => void
}

export function LessonQuizView({ quiz, state, onSelect }: LessonQuizViewProps) {
  const allAnswered =
    quiz.length > 0 && quiz.every((question) => typeof state.answers[question.id] === 'number')

  return (
    <section className="lesson-quiz" aria-label="Quiz bài học">
      <p className="eyebrow">Quiz bài học</p>
      <p className="muted lesson-quiz-score">
        Đúng {quiz.filter((q) => state.answers[q.id] === q.correctIndex).length}/{quiz.length} câu
      </p>

      {quiz.map((question, questionIndex) => {
        const chosenIndex = state.answers[question.id]
        const answered = typeof chosenIndex === 'number'
        const wrong = answered && chosenIndex !== question.correctIndex

        return (
          <div key={question.id} className="lesson-quiz-item">
            <div role="radiogroup" aria-label={question.question}>
              <p>
                <strong>
                  Câu {questionIndex + 1}. {question.question}
                </strong>
              </p>

              {question.options.map((option, optionIndex) => {
                const chosenHere = chosenIndex === optionIndex
                const correctHere = optionIndex === question.correctIndex
                // ✓/✗ ngay dưới nút bé đã chọn; nếu chọn sai thì đáp án đúng
                // cũng được đánh dấu ✓ để bé thấy luôn đáp án đúng.
                const mark = answered && chosenHere ? (correctHere ? '✓' : '✗') : null
                const tick = wrong && correctHere && !chosenHere ? '✓' : null
                const shownMark = mark ?? tick

                return (
                  <div key={optionIndex} className="lesson-quiz-option">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={answered ? chosenHere : false}
                      tabIndex={chosenHere || (!answered && optionIndex === 0) ? 0 : -1}
                      className={`button${chosenHere ? ' primary' : ''}`}
                      onClick={() => onSelect(question.id, optionIndex)}
                      onKeyDown={(event) => {
                        const total = question.options.length
                        let nextIndex: number | null = null
                        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
                          nextIndex = (optionIndex + 1) % total
                        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
                          nextIndex = (optionIndex - 1 + total) % total
                        } else if (event.key === 'Home') {
                          nextIndex = 0
                        } else if (event.key === 'End') {
                          nextIndex = total - 1
                        }
                        if (nextIndex === null) return
                        event.preventDefault()
                        const group = event.currentTarget.closest('[role="radiogroup"]')
                        const nextButton = group?.querySelectorAll('button')[nextIndex]
                        nextButton?.focus()
                        onSelect(question.id, nextIndex)
                      }}
                    >
                      {option}
                    </button>
                    {shownMark && (
                      <div
                        className="muted lesson-quiz-mark"
                        style={{ color: shownMark === '✓' ? 'var(--success-text)' : 'var(--error-text)' }}
                      >
                        {shownMark}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {wrong && <p className="tip-text">{question.explanation}</p>}
          </div>
        )
      })}

      {allAnswered && (
        <p className="tip-text" role="status">
          Hoàn thành quiz
        </p>
      )}
    </section>
  )
}

interface Props {
  quiz: readonly QuizQuestion[]
}

export default function LessonQuiz({ quiz }: Props) {
  const [state, dispatch] = useReducer(quizReducer, initialQuizState)

  return (
    <LessonQuizView
      quiz={quiz}
      state={state}
      onSelect={(questionId, optionIndex) => dispatch({ type: 'select', questionId, optionIndex })}
    />
  )
}
