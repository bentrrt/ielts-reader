import { useState, useEffect, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2, Circle, Clock } from 'lucide-react';
import { getPassage, type PassageDetail } from '../api/passages';
import { getAttempt, submitCycle, type AttemptState, type AttemptBlock, type AttemptQuestion, type CycleResult } from '../api/attempts';
import type { AuthUser } from '../api/auth';

interface Props {
  token: string;
  user: AuthUser;
  passageId: string;
  attemptId: string;
  onBack: () => void;
}

type FeedbackMap = Record<string, boolean>;
type AnswerMap = Record<string, string>;

export default function AttemptView({ token, user, passageId, attemptId, onBack }: Props) {
  const [passage, setPassage] = useState<PassageDetail | null>(null);
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [openQ, setOpenQ] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [feedback, setFeedback] = useState<FeedbackMap>({});
  const [submittingBlock, setSubmittingBlock] = useState<string | null>(null);

  function reload() {
    getAttempt(attemptId, token).then(setAttempt).catch(() => {});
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

  function allQuestions(): (AttemptQuestion & { block_id: string; block_order: number; type_name: string; attempt_block_id: string })[] {
    return attempt!.blocks.flatMap((b, bi) =>
      b.questions.map((q) => ({ ...q, block_id: b.block_id, block_order: bi + 1, type_name: b.question_type.name, attempt_block_id: b.attempt_block_id }))
    );
  }

  const flatQuestions = allQuestions();
  const totalQ = flatQuestions.length;

  function getBlockForQuestion(questionId: string): AttemptBlock | undefined {
    return attempt?.blocks.find((b) => b.questions.some((q) => q.question_id === questionId));
  }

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
      const result: CycleResult = await submitCycle(token, attemptId, block.block_id, cycleAnswers, 0);
      const fb: FeedbackMap = { ...feedback };
      for (const f of result.feedback) fb[f.question_id] = f.is_correct;
      setFeedback(fb);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed');
    } finally {
      setSubmittingBlock(null);
    }
  }

  const totalAnswered = Object.keys(answers).length;
  const totalResolved = flatQuestions.filter((q) => q.resolved).length;

  const readingPane = (
    <div className="split-pane split-pane--left scrollable">
      <span className="reading-pane__eyebrow">Reading Passage</span>
      <h1 className="reading-pane__title">{passage.title}</h1>
      {passage.paragraphs.map((para) => (
        <p key={para.paragraph_id} className="reading-pane__para">
          <span className="para-mark-r">{para.paragraph_number}</span>
          {para.content}
        </p>
      ))}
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
        const canSubmit = unresolved.length > 0 && submittingBlock !== block.block_id && blockCleared === false;

        return (
          <div key={block.block_id} style={{ marginBottom: 12 }}>
            <div className="qb-section-head">
              <span className="q-block__type">Block {bi + 1}: {block.question_type.name} · {block.question_type.search_category}</span>
              <span className="muted" style={{ fontSize: 12 }}>
                <Clock size={11} style={{ display: 'inline', marginRight: 4 }} />
                Cycle {block.cycle_count}{blockCleared ? ' · Cleared' : ''}
              </span>
            </div>

            {block.questions.map((q, qi) => {
              const globalIdx = flatQuestions.findIndex((fq) => fq.question_id === q.question_id);
              const isOpen = openQ === globalIdx;
              const userAnswer = answers[q.question_id] || '';
              const hasFeedback = q.question_id in feedback;
              const isCorrect = feedback[q.question_id];

              return (
                <div key={q.question_id} className={`q-block${isOpen ? ' q-block--open' : ''}`}>
                  <button className="q-block__trigger" onClick={() => setOpenQ((prev) => (prev === globalIdx ? null : globalIdx))}>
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
                              <p className="q-block__feedback-verdict">
                                {isCorrect ? 'Correct' : 'Incorrect'}
                              </p>
                            </div>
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
        <span className="muted" style={{ fontSize: 12 }}>{totalResolved}/{totalQ} resolved · Status: {attempt.status}</span>
      </div>
      <div className="split-body">
        {readingPane}
        {questionsPane}
      </div>
    </div>
  );
}
