import { useState } from 'react';
import { usersApi, authApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ROLE_LABELS } from '../utils/formatters';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const res = await usersApi.updateProfile({ name: name.trim() });
      const updated = res.data?.data?.user;
      if (updated) setUser(updated);
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setSavingName(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password changed and older sessions revoked');
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Profile & Security</h2>
          <p className="page-description">Manage your display name, role details, and account password.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Account Details</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleProfileSave} style={{ display: 'grid', gap: 14 }}>
              <div className="form-field">
                <label className="form-label" htmlFor="profile-name">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Email Address</label>
                <input type="email" className="input" value={user?.email || ''} disabled />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label">Role</label>
                  <input
                    type="text"
                    className="input"
                    value={ROLE_LABELS[user?.role] || user?.role || ''}
                    disabled
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Department</label>
                  <input
                    type="text"
                    className="input"
                    value={user?.department?.name || 'Unassigned'}
                    disabled
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={savingName}>
                  {savingName ? 'Saving...' : 'Update Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Security & Password</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handlePasswordChange} style={{ display: 'grid', gap: 14 }}>
              <div className="form-field">
                <label className="form-label" htmlFor="current-pw">
                  Current Password
                </label>
                <input
                  id="current-pw"
                  type="password"
                  className="input"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-pw">
                  New Password
                </label>
                <input
                  id="new-pw"
                  type="password"
                  className="input"
                  placeholder="Min 8 chars, upper + lower + number"
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                  required
                  minLength={8}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                  {savingPassword ? 'Updating...' : 'Rotate Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
