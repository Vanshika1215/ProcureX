import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowRight, Building2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiError } from '../services/apiClient';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      toast.success(`Welcome back, ${user?.name || 'User'}`);
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div>
          <div className="brand-mark">
            <span className="brand-icon">PX</span>
            <div>
              <span className="brand-title">ProcureX</span>
              <span className="brand-subtitle">Enterprise Procurement Suite</span>
            </div>
          </div>
          <h1>Simplifying Enterprise Procurement & Spend Governance.</h1>
          <p>
            Streamline requisition intake, enforce departmental manager approvals, issue verified
            supplier purchase orders, and monitor real-time spend analytics from one unified
            workspace.
          </p>
        </div>

        <div style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e2e8f0' }}>
            <ShieldCheck size={18} color="#60a5fa" />
            <span>Role-scoped access control for Employees, Managers & Administrators</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e2e8f0' }}>
            <CheckCircle2 size={18} color="#60a5fa" />
            <span>Atomic purchase order conversion with full audit history</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#e2e8f0' }}>
            <Building2 size={18} color="#60a5fa" />
            <span>Centralized vendor directory & department spend visibility</span>
          </div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ marginBottom: 24 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Sign in to ProcureX</h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: 13.5 }}>
              Enter your corporate credentials to access your procurement workspace.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 16 }} role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="login-email">
                Corporate Email
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '10px 16px' }}
              disabled={submitting}
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div
            style={{
              marginTop: 20,
              paddingTop: 18,
              borderTop: '1px solid var(--border-color)',
              textAlign: 'center',
              fontSize: 13.5,
              color: 'var(--text-secondary)'
            }}
          >
            New employee joining an existing department?{' '}
            <Link to="/register" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Create Employee Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
