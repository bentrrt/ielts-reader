import { useState, useEffect } from 'react';
import { getPassages, type PassageSummary } from '../api/passages';
import type { AuthUser } from '../api/auth';

interface Props {
  token: string;
  user: AuthUser;
  onViewPassage: (passageId: string) => void;
  onCreatePassage: () => void;
}

export default function Dashboard({ token, user, onViewPassage, onCreatePassage }: Props) {
  const [passages, setPassages] = useState<PassageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getPassages(token)
      .then(setPassages)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <h1>Passages</h1>
        {user.role === 'admin' && (
          <button className="primary" onClick={onCreatePassage}>New Passage</button>
        )}
      </div>

      {loading && <p className="muted">Loading passages…</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && passages.length === 0 && (
        <p className="muted">No passages yet. {user.role === 'admin' && 'Create one to get started.'}</p>
      )}

      <div className="passage-grid">
        {passages.map((p) => (
          <div key={p.passage_id} className="passage-card-db" onClick={() => onViewPassage(p.passage_id)}>
            <h3>{p.title}</h3>
            <div className="passage-meta">
              <span>{p.source || 'No source'}</span>
              <span>{p._count.question_blocks} block{p._count.question_blocks !== 1 ? 's' : ''}</span>
            </div>
            <span className="passage-date">{new Date(p.created_at).toLocaleDateString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
