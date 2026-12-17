import { useState, useEffect } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { authApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    departmentId: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    authApi
      .getRegistrationDepartments()
      .then((res) => {
        if (active) {
          setDepartments(res.data?.data?.departments || []);
        }
      })
      .catch(() => {
        if (active) setDepartments([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.departmentId ? { departmentId: form.departmentId } : {})
      };
      await register(payload);
      toast.success('Employee account created successfully');
      navigate('/dashboard', { replace: true });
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
          <h1>Join your corporate procurement workspace.</h1>
          <p>
            Public registration provisions a standard Employee account scoped to your selected
            department. Department Manager and Administrator privileges are governed by system
            administrators.
          </p>
        </div>
        <div style={{ color: '#94a3b8', fontSize: 13 }}>
          Protected by HttpOnly JWT sessions and CSRF verification.
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ marginBottom: 22 }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Create Employee Account</h2>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)', fontSize: 13.5 }}>
              Register to submit and track departmental purchase requests.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 16 }} role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="reg-name">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                className="input"
                placeholder="Ananya Iyer"
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                required
                minLength={2}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-email">
                Work Email
              </label>
              <input
                id="reg-email"
                type="email"
                className="input"
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-dept">
                Department (Optional)
              </label>
              <select
                id="reg-dept"
                className="select"
                value={form.departmentId}
                onChange={(e) => handleChange('departmentId', e.target.value)}
              >
                <option value="">Assign later by Administrator</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="reg-password">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                className="input"
                placeholder="Min 8 chars, upper + lower + number"
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                required
                minLength={8}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '10px 16px', marginTop: 4 }}
              disabled={submitting}
            >
              <span>{submitting ? 'Creating account...' : 'Register Account'}</span>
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
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
