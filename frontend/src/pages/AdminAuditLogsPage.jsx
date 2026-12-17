import { useState, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import { activityApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import Pagination from '../components/ui/Pagination';
import LoadingState from '../components/ui/LoadingState';
import { formatDateTime } from '../utils/formatters';

const RESOURCE_TYPES = [
  '',
  'AUTH',
  'USER',
  'DEPARTMENT',
  'CATEGORY',
  'SUPPLIER',
  'PURCHASE_REQUEST',
  'PURCHASE_ORDER'
];

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ page: 1, limit: 15, resourceType: '', search: '' });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, val]) => val !== ''));
      const res = await activityApi.list(params);
      setLogs(res.data?.data?.logs || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">System Audit Logs</h2>
          <p className="page-description">
            Immutable operational audit trail across authentication, approvals, orders, and governance.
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
                placeholder="Search action or description..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value, page: 1 }))}
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 170 }}
              value={filters.resourceType}
              onChange={(e) => setFilters((p) => ({ ...p, resourceType: e.target.value, page: 1 }))}
            >
              <option value="">All Resource Types</option>
              {RESOURCE_TYPES.filter(Boolean).map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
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
            <LoadingState message="Loading audit logs..." />
          </div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <h3>No matching audit events</h3>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Resource</th>
                  <th>Action</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{formatDateTime(log.timestamp)}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{log.user?.name || 'System'}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{log.user?.email || ''}</div>
                    </td>
                    <td>
                      <span className="badge badge-info">{log.resourceType}</span>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{log.action}</span>
                    </td>
                    <td>{log.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination meta={meta} onPageChange={(page) => setFilters((p) => ({ ...p, page }))} />
      </div>
    </div>
  );
}
