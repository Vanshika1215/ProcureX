import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="card" style={{ maxWidth: 520, margin: '48px auto' }}>
      <div className="empty-state">
        <ShieldAlert size={40} color="#dc2626" />
        <h3 style={{ fontSize: 18, marginTop: 14 }}>Access Restricted</h3>
        <p style={{ margin: '6px 0 20px', color: 'var(--text-secondary)' }}>
          Your current role does not have permission to view this section.
        </p>
        <Link to="/dashboard" className="btn btn-primary">
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
