import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';
import CreatePassage from './pages/CreatePassage';
import PassageDetail from './pages/PassageDetail';
import CreateQuestion from './pages/CreateQuestion';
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
  | { page: 'attempt'; passageId: string; attemptId: string };

export default function App() {
  const [view, setView] = useState<View>({ page: 'login' });
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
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

  const topbar = (
    <header className="app-header">
      <div className="app-header__brand">
        <span className="app-header__brand-icon"><BookOpen size={18} /></span>
        <span className="app-header__title">IELTS Academic Reading</span>
      </div>
      <div className="app-header__nav">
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

    default:
      return (
        <div className="app-shell">
          {topbar}
          <Dashboard token={token} user={user} onViewPassage={() => {}} onCreatePassage={() => {}} />
        </div>
      );
  }
}
