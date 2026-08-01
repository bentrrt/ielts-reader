import { useState, type FormEvent } from 'react';
import { createPassage } from '../api/passages';

interface Props {
  token: string;
  onDone: () => void;
}

interface ParagraphInput {
  id: number;
  paragraph_number: number;
  content: string;
}

let nextParaId = 0;

export default function CreatePassage({ token, onDone }: Props) {
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [paragraphs, setParagraphs] = useState<ParagraphInput[]>([
    { id: nextParaId++, paragraph_number: 1, content: '' },
  ]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function addParagraph() {
    setParagraphs((prev) => [
      ...prev,
      { id: nextParaId++, paragraph_number: prev.length + 1, content: '' },
    ]);
  }

  function removeParagraph(id: number) {
    setParagraphs((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      return filtered.map((p, i) => ({ ...p, paragraph_number: i + 1 }));
    });
  }

  function updateParagraph(id: number, content: string) {
    setParagraphs((prev) => prev.map((p) => (p.id === id ? { ...p, content } : p)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!title.trim()) { setError('Title is required.'); return; }
    const filled = paragraphs.filter((p) => p.content.trim());
    if (filled.length === 0) { setError('At least one paragraph with content is required.'); return; }

    setLoading(true);
    try {
      await createPassage(token, {
        title: title.trim(),
        source: source.trim() || undefined,
        paragraphs: filled.map((p) => ({ paragraph_number: p.paragraph_number, content: p.content.trim() })),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create passage.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="form-page">
      <div className="page-header">
        <h1>New Passage</h1>
        <button className="link" onClick={onDone} type="button">Cancel</button>
      </div>

      <form onSubmit={handleSubmit} className="card-form">
        <div className="form-group">
          <label htmlFor="title">Title</label>
          <input id="title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Passage title" />
        </div>
        <div className="form-group">
          <label htmlFor="source">Source (optional)</label>
          <input id="source" type="text" value={source} onChange={(e) => setSource(e.target.value)} placeholder="e.g. Cambridge IELTS 21, Test 3" />
        </div>

        <fieldset className="paragraphs-section">
          <legend>Paragraphs</legend>
          {paragraphs.map((p) => (
            <div key={p.id} className="para-row">
              <span className="para-num">P{p.paragraph_number}</span>
              <textarea
                value={p.content}
                onChange={(e) => updateParagraph(p.id, e.target.value)}
                placeholder={`Paragraph ${p.paragraph_number} text…`}
                rows={3}
              />
              {paragraphs.length > 1 && (
                <button type="button" className="link warn" onClick={() => removeParagraph(p.id)}>Remove</button>
              )}
            </div>
          ))}
          <button type="button" className="secondary" onClick={addParagraph}>+ Add Paragraph</button>
        </fieldset>

        <span className="error-text">{error}</span>
        <button type="submit" className="primary" disabled={loading}>
          {loading ? 'Creating…' : 'Create Passage'}
        </button>
      </form>
    </div>
  );
}
