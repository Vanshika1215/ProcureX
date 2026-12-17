import { useState, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import { usersApi, catalogApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import LoadingState from '../components/ui/LoadingState';
import { formatDate } from '../utils/formatters';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '', role: '', isActive: '' });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, val]) => val !== ''));
      const res = await usersApi.list(params);
      setUsers(res.data?.data?.users || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    catalogApi
      .listDepartments({ activeOnly: true })
      .then((res) => setDepartments(res.data?.data?.departments || []))
      .catch(() => setDepartments([]));
  }, []);

  const handleRoleChange = async (userId, role) => {
    try {
      await usersApi.updateRole(userId, role);
      toast.success('User role updated');
      await loadUsers();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleDeptChange = async (userId, departmentId) => {
    try {
      await usersApi.updateDepartment(userId, departmentId || null);
      toast.success('Department assignment updated');
      await loadUsers();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    try {
      await usersApi.updateStatus(targetUser._id, !targetUser.isActive);
      toast.success(`User ${targetUser.isActive ? 'deactivated' : 'activated'}`);
      await loadUsers();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Users & Role Governance</h2>
          <p className="page-description">
            Manage employee accounts, departmental assignments, role permissions, and session access.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search name or email..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 140 }}
              value={filters.role}
              onChange={(e) => setFilters((p) => ({ ...p, role: e.target.value, page: 1 }))}
            >
              <option value="">All Roles</option>
              <option value="EMPLOYEE">Employee</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 140 }}
              value={filters.isActive}
              onChange={(e) => setFilters((p) => ({ ...p, isActive: e.target.value, page: 1 }))}
            >
              <option value="">All Accounts</option>
              <option value="true">Active</option>
              <option value="false">Deactivated</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="card-body">
            <div className="alert alert-danger">{error}</div>
          </div>
        )}

        {loading ? (
          <div style={{ padding: 20 }}>
            <LoadingState message="Loading user accounts..." />
          </div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <h3>No user accounts match your filters</h3>
            <p>Try clearing search or role filters.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?._id);
                  return (
                    <tr key={u._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {u.name} {isSelf && <span className="badge badge-info">You</span>}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                          aria-label={`Role for ${u.name}`}
                        >
                          <option value="EMPLOYEE">EMPLOYEE</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                          value={u.department?._id || ''}
                          onChange={(e) => handleDeptChange(u._id, e.target.value)}
                          aria-label={`Department for ${u.name}`}
                        >
                          <option value="">Unassigned</option>
                          {departments.map((dept) => (
                            <option key={dept._id} value={dept._id}>
                              {dept.name} ({dept.code})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-success'}`}
                          onClick={() => handleToggleStatus(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination meta={meta} onPageChange={(page) => setFilters((p) => ({ ...p, page }))} />
      </div>
    </div>
  );
}
