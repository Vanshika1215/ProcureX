import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Truck } from 'lucide-react';
import { ordersApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate, formatDateTime, ORDER_TRANSITIONS } from '../utils/formatters';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [nextStatus, setNextStatus] = useState('');
  const [note, setNote] = useState('');
  const [actualDeliveryDate, setActualDeliveryDate] = useState(new Date().toISOString().slice(0, 10));

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ordersApi.getById(id);
      const data = res.data?.data?.order || null;
      setOrder(data);
      const allowed = ORDER_TRANSITIONS[data?.status] || [];
      setNextStatus(allowed[0] || '');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!nextStatus) return;
    setBusy(true);
    try {
      await ordersApi.updateStatus(id, {
        status: nextStatus,
        note: note.trim(),
        ...(nextStatus === 'DELIVERED' && actualDeliveryDate ? { actualDeliveryDate } : {})
      });
      toast.success(`Order updated to ${nextStatus}`);
      setNote('');
      await loadOrder();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading purchase order..." />;
  }

  if (error || !order) {
    return (
      <div className="alert alert-danger" role="alert">
        {error || 'Purchase order not found'}
      </div>
    );
  }

  const allowedNext = ORDER_TRANSITIONS[order.status] || [];
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/orders" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Back to Purchase Orders
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="page-heading">{order.orderNumber}</h2>
            <StatusBadge status={order.status} />
          </div>
          <p className="page-description">
            Supplier: {order.supplier?.name} ({order.supplier?.code}) · Department: {order.department?.name}
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Order Summary</h3>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Total Order Amount</span>
              <strong className="tabular-nums" style={{ fontSize: 16 }}>
                {formatINR(order.totalAmountPaise)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Linked Request</span>
              {order.purchaseRequest?._id ? (
                <Link to={`/requests/${order.purchaseRequest._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                  {order.purchaseRequest.requestNumber}
                </Link>
              ) : (
                '—'
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Order Date</span>
              <span>{formatDate(order.orderDate)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Expected Delivery</span>
              <span>{formatDate(order.expectedDeliveryDate)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Actual Delivery</span>
              <span>{formatDate(order.actualDeliveryDate)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Supplier Contact</span>
              <span>
                {order.supplier?.contactPerson} · {order.supplier?.email}
              </span>
            </div>
            {order.notes && (
              <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Order Notes</div>
                <div>{order.notes}</div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Fulfillment Timeline</h3>
            <Truck size={18} color="var(--text-muted)" />
          </div>
          <div className="card-body">
            <div className="timeline">
              {(order.statusHistory || []).map((ev, idx) => (
                <div key={idx} className="timeline-item">
                  <span className="timeline-dot" />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {ev.status} · {ev.actor?.name || 'System'}
                    </div>
                    {ev.note && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{ev.note}</div>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {formatDateTime(ev.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isAdmin && allowedNext.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <h3 className="card-title">Advance Order Lifecycle</h3>
          </div>
          <div className="card-body">
            <form onSubmit={handleStatusUpdate} className="form-grid">
              <div className="form-field">
                <label className="form-label">Next Status</label>
                <select
                  className="select"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  required
                >
                  {allowedNext.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              {nextStatus === 'DELIVERED' && (
                <div className="form-field">
                  <label className="form-label">Actual Delivery Date</label>
                  <input
                    type="date"
                    className="input"
                    value={actualDeliveryDate}
                    onChange={(e) => setActualDeliveryDate(e.target.value)}
                  />
                </div>
              )}
              <div className="form-field full">
                <label className="form-label">Status Note</label>
                <input
                  type="text"
                  className="input"
                  placeholder="Carrier tracking ID, receipt confirmation, or cancellation reason..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <div className="form-field full" style={{ alignItems: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Updating...' : `Update Status to ${nextStatus}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Order Line Items</h3>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Line Total</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item) => (
                <tr key={item._id}>
                  <td style={{ fontWeight: 600 }}>{item.itemName}</td>
                  <td>{item.category?.name || '—'}</td>
                  <td className="tabular-nums">{item.quantity}</td>
                  <td className="tabular-nums">{formatINR(item.unitPricePaise)}</td>
                  <td className="tabular-nums" style={{ fontWeight: 600 }}>
                    {formatINR(item.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
