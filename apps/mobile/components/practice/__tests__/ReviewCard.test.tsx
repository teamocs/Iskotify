import React from 'react'
import fs from 'fs'
import path from 'path'
import { render, screen } from '@testing-library/react-native'
import { ReviewCard } from '../ReviewCard'

const OPTIONS = ['Manila', 'Cebu', 'Davao', 'Makati']

describe('ReviewCard', () => {
  it('renders the question stem with its 1-based index', () => {
    render(
      <ReviewCard
        index={3}
        questionText="Capital of the Philippines?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="Manila is the capital."
      />,
    )
    expect(screen.getByText('Q3. Capital of the Philippines?')).toBeTruthy()
  })

  it('renders all four options', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={undefined}
        explanation="exp"
      />,
    )
    for (const o of OPTIONS) expect(screen.getByText(o)).toBeTruthy()
  })

  it('shows the correct-answer rationale under a "Why {letter} is correct" label', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={1}
        selectedIndex={0}
        explanation="Cebu is the correct answer because..."
      />,
    )
    expect(screen.getByText('Why B is correct')).toBeTruthy()
    expect(screen.getByText('Cebu is the correct answer because...')).toBeTruthy()
  })

  it('does not render the correct-answer rationale block when explanation is empty', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation=""
      />,
    )
    expect(screen.queryByText(/Why .* is correct/)).toBeNull()
  })

  it('renders per-option "why it\'s wrong" rows only for options that have them', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={1}
        explanation="exp"
        optionExplanations={[null, 'Cebu is a city, not the capital.', null, null]}
      />,
    )
    expect(screen.getByText('Why the others are wrong')).toBeTruthy()
    expect(screen.getByText(/Cebu is a city, not the capital\./)).toBeTruthy()
  })

  it('omits the "why it\'s wrong" block entirely when optionExplanations is absent or all-empty', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={1}
        explanation="exp"
      />,
    )
    expect(screen.queryByText('Why the others are wrong')).toBeNull()

    render(
      <ReviewCard
        index={2}
        questionText="Q2?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={1}
        explanation="exp"
        optionExplanations={[null, null, null, null]}
      />,
    )
    expect(screen.queryByText('Why the others are wrong')).toBeNull()
  })

  it('renders the strategy tip chip only when present', () => {
    const { rerender } = render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="exp"
        strategyTip="Eliminate obviously wrong answers first."
      />,
    )
    expect(screen.getByLabelText('Strategy tip: Eliminate obviously wrong answers first.')).toBeTruthy()

    rerender(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="exp"
      />,
    )
    expect(screen.queryByLabelText(/^Strategy tip/)).toBeNull()
  })

  it('caps question and explanation text font scaling (maxFontSizeMultiplier)', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="exp"
      />,
    )
    const qNode = screen.getByText('Q1. Q?')
    expect(qNode.props.maxFontSizeMultiplier).toBeGreaterThan(0)
    expect(qNode.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.8)
    const expNode = screen.getByText('exp')
    expect(expNode.props.maxFontSizeMultiplier).toBeGreaterThan(0)
    expect(expNode.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.8)
  })

  it('marks the correct option and the selected wrong option distinctly', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={2}
        explanation="exp"
      />,
    )
    // iOS redesign P4: state in words (plus a drawn check / cross), never colour alone.
    expect(screen.getByText('Correct')).toBeTruthy()
    expect(screen.getByText('Your answer')).toBeTruthy()
    expect(screen.getAllByTestId('animated-check', { includeHiddenElements: true })).toHaveLength(1)
    // Kind wrong-answer copy.
    expect(screen.getByText('Not quite. The answer is A. Here’s why…')).toBeTruthy()
  })

  it('renders no marks at all when unanswered (selectedIndex undefined) besides the correct check', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={undefined}
        explanation="exp"
      />,
    )
    expect(screen.getByText('Correct')).toBeTruthy()
    expect(screen.queryByText('Your answer')).toBeNull()
    expect(screen.getByText('Skipped. The answer is A.')).toBeTruthy()
  })

  // Finding 3 (Important, reviewed): cardOk/cardBad/optRowCorrect/optRowWrong/
  // tipChip border colors were hardcoded dark-theme rgba() literals while
  // their backgrounds correctly used theme tokens (t.successSurface/
  // t.dangerSurface/t.warningSurface) — a visible border/background mismatch
  // in light mode, and a violation of the branch's "no hardcoded colors"
  // constraint. This asserts directly on the source: no leftover rgba()
  // literals, and the borders use the theme tokens that exist in both
  // theme/tokens.ts palettes (t.success/t.danger/t.warning).
  it('uses theme tokens (not hardcoded rgba literals) for status borders', () => {
    const src = ['../ReviewCard.tsx', '../AnswerExplanation.tsx']
      .map(f => fs.readFileSync(path.resolve(__dirname, f), 'utf8')).join('\n')
    expect(src).not.toMatch(/rgba\(74,\s*222,\s*128/)   // old hardcoded dark-mode success
    expect(src).not.toMatch(/rgba\(248,\s*113,\s*113/)  // old hardcoded dark-mode danger
    expect(src).not.toMatch(/rgba\(251,\s*191,\s*36/)   // old hardcoded dark-mode warning
    // The card stays neutral; the choice rows carry the state on the status tokens.
    expect(src).not.toMatch(/rgba\(/)
    expect(src).toContain('borderColor: isCorrect ? t.successBorder : isWrongPick ? t.dangerBorder')
    expect(src).toContain('backgroundColor: isCorrect ? t.successSurface : isWrongPick ? t.dangerSurface')
    expect(src).toContain('borderColor: t.warningBorder')
  })

  it('renders the question figure below the stem when imageUrl is given', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="exp"
        imageUrl="https://example.com/circuit.png"
        imageAlt="Series circuit"
      />,
    )
    expect(screen.getByLabelText('Series circuit')).toBeTruthy()
  })

  // Some imported questions carry only 3 options (blank 4th option dropped by
  // the CSV importer / projected as-is from a 3-option upcat_questions row).
  // ReviewCard must render exactly as many rows as given — no crash, no
  // phantom 4th "D" row.
  it('renders exactly 3 option rows for a 3-option question, with no crash and no D row', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={['Manila', 'Cebu', 'Davao']}
        correctIndex={2}
        selectedIndex={0}
        explanation="Davao is correct."
      />,
    )
    expect(screen.getByText('Manila')).toBeTruthy()
    expect(screen.getByText('Cebu')).toBeTruthy()
    expect(screen.getByText('Davao')).toBeTruthy()
    expect(screen.getByText('C')).toBeTruthy()
    expect(screen.queryByText('D')).toBeNull()
  })

  it('renders no figure when imageUrl is absent', () => {
    render(
      <ReviewCard
        index={1}
        questionText="Q?"
        options={OPTIONS}
        correctIndex={0}
        selectedIndex={0}
        explanation="exp"
      />,
    )
    expect(screen.queryByLabelText('Question figure')).toBeNull()
  })
})

describe('ReviewCard AI-assisted caption', () => {
  const base = { index: 1, questionText: 'Q?', options: OPTIONS, correctIndex: 0, selectedIndex: 0, explanation: 'exp' }

  it('discloses AI-written content when the question came from the AI pipeline', () => {
    render(<ReviewCard {...base} aiAssisted />)
    expect(screen.getByText('AI-assisted: the answer choices or explanation were written with AI and reviewed by our team.')).toBeTruthy()
  })

  it('shows no caption for human-written questions', () => {
    render(<ReviewCard {...base} />)
    expect(screen.queryByText(/AI-assisted/)).toBeNull()
  })
})
