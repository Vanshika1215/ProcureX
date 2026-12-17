import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ordersApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate } from '../utils/formatters';

const ORDER_STATUSES = ['', 'CREATED', 'SENT', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

export default function OrdersListPage() {
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    search: '',
    status: ''
  });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, val]) => val !== ''));
      const res = await ordersApi.list(params);
      setOrders(res.data?.data?.orders || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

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
          <h2 className="page-heading">Purchase Orders</h2>
          <p className="page-description">
            Track issued vendor purchase orders, delivery milestones, and fulfillment status.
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
                placeholder="Search PO #, item, or notes..."
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 160 }}
              value={filters.status}
              onChange={(e) => updateFilter('status', e.target.value)}
              aria-label="Filter orders by status"
            >
              <option value="">All Order Statuses</option>
              {ORDER_STATUSES.filter(Boolean).map((st) => (
                <option key={st} value={st}>
                  {st}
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
            <LoadingState message="Loading purchase orders..." />
          </div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <h3>No purchase orders found</h3>
            <p>Orders generated from approved purchase requests will appear here.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>Request #</th>
                  <th>Supplier</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Expected Delivery</th>
                  <th>Total Amount</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td>
                      <Link to={`/orders/${order._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>
                      {order.purchaseRequest?._id ? (
                        <Link to={`/requests/${order.purchaseRequest._id}`} style={{ color: 'var(--text-secondary)' }}>
                          {order.purchaseRequest.requestNumber}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{order.supplier?.name || '—'}</td>
                    <td>{order.department?.name || '—'}</td>
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                    <td>{formatDate(order.expectedDeliveryDate)}</td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {formatINR(order.totalAmountPaise)}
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
