import { useState, useEffect, type FormEvent } from 'react';
import { createQuestion, getQuestionTypes, type QuestionType } from '../api/questions';
import { getPassage, type PassageDetail } from '../api/passages';

interface Choice { id: number; text: string }
let choiceSeq = 0;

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
  const [choices, setChoices] = useState<Choice[]>([]);
  const [evidenceIds, setEvidenceIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([getQuestionTypes(token), getPassage(passageId, token)])
      .then(([types, p]) => {
        setQuestionTypes(types);
        setPassage(p);
        if (types.length > 0) setQuestionTypeId(types[0].question_type_id);
        setChoices([{ id: choiceSeq++, text: '' }, { id: choiceSeq++, text: '' }]);
      })
      .catch((e) => setError(e.message));
  }, [token, passageId]);

  function addChoice() { setChoices((prev) => [...prev, { id: choiceSeq++, text: '' }]); }
  function removeChoice(id: number) { setChoices((prev) => prev.filter((c) => c.id !== id)); }
  function updateChoice(id: number, text: string) { setChoices((prev) => prev.map((c) => (c.id === id ? { ...c, text } : c))); }

  function toggleEvidence(id: string) {
    setEvidenceIds((prev) => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  }


  function buildQuestionText(): string {
    const stem = questionText.trim();
    const filled = choices.filter((c) => c.text.trim());
    if (filled.length === 0) return stem;
    return stem + '\n\n' + filled.map((c) => c.text.trim()).join('\n\n');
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
        question_text: buildQuestionText(),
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
      <div className="page-header"><h1>Add Question</h1><button className="link" onClick={onDone} type="button">Cancel</button></div>

      {passage && (
        <form onSubmit={handleSubmit} className="card-form">
          <div className="form-group">
            <label htmlFor="qtype">Question Type</label>
            <select id="qtype" value={questionTypeId} onChange={(e) => setQuestionTypeId(e.target.value)}>
              {questionTypes.map((t) => (
                <option key={t.question_type_id} value={t.question_type_id}>{t.name} ({t.search_category})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="qtext">Question Stem</label>
            <textarea id="qtext" value={questionText} onChange={(e) => setQuestionText(e.target.value)}
              placeholder="The question the student sees (without choices)…" rows={3} />
          </div>

          <fieldset className="paragraphs-section">
            <legend>Choices (optional — for MCQ, Matching, etc.)</legend>
            {choices.map((c) => (
              <div key={c.id} className="para-row">
                <textarea value={c.text} onChange={(e) => updateChoice(c.id, e.target.value)}
                  placeholder="Choice…" rows={2} style={{ flex: 1 }} />
                {choices.length > 2 && (
                  <button type="button" className="link warn" onClick={() => removeChoice(c.id)}>Remove</button>
                )}
              </div>
            ))}
            <button type="button" className="secondary" onClick={addChoice}>+ Add Choice</button>
          </fieldset>

          <div className="form-group">
            <label htmlFor="correct">Correct Answer</label>
            <input id="correct" type="text" value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)}
              placeholder="e.g. 'B' or exact answer word" />
          </div>

          <div className="form-group">
            <label htmlFor="acceptable">Acceptable Answers (optional, ; separated)</label>
            <input id="acceptable" type="text" value={acceptableAnswers} onChange={(e) => setAcceptableAnswers(e.target.value)}
              placeholder="alternative 1; alternative 2" />
          </div>

          <fieldset className="evidence-section">
            <legend>Evidence Paragraphs (select at least one)</legend>
            {passage.paragraphs.map((p) => (
              <label key={p.paragraph_id} className="checkbox-label">
                <input type="checkbox" checked={evidenceIds.has(p.paragraph_id)} onChange={() => toggleEvidence(p.paragraph_id)} />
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
