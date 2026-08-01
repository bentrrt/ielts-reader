import { useState, type FormEvent } from 'react';
import { login } from '../api/auth';
import type { AuthUser } from '../api/auth';

interface Props {
  onLogin: (token: string, user: AuthUser) => void;
  onSwitch: () => void;
}

export default function LoginPage({ onLogin, onSwitch }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      const { token, user } = await login(email.trim(), password);
      onLogin(token, user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>IELTS Reading Practice</h1>
        <p className="card-sub">Sign in as Student or Admin</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <span className="error-text">{error}</span>

          <button type="submit" className="primary" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="card-foot">
          No account?{' '}
          <button type="button" className="link" onClick={onSwitch}>
            Register as Student
          </button>
        </p>
      </div>
    </div>
  );
}
