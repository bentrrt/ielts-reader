import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import { getPassage, updatePassage, deletePassage, type PassageDetail as PassageDetailType, type Paragraph } from '../api/passages';
import { deleteQuestion } from '../api/questions';
import type { AuthUser } from '../api/auth';

interface ParaInput { id: number; paragraph_number: number; content: string }
let paraIdSeq = 0;

interface Props {
  token: string;
  user: AuthUser;
  passageId: string;
  onBack: () => void;
  onAddQuestion: (passageId: string) => void;
  onEditQuestion: (passageId: string, questionId: string) => void;
  onStartAttempt: (passageId: string) => void;
}

export default function PassageDetail({ token, user, passageId, onBack, onAddQuestion, onEditQuestion, onStartAttempt }: Props) {
  const [passage, setPassage] = useState<PassageDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openQ, setOpenQ] = useState<number | null>(null);

  const [editPassage, setEditPassage] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSource, setEditSource] = useState('');
  const [editParas, setEditParas] = useState<ParaInput[]>([]);
  const [savingPassage, setSavingPassage] = useState(false);

  useEffect(() => {
    getPassage(passageId, token)
      .then((p) => { setPassage(p); setError(''); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token, passageId]);

  if (loading) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Loading…</p></div>;
  if (error) return <div className="detail-shell"><p className="error-text" style={{ padding: 24 }}>{error}</p></div>;
  if (!passage) return <div className="detail-shell"><p className="muted" style={{ padding: 24 }}>Not found.</p></div>;

  function toggleQ(i: number) { setOpenQ((prev) => (prev === i ? null : i)); }
  const totalQuestions = passage.question_blocks.reduce((a, b) => a + b.questions.length, 0);
  const allQuestions = passage.question_blocks.flatMap((block) =>
    block.questions.map((q) => ({ ...q, block_order: block.block_order, type_name: block.question_types.name, block_id: block.block_id }))
  );

  function startEdit() {
    setEditTitle(passage!.title);
    setEditSource(passage!.source || '');
    setEditParas(passage!.paragraphs.map((p) => ({ id: paraIdSeq++, paragraph_number: p.paragraph_number, content: p.content })));
    setEditPassage(true);
  }

  function addPara() {
    setEditParas((prev) => [...prev, { id: paraIdSeq++, paragraph_number: prev.length + 1, content: '' }]);
  }

  function removePara(id: number) {
    setEditParas((prev) => {
      const f = prev.filter((p) => p.id !== id);
      return f.map((p, i) => ({ ...p, paragraph_number: i + 1 }));
    });
  }

  function updatePara(id: number, content: string) {
    setEditParas((prev) => prev.map((p) => (p.id === id ? { ...p, content } : p)));
  }

  async function handleSavePassage() {
    if (!editTitle.trim()) return;
    const filled = editParas.filter((p) => p.content.trim());
    if (filled.length === 0) return;
    setSavingPassage(true);
    try {
      await updatePassage(token, passageId, {
        title: editTitle.trim(),
        source: editSource.trim() || undefined,
        paragraphs: filled.map((p) => ({ paragraph_number: p.paragraph_number, content: p.content.trim() })),
      });
      setEditPassage(false);
      refresh();
    } catch { } finally { setSavingPassage(false); }
  }

  function refresh() {
    getPassage(passageId, token).then((p) => { setPassage(p); setError(''); }).catch(() => {});
  }

  async function handleDeletePassage() {
    if (!confirm('Delete this passage and all its questions?')) return;
    try { await deletePassage(token, passageId); onBack(); } catch { }
  }

  async function handleDeleteQuestion(qid: string) {
    if (!confirm('Delete this question?')) return;
    try { await deleteQuestion(token, qid); refresh(); } catch { }
  }

  return (
    <div className="detail-shell">
      <div className="passage-strip">
        <span className="passage-strip__label">Reading</span>
        {editPassage ? (
          <div style={{ flex: 1, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} style={{ flex: 1, minWidth: 200 }} placeholder="Title" />
            <input value={editSource} onChange={(e) => setEditSource(e.target.value)} placeholder="Source" style={{ flex: 1, minWidth: 200 }} />
          </div>
        ) : (
          <>
            <span className="passage-strip__badge">{passage.title}</span>
            <span className="muted" style={{ fontSize: 13 }}>{passage.source || ''}</span>
          </>
        )}
        <div style={{ flex: 1 }} />
        {user.role === 'admin' && !editPassage && (
          <>
            <button className="secondary sm" onClick={startEdit}><Pencil size={14} /></button>
            <button className="secondary sm" onClick={handleDeletePassage} style={{ marginLeft: 4 }}><Trash2 size={14} /></button>
          </>
        )}
        {user.role === 'student' && <button className="primary" onClick={() => onStartAttempt(passageId)}>Start Attempt</button>}
      </div>

      <div className="split-body">
        <div className="split-pane split-pane--left scrollable">
          {editPassage ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--ink-muted)' }}>Edit Paragraphs</h3>
              {editParas.map((p) => (
                <div key={p.id} className="para-row">
                  <span className="para-num">P{p.paragraph_number}</span>
                  <textarea value={p.content} onChange={(e) => updatePara(p.id, e.target.value)} rows={4} />
                  {editParas.length > 1 && (
                    <button type="button" className="link warn" onClick={() => removePara(p.id)}>Remove</button>
                  )}
                </div>
              ))}
              <button type="button" className="secondary" onClick={addPara}>+ Add Paragraph</button>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button className="primary" onClick={handleSavePassage} disabled={savingPassage}>
                  {savingPassage ? 'Saving…' : 'Save Changes'}
                </button>
                <button className="link" onClick={() => setEditPassage(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <span className="reading-pane__eyebrow">Reading Passage</span>
              <h1 className="reading-pane__title">{passage.title}</h1>
              {passage.paragraphs.map((para) => (
                <p key={para.paragraph_id} className="reading-pane__para">
                  <span className="para-mark-r">{para.paragraph_number}</span>
                  {para.content}
                </p>
              ))}
            </>
          )}
        </div>

        <div className="split-pane split-pane--right scrollable">
          <div className="q-nav" style={{ marginBottom: 10 }}>
            <div className="q-nav__header">
              <span className="q-nav__label">Questions</span>
              <span className="q-nav__status">{totalQuestions} questions</span>
            </div>
            <div className="q-nav__buttons">
              {allQuestions.map((q, i) => (
                <button key={q.question_id} className={`q-nav__btn${openQ === i ? ' q-nav__btn--open' : ''}`} onClick={() => toggleQ(i)}>{i + 1}</button>
              ))}
            </div>
            <div className="q-nav__progress-track"><div className="q-nav__progress-fill" style={{ width: '100%' }} /></div>
          </div>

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
                  <span className="q-block__chevron">{isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</span>
                </button>

                {isOpen && (
                  <div className="q-block__body">
                    <p className="q-block__answer">Answer: {q.correct_answer}</p>
                    {q.question_evidence.length > 0 && (
                      <p className="q-block__evidence">Evidence: P{q.question_evidence.map((e) => e.paragraphs.paragraph_number).join(', P')}</p>
                    )}
                    {q.question_acceptable_answers.length > 0 && (
                      <p className="q-block__acc">Also accepts: {q.question_acceptable_answers.map((a) => a.acceptable_text).join('; ')}</p>
                    )}
                    {user.role === 'admin' && (
                      <div className="q-block__actions">
                        <button className="secondary sm" onClick={() => onEditQuestion(passageId, q.question_id)}><Pencil size={13} /> Edit</button>
                        <button className="secondary sm" onClick={() => handleDeleteQuestion(q.question_id)} style={{ marginLeft: 4 }}><Trash2 size={13} /> Delete</button>
                        <button className="secondary sm" onClick={() => onAddQuestion(passageId)}>+ Add</button>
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
                <button className="primary sm" style={{ marginTop: 8 }} onClick={() => onAddQuestion(passageId)}>+ Add First Question</button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
