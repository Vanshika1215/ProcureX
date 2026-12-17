import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, PlusCircle } from 'lucide-react';
import { requestsApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate } from '../utils/formatters';

const STATUS_OPTIONS = ['', 'DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'COMPLETED', 'CANCELLED'];
const PRIORITY_OPTIONS = ['', 'LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function RequestsListPage() {
  const [requests, setRequests] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: '',
    status: '',
    priority: '',
    sortBy: 'createdAt',
    sortOrder: 'desc'
  });

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, val]) => val !== ''));
      const res = await requestsApi.list(params);
      setRequests(res.data?.data?.requests || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? value : 1
    }));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Purchase Requests</h2>
          <p className="page-description">
            Create, track, and manage requisition workflows from draft through fulfillment.
          </p>
        </div>
        <Link to="/requests/new" className="btn btn-primary">
          <PlusCircle size={16} />
          <span>New Purchase Request</span>
        </Link>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search PR #, item, or justification..."
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 145 }}
              value={filters.status}
              onChange={(e) => updateFilter('status', e.target.value)}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.filter(Boolean).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 135 }}
              value={filters.priority}
              onChange={(e) => updateFilter('priority', e.target.value)}
              aria-label="Filter by priority"
            >
              <option value="">All Priorities</option>
              {PRIORITY_OPTIONS.filter(Boolean).map((pr) => (
                <option key={pr} value={pr}>
                  {pr}
                </option>
              ))}
            </select>
          </div>

          <div className="toolbar-group">
            <select
              className="select"
              style={{ width: 'auto' }}
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':');
                setFilters((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
              }}
              aria-label="Sort requests"
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="estimatedTotalPaise:desc">Highest Value</option>
              <option value="requiredDate:asc">Earliest Needed</option>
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
            <LoadingState message="Loading purchase requests..." />
          </div>
        ) : requests.length === 0 ? (
          <div className="empty-state">
            <h3>No purchase requests match your filters</h3>
            <p>Try clearing filters or submit a new requisition.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Request #</th>
                  <th>Requester</th>
                  <th>Department</th>
                  <th>Items</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Required Date</th>
                  <th>Estimated Total</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => (
                  <tr key={req._id}>
                    <td>
                      <Link to={`/requests/${req._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                        {req.requestNumber}
                      </Link>
                    </td>
                    <td>{req.employee?.name || '—'}</td>
                    <td>{req.department?.name || '—'}</td>
                    <td>
                      {req.items?.[0]?.itemName}
                      {req.items?.length > 1 ? ` (+${req.items.length - 1} more)` : ''}
                    </td>
                    <td>
                      <StatusBadge status={req.priority} />
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td>{formatDate(req.requiredDate)}</td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(req.estimatedTotalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination meta={meta} onPageChange={(page) => updateFilter('page', page)} />
      </div>
    </div>
  );
}
