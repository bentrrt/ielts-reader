import { useState, useEffect, type FormEvent } from 'react';
import { createQuestion, getQuestionTypes, type QuestionType } from '../api/questions';
import type { PassageDetail } from '../api/passages';
import { getPassage } from '../api/passages';

interface Props {
  token: string;
  passageId: string;
  onDone: () => void;
}

export default function CreateQuestion({ token, passageId, onDone }: Props) {
  const [questionTypes, setQuestionTypes] = useState<QuestionType[]>([]);
  const [passage, setPassage] = useState<PassageDetail | null>(null);
  const [questionTypeId, setQuestionTypeId] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [acceptableAnswers, setAcceptableAnswers] = useState('');
  const [evidenceIds, setEvidenceIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([getQuestionTypes(token), getPassage(passageId, token)])
      .then(([types, p]) => {
        setQuestionTypes(types);
        setPassage(p);
        if (types.length > 0) setQuestionTypeId(types[0].question_type_id);
      })
      .catch((e) => setError(e.message));
  }, [token, passageId]);

  function toggleEvidence(id: string) {
    setEvidenceIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!questionTypeId || !questionText.trim() || !correctAnswer.trim()) {
      setError('Question type, text, and correct answer are required.');
      return;
    }
    if (evidenceIds.size === 0) { setError('At least one evidence paragraph required.'); return; }

    setLoading(true);
    try {
      await createQuestion(token, {
        passage_id: passageId,
        question_type_id: questionTypeId,
        question_text: questionText.trim(),
        correct_answer: correctAnswer.trim(),
        evidence_paragraph_ids: [...evidenceIds],
        acceptable_answers: acceptableAnswers.trim()
          ? acceptableAnswers.split(';').map((a) => a.trim()).filter(Boolean)
          : undefined,
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create question.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="form-page">
      <div className="page-header">
        <h1>Add Question</h1>
        <button className="link" onClick={onDone} type="button">Cancel</button>
      </div>

      {!passage && <p className="muted">Loading passage data…</p>}

      {passage && (
        <form onSubmit={handleSubmit} className="card-form">
          <div className="form-group">
            <label htmlFor="qtype">Question Type</label>
            <select id="qtype" value={questionTypeId} onChange={(e) => setQuestionTypeId(e.target.value)}>
              {questionTypes.map((t) => (
                <option key={t.question_type_id} value={t.question_type_id}>
                  {t.name} ({t.search_category})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="qtext">Question Text</label>
            <textarea id="qtext" value={questionText} onChange={(e) => setQuestionText(e.target.value)}
              placeholder="The question as the student sees it…" rows={3} />
          </div>

          <div className="form-group">
            <label htmlFor="correct">Correct Answer</label>
            <input id="correct" type="text" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)}
              placeholder="Exact expected answer" />
          </div>

          <div className="form-group">
            <label htmlFor="acceptable">Acceptable Answers (optional, separate with ;)</label>
            <input id="acceptable" type="text" value={acceptableAnswers} onChange={(e) => setAcceptableAnswers(e.target.value)}
              placeholder="alternative 1; alternative 2" />
          </div>

          <fieldset className="evidence-section">
            <legend>Evidence Paragraphs (select at least one)</legend>
            {passage.paragraphs.map((p) => (
              <label key={p.paragraph_id} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={evidenceIds.has(p.paragraph_id)}
                  onChange={() => toggleEvidence(p.paragraph_id)}
                />
                <span>P{p.paragraph_number}: {p.content.slice(0, 80)}{p.content.length > 80 ? '…' : ''}</span>
              </label>
            ))}
          </fieldset>

          <span className="error-text">{error}</span>
          <button type="submit" className="primary" disabled={loading}>
            {loading ? 'Creating…' : 'Create Question'}
          </button>
        </form>
      )}
    </div>
  );
}
