import { useState } from 'react';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import type { AuthUser } from './api/auth';
import './App.css';

type Page = 'login' | 'register' | 'dashboard';

export default function App() {
  const [page, setPage] = useState<Page>('login');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  function handleAuth(t: string, u: AuthUser) {
    setToken(t);
    setUser(u);
    setPage('dashboard');
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setPage('login');
  }

  if (page === 'dashboard' && token && user) {
    return (
      <div className="dashboard">
        <header className="topbar">
          <span>{user.role === 'admin' ? 'Admin' : 'Student'}: {user.name}</span>
          <button className="link" onClick={handleLogout}>Sign Out</button>
        </header>
        <main className="main-placeholder">
          <p>Logged in as <strong>{user.role}</strong>. Practice interface coming in Phase B.</p>
        </main>
      </div>
    );
  }

  if (page === 'register') {
    return <RegisterPage onRegister={handleAuth} onSwitch={() => setPage('login')} />;
  }

  return <LoginPage onLogin={handleAuth} onSwitch={() => setPage('register')} />;
}
