import { useState } from 'react';
import { BookOpen, Clock, ArrowLeft } from 'lucide-react';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';
import CreatePassage from './pages/CreatePassage';
import PassageDetail from './pages/PassageDetail';
import CreateQuestion from './pages/CreateQuestion';
import EditQuestion from './pages/EditQuestion';
import AttemptView from './pages/AttemptView';
import type { AuthUser } from './api/auth';
import { createAttempt } from './api/attempts';
import './App.css';

type View =
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'dashboard' }
  | { page: 'passage-detail'; passageId: string }
  | { page: 'create-passage' }
  | { page: 'create-question'; passageId: string }
  | { page: 'edit-question'; passageId: string; questionId: string }
  | { page: 'attempt'; passageId: string; attemptId: string };

export default function App() {
  const [view, setView] = useState<View>({ page: 'login' });
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [attemptElapsed, setAttemptElapsed] = useState(0);
  const [loading, setLoading] = useState(false);

  function handleAuth(t: string, u: AuthUser) {
    setToken(t);
    setUser(u);
    setView({ page: 'dashboard' });
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setView({ page: 'login' });
  }

  async function handleStartAttempt(passageId: string) {
    if (!token) return;
    setLoading(true);
    try {
      const { attempt_id } = await createAttempt(token, [passageId]);
      setView({ page: 'attempt', passageId, attemptId: attempt_id });
    } catch {
      setLoading(false);
    }
  }

  if (!token || !user) {
    if (view.page === 'register') {
      return <RegisterPage onRegister={handleAuth} onSwitch={() => setView({ page: 'login' })} />;
    }
    return <LoginPage onLogin={handleAuth} onSwitch={() => setView({ page: 'register' })} />;
  }

  const isDetail = view.page === 'passage-detail' || view.page === 'attempt';
  const isAttempt = view.page === 'attempt';
  const isForm = view.page === 'create-question' || view.page === 'edit-question' || view.page === 'create-passage';

  function handleBack() {
    if (view.page === 'passage-detail' || view.page === 'create-passage' || view.page === 'attempt') {
      setView({ page: 'dashboard' });
    } else if (view.page === 'create-question' || view.page === 'edit-question') {
      setView({ page: 'passage-detail', passageId: view.passageId });
    }
  }

  const showBack = view.page !== 'dashboard';

  const topbar = (
    <header className="app-header">
      <div className="app-header__brand" onClick={() => setView({ page: 'dashboard' })} style={{ cursor: 'pointer' }}>
        {showBack && (
          <button onClick={(e) => { e.stopPropagation(); handleBack(); }} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '0 8px 0 0', display: 'flex', alignItems: 'center' }} title="Back">
            <ArrowLeft size={16} />
          </button>
        )}
        <span className="app-header__brand-icon"><BookOpen size={18} /></span>
        <span className="app-header__title">IELTS Academic Reading</span>
      </div>
      <div className="app-header__nav">
        {isAttempt && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, fontWeight: 600, color: '#fff' }}>
            <Clock size={14} />
            {String(Math.floor(attemptElapsed / 60)).padStart(2, '0')}:{String(attemptElapsed % 60).padStart(2, '0')}
          </span>
        )}
        <span className="app-header__role">{user.role === 'admin' ? 'Admin' : 'Student'}: {user.name}</span>
        {!isDetail && view.page !== 'create-question' && view.page !== 'create-passage' && (
          <button className="link" onClick={() => setView({ page: 'dashboard' })}>Passages</button>
        )}
        <button className="link" onClick={handleLogout}>Sign Out</button>
      </div>
    </header>
  );

  switch (view.page) {
    case 'dashboard':
      return (
        <div className="app-shell">
          {topbar}
          <Dashboard
            token={token}
            user={user}
            onViewPassage={(id) => setView({ page: 'passage-detail', passageId: id })}
            onCreatePassage={() => setView({ page: 'create-passage' })}
          />
        </div>
      );

    case 'passage-detail':
      return (
        <div className="app-shell">
          {topbar}
          <PassageDetail
            token={token}
            user={user}
            passageId={view.passageId}
            onBack={() => setView({ page: 'dashboard' })}
            onAddQuestion={(id) => setView({ page: 'create-question', passageId: id })}
            onEditQuestion={(passageId, questionId) => setView({ page: 'edit-question', passageId, questionId })}
            onStartAttempt={handleStartAttempt}
          />
        </div>
      );

    case 'attempt':
      return (
        <div className="app-shell">
          {topbar}
          <AttemptView
            token={token}
            user={user}
            passageId={view.passageId}
            attemptId={view.attemptId}
            onBack={() => setView({ page: 'dashboard' })}
            onTick={setAttemptElapsed}
          />
        </div>
      );

    case 'create-passage':
      return (
        <div className="app-shell">
          {topbar}
          <CreatePassage token={token} onDone={() => setView({ page: 'dashboard' })} />
        </div>
      );

    case 'create-question':
      return (
        <div className="app-shell">
          {topbar}
          <CreateQuestion token={token} passageId={view.passageId} onDone={() => setView({ page: 'passage-detail', passageId: view.passageId })} />
        </div>
      );

    case 'edit-question':
      return (
        <div className="app-shell">
          {topbar}
          <EditQuestion token={token} passageId={view.passageId} questionId={view.questionId} onDone={() => setView({ page: 'passage-detail', passageId: view.passageId })} />
        </div>
      );

    default:
      return (
        <div className="app-shell">
          {topbar}
          <Dashboard token={token} user={user} onViewPassage={() => {}} onCreatePassage={() => {}} />
        </div>
      );
  }
}
