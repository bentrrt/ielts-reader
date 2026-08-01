import { useState, useEffect, useRef, type FormEvent } from 'react';
import Highlighter from 'react-highlight-words';
import { ChevronDown, ChevronUp, CheckCircle2, Circle, Lightbulb, Eye } from 'lucide-react';
import { getPassage, type PassageDetail } from '../api/passages';
import { getAttempt, submitCycle, type AttemptState, type AttemptBlock, type AttemptQuestion, type CycleResult } from '../api/attempts';
import { getLevel1Hint, getLevel2Hint } from '../api/hints';
import type { AuthUser } from '../api/auth';

interface Props {
  token: string;
  user: AuthUser;
  passageId: string;
  attemptId: string;
  onBack: () => void;
  onTick: (elapsed: number) => void;
}

type FeedbackMap = Record<string, boolean>;
type AnswerMap = Record<string, string>;

interface BlockHintState {
  l1Unlocked: boolean;
  l1Text: string | null;
  l1Shown: boolean;
  l2Unlocked: Set<string>;
}

export default function AttemptView({ token, user, passageId, attemptId, onBack, onTick }: Props) {
  const [passage, setPassage] = useState<PassageDetail | null>(null);
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [openQ, setOpenQ] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [feedback, setFeedback] = useState<FeedbackMap>({});
  const [submittingBlock, setSubmittingBlock] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState<string | null>(null);
  const [highlightParas, setHighlightParas] = useState<Set<string>>(new Set());

  const [blockHints, setBlockHints] = useState<Record<string, BlockHintState>>({});
  const [blockCooldowns, setBlockCooldowns] = useState<Record<string, number>>({});

  const elapsedRef = useRef(0);
  const [elapsedDisplay, setElapsedDisplay] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => { elapsedRef.current += 1; setElapsedDisplay((p) => p + 1); onTick(elapsedRef.current); }, 1000);
    return () => clearInterval(timer);
  }, [onTick]);

  function reload() {
    getAttempt(attemptId, token).then(setAttempt).catch(() => {});
  }

  function updateBlockHints(blockId: string, updates: Partial<BlockHintState>) {
    setBlockHints((prev) => {
      const existing = prev[blockId] || { l1Unlocked: false, l1Text: null, l1Shown: false, l2Unlocked: new Set<string>() };
      const merged: BlockHintState = { ...existing };
      if (updates.l1Unlocked !== undefined) merged.l1Unlocked = updates.l1Unlocked;
      if (updates.l1Text !== undefined) merged.l1Text = updates.l1Text;
      if (updates.l1Shown !== undefined) merged.l1Shown = updates.l1Shown;
      if (updates.l2Unlocked !== undefined) merged.l2Unlocked = updates.l2Unlocked;
      return { ...prev, [blockId]: merged };
    });
  }

  useEffect(() => {
    Promise.all([getPassage(passageId, token), getAttempt(attemptId, token)])
      .then(([p, a]) => {
        setPassage(p);
        setAttempt(a);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token, passageId, attemptId]);

  if (loading) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Loading…</p></div>;
  if (error) return <div className="detail-shell"><p className="error-text" style={{ padding: 24 }}>{error}</p></div>;
  if (!passage || !attempt) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Not found.</p></div>;

  function allQuestions() {
    return attempt!.blocks.flatMap((b, bi) =>
      b.questions.map((q) => ({ ...q, block_id: b.block_id, block_order: bi + 1, type_name: b.question_type.name, attempt_block_id: b.attempt_block_id }))
    );
  }

  const flatQuestions = allQuestions();
  const totalQ = flatQuestions.length;
  const totalResolved = flatQuestions.filter((q) => q.resolved).length;

  async function handleSubmitBlock(block: AttemptBlock, e: FormEvent) {
    e.preventDefault();
    const unresolved = block.questions.filter((q) => !q.resolved);
    if (unresolved.length === 0) return;

    const cycleAnswers = unresolved.map((q) => ({
      question_id: q.question_id,
      submitted_answer: answers[q.question_id] || '',
    }));

    setSubmittingBlock(block.block_id);
    try {
      const result: CycleResult = await submitCycle(token, attemptId, block.block_id, cycleAnswers, elapsedRef.current);
      const fb: FeedbackMap = { ...feedback };
      for (const f of result.feedback) fb[f.question_id] = f.is_correct;
      setFeedback(fb);

      updateBlockHints(block.block_id, {
        l1Unlocked: result.level_1_hint.unlocked,
        l2Unlocked: new Set(result.level_2_hints.filter((h) => h.unlocked).map((h) => h.question_id)),
      });

      setBlockCooldowns((prev) => ({ ...prev, [block.block_id]: elapsedRef.current + 30 }));

      if (result.feedback.some((f) => f.is_correct)) setHighlightParas(new Set());

      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed');
    } finally {
      setSubmittingBlock(null);
    }
  }

  async function handleShowL1(block: AttemptBlock) {
    const bh = blockHints[block.block_id];
    if (!bh) return;

    if (!bh.l1Text) {
      setHintLoading(`${block.block_id}:l1`);
      try {
        const hint = await getLevel1Hint(token, attemptId, block.block_id);
        updateBlockHints(block.block_id, { l1Text: hint.text, l1Shown: true });
      } catch { /* gated — silently fail */ }
      finally { setHintLoading(null); }
    } else {
      updateBlockHints(block.block_id, { l1Shown: !bh.l1Shown });
    }
  }

  async function handleShowL2(block: AttemptBlock, questionId: string) {
    setHintLoading(`${block.block_id}:${questionId}`);
    try {
      const hint = await getLevel2Hint(token, attemptId, block.block_id, questionId);
      const newIds = hint.paragraphs.map((p) => p.paragraph_id);
      setHighlightParas((prev) => {
        const next = new Set(prev);
        const allPresent = newIds.every((id) => next.has(id));
        if (allPresent) {
          for (const id of newIds) next.delete(id);
        } else {
          for (const id of newIds) next.add(id);
        }
        return next;
      });
    } catch { /* gated */ }
    finally { setHintLoading(null); }
  }

  const readingPane = (
    <div className="split-pane split-pane--left scrollable">
      <span className="reading-pane__eyebrow">Reading Passage</span>
      <h1 className="reading-pane__title">{passage.title}</h1>
      {passage.paragraphs.map((para) => {
        const isHighlighted = highlightParas.has(para.paragraph_id);
        const content = (
          <span>
            <span className="para-mark-r">{para.paragraph_number}</span>
            {isHighlighted ? (
              <Highlighter
                searchWords={[para.content]}
                textToHighlight={para.content}
                highlightTag="mark"
                highlightClassName="para-highlight"
                caseSensitive
              />
            ) : (
              para.content
            )}
          </span>
        );
        return (
          <p key={para.paragraph_id} className="reading-pane__para">
            {content}
          </p>
        );
      })}
    </div>
  );

  const questionsPane = (
    <div className="split-pane split-pane--right scrollable">
      <div className="q-nav" style={{ marginBottom: 10 }}>
        <div className="q-nav__header">
          <span className="q-nav__label">Questions</span>
          <span className="q-nav__status">{totalResolved} of {totalQ} resolved</span>
        </div>
        <div className="q-nav__buttons">
          {flatQuestions.map((q, i) => (
            <button
              key={q.question_id}
              className={`q-nav__btn${openQ === i ? ' q-nav__btn--open' : ''}${q.resolved ? ' q-nav__btn--correct' : ''}`}
              onClick={() => setOpenQ((prev) => (prev === i ? null : i))}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="q-nav__progress-track">
          <div className="q-nav__progress-fill" style={{ width: `${totalQ > 0 ? (totalResolved / totalQ) * 100 : 0}%` }} />
        </div>
      </div>

      {attempt.blocks.map((block, bi) => {
        const blockCleared = block.cleared_at != null;
        const unresolved = block.questions.filter((q) => !q.resolved);
        const minElapsed = (block.cycle_count + 1) * 30;
        const cooldownUntil = blockCooldowns[block.block_id] ?? 0;
        const elapsedOk = elapsedDisplay >= minElapsed && elapsedDisplay >= cooldownUntil;
        const canSubmit = unresolved.length > 0 && submittingBlock !== block.block_id && !blockCleared && elapsedOk;
        const bh = blockHints[block.block_id];

        return (
          <div key={block.block_id} style={{ marginBottom: 12 }}>
            <div className="qb-section-head">
              <span className="q-block__type">Block {bi + 1}: {block.question_type.name}</span>
              <span className="muted" style={{ fontSize: 12 }}>Cycle {block.cycle_count}{blockCleared ? ' · Cleared' : ''}</span>
            </div>

            {/* L1 Hint Banner */}
            {bh?.l1Unlocked && (
              <div className="hint-banner">
                <button className="hint-banner__toggle" onClick={() => handleShowL1(block)} disabled={hintLoading === `${block.block_id}:l1`}>
                  <Lightbulb size={16} />
                  <span>Level 1 Strategy Hint</span>
                  {hintLoading === `${block.block_id}:l1` ? (
                    <span className="muted" style={{ fontSize: 12 }}>Loading…</span>
                  ) : (
                    <span className="muted" style={{ fontSize: 12 }}>{bh.l1Shown ? '(shown)' : '(click to reveal)'}</span>
                  )}
                </button>
                {bh.l1Shown && bh.l1Text && (
                  <div className="hint-banner__body">
                    <p>{bh.l1Text}</p>
                  </div>
                )}
              </div>
            )}

            {block.questions.map((q, qi) => {
              const globalIdx = flatQuestions.findIndex((fq) => fq.question_id === q.question_id);
              const isOpen = openQ === globalIdx;
              const userAnswer = answers[q.question_id] || '';
              const hasFeedback = q.question_id in feedback;
              const isCorrect = feedback[q.question_id];
              const l2Ready = bh?.l2Unlocked?.has(q.question_id) ?? false;

              return (
                <div key={q.question_id} className={`q-block${isOpen ? ' q-block--open' : ''}`}>
                  <button className="q-block__trigger" onClick={() => setOpenQ((prev) => (prev === globalIdx ? null : globalIdx))} disabled={q.resolved}>
                    <span className="q-block__num">{globalIdx + 1}</span>
                    <div style={{ flex: 1, textAlign: 'left' }}>
                      <span className="q-block__type">{q.question_type || block.question_type.name}</span>
                      <p className="q-block__text">{q.question_text}</p>
                    </div>
                    <div className="q-block__icons" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {q.resolved && <span className="q-block__status-icon--correct"><CheckCircle2 size={16} /></span>}
                      {hasFeedback && !isCorrect && !q.resolved && <span className="q-block__status-icon--wrong"><Circle size={16} /></span>}
                      <span className="q-block__chevron">
                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="q-block__body">
                      {q.resolved ? (
                        <div className="q-block__feedback q-block__feedback--correct">
                          <p className="q-block__feedback-verdict">Correct</p>
                        </div>
                      ) : (
                        <>
                          <input
                            className="q-block__input"
                            type="text"
                            placeholder="Type your answer…"
                            value={userAnswer}
                            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.question_id]: e.target.value }))}
                            disabled={blockCleared}
                          />
                          {hasFeedback && (
                            <div className={`q-block__feedback ${isCorrect ? 'q-block__feedback--correct' : 'q-block__feedback--wrong'}`}>
                              <p className="q-block__feedback-verdict">{isCorrect ? 'Correct' : 'Incorrect'}</p>
                            </div>
                          )}

                          {/* L2 Hint Button */}
                          {l2Ready && (
                            <button
                              className="hint-btn"
                              style={{ marginTop: 8 }}
                              onClick={() => handleShowL2(block, q.question_id)}
                              disabled={hintLoading === `${block.block_id}:${q.question_id}`}
                            >
                              <Eye size={14} />
                              {hintLoading === `${block.block_id}:${q.question_id}` ? 'Highlighting…' : 'Show Evidence (Level 2)'}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {canSubmit && (
              <button
                className="primary sm"
                style={{ marginTop: 8, width: '100%' }}
                onClick={(e) => handleSubmitBlock(block, e as unknown as FormEvent)}
                disabled={submittingBlock === block.block_id}
              >
                {submittingBlock === block.block_id ? 'Submitting…' : `Submit Cycle ${block.cycle_count + 1} (${unresolved.length} unresolved)`}
              </button>
            )}

            {blockCleared && (
              <div className="q-block__feedback q-block__feedback--correct" style={{ marginTop: 8, padding: '10px 14px' }}>
                <p className="q-block__feedback-verdict">Block cleared — all questions answered correctly.</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="detail-shell">
      <div className="passage-strip">
        <span className="passage-strip__label">Attempt</span>
        <span className="passage-strip__badge">{passage.title}</span>
        <span className="muted" style={{ fontSize: 12, flex: 1, textAlign: 'right' }}>
          {totalResolved}/{totalQ} resolved · {attempt.status}
        </span>
      </div>
      <div className="split-body">
        {readingPane}
        {questionsPane}
      </div>
    </div>
  );
}
