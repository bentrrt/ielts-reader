import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { getPassage, type PassageDetail as PassageDetailType } from '../api/passages';
import type { AuthUser } from '../api/auth';

interface Props {
  token: string;
  user: AuthUser;
  passageId: string;
  onBack: () => void;
  onAddQuestion: (passageId: string) => void;
  onStartAttempt: (passageId: string) => void;
}

export default function PassageDetail({ token, user, passageId, onBack, onAddQuestion, onStartAttempt }: Props) {
  const [passage, setPassage] = useState<PassageDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openQ, setOpenQ] = useState<number | null>(null);

  useEffect(() => {
    getPassage(passageId, token)
      .then(setPassage)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token, passageId]);

  if (loading) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Loading passage…</p></div>;
  if (error) return <div className="detail-shell"><p className="error-text" style={{ padding: 24 }}>{error}</p></div>;
  if (!passage) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Passage not found.</p></div>;

  function toggleQ(i: number) {
    setOpenQ((prev) => (prev === i ? null : i));
  }

  const totalQuestions = passage.question_blocks.reduce((a, b) => a + b.questions.length, 0);

  const allQuestions = passage.question_blocks.flatMap((block) =>
    block.questions.map((q) => ({
      ...q,
      block_order: block.block_order,
      type_name: block.question_types.name,
      search_category: block.question_types.search_category,
      block_id: block.block_id,
    }))
  );

  return (
    <div className="detail-shell">
      <div className="passage-strip">
        <span className="passage-strip__label">Reading</span>
        <span className="passage-strip__badge">{passage.title}</span>
        <span className="muted" style={{ fontSize: 13 }}>{passage.source || ''}</span>
        <div style={{ flex: 1 }} />
        {user.role === 'student' && (
          <button className="primary" onClick={() => onStartAttempt(passageId)}>
            Start Attempt
          </button>
        )}
      </div>

      <div className="split-body">
        {/* Left: Reading Passage */}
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

        {/* Right: Questions */}
        <div className="split-pane split-pane--right scrollable">
          {/* Question Navigator */}
          <div className="q-nav" style={{ marginBottom: 10 }}>
            <div className="q-nav__header">
              <span className="q-nav__label">Questions</span>
              <span className="q-nav__status">0 of {totalQuestions} answered</span>
            </div>
            <div className="q-nav__buttons">
              {allQuestions.map((q, i) => (
                <button
                  key={q.question_id}
                  className={`q-nav__btn${openQ === i ? ' q-nav__btn--open' : ''}`}
                  onClick={() => toggleQ(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="q-nav__progress-track">
              <div className="q-nav__progress-fill" style={{ width: '0%' }} />
            </div>
          </div>

          {/* Accordion Question Blocks */}
          {allQuestions.map((q, i) => {
            const isOpen = openQ === i;
            return (
              <div key={q.question_id} className={`q-block${isOpen ? ' q-block--open' : ''}`}>
                <button className="q-block__trigger" onClick={() => toggleQ(i)}>
                  <span className="q-block__num">{i + 1}</span>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <span className="q-block__type">{q.type_name} · Block {q.block_order}</span>
                    <p className="q-block__text">{q.question_text}</p>
                  </div>
                  <span className="q-block__chevron">
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </span>
                </button>

                {isOpen && (
                  <div className="q-block__body">
                    <p className="q-block__answer">Answer: {q.correct_answer}</p>
                    {q.question_evidence.length > 0 && (
                      <p className="q-block__evidence">
                        Evidence: P{q.question_evidence.map((e) => e.paragraphs.paragraph_number).join(', P')}
                      </p>
                    )}
                    {q.question_acceptable_answers.length > 0 && (
                      <p className="q-block__acc">
                        Also accepts: {q.question_acceptable_answers.map((a) => a.acceptable_text).join('; ')}
                      </p>
                    )}
                    {user.role === 'admin' && (
                      <div className="q-block__actions">
                        <button className="secondary sm" onClick={() => onAddQuestion(passageId)}>
                          + Add Question to Block {q.block_order}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {totalQuestions === 0 && (
            <div style={{ padding: 16, textAlign: 'center' }}>
              <p className="muted">No questions yet.</p>
              {user.role === 'admin' && (
                <button className="primary sm" style={{ marginTop: 8 }} onClick={() => onAddQuestion(passageId)}>
                  + Add First Question
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
