import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Send, Edit3, ShoppingCart, Ban } from 'lucide-react';
import { requestsApi, suppliersApi, ordersApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate, formatDateTime } from '../utils/formatters';

export default function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Manager Review Modals
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveComment, setApproveComment] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectComment, setRejectComment] = useState('');

  // Admin Generate PO Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [poForm, setPoForm] = useState({
    supplierId: '',
    expectedDeliveryDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    notes: '',
    itemPrices: []
  });

  const loadRequest = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestsApi.getById(id);
      setRequest(res.data?.data?.request || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRequest();
  }, [loadRequest]);

  const openGeneratePoModal = async () => {
    try {
      const res = await suppliersApi.list({ isActive: true, limit: 50 });
      const activeSuppliers = res.data?.data?.suppliers || [];
      setSuppliers(activeSuppliers);
      setPoForm({
        supplierId: activeSuppliers[0]?._id || '',
        expectedDeliveryDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        notes: '',
        itemPrices: (request?.items || []).map((item) => String((item.unitPricePaise || 0) / 100))
      });
      setPoModalOpen(true);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleSubmitDraft = async () => {
    setBusy(true);
    try {
      await requestsApi.submit(id);
      toast.success('Purchase request submitted for approval');
      await loadRequest();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      await requestsApi.cancel(id);
      toast.success('Purchase request cancelled');
      await loadRequest();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await requestsApi.approve(id, approveComment);
      toast.success('Purchase request approved');
      setApproveOpen(false);
      await loadRequest();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await requestsApi.reject(id, rejectReason, rejectComment);
      toast.success('Purchase request rejected');
      setRejectOpen(false);
      await loadRequest();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePo = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await ordersApi.create({
        purchaseRequestId: request._id,
        supplierId: poForm.supplierId,
        expectedDeliveryDate: poForm.expectedDeliveryDate,
        notes: poForm.notes,
        items: poForm.itemPrices.map((p) => ({ unitPrice: Number(p) }))
      });
      const createdOrder = res.data?.data?.order;
      toast.success(`Purchase order ${createdOrder?.orderNumber} generated`);
      setPoModalOpen(false);
      navigate(`/orders/${createdOrder._id}`);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading purchase request..." />;
  }

  if (error || !request) {
    return (
      <div className="alert alert-danger" role="alert">
        {error || 'Purchase request not found'}
      </div>
    );
  }

  const isOwner = String(request.employee?._id) === String(user?._id);
  const isManagerSameDept =
    user?.role === 'MANAGER' &&
    String(user?.department?._id || user?.department) === String(request.department?._id);
  const canReview = isManagerSameDept && !isOwner && request.status === 'SUBMITTED';
  const canCreatePo = user?.role === 'ADMIN' && request.status === 'APPROVED' && !request.purchaseOrder;
  const canCancel =
    (isOwner && ['DRAFT', 'SUBMITTED'].includes(request.status)) ||
    (user?.role === 'ADMIN' && ['DRAFT', 'SUBMITTED', 'APPROVED'].includes(request.status) && !request.purchaseOrder);

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/requests" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Back to Purchase Requests
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="page-heading">{request.requestNumber}</h2>
            <StatusBadge status={request.status} />
            <StatusBadge status={request.priority} />
          </div>
          <p className="page-description">
            Requested by {request.employee?.name} ({request.department?.name}) · Created{' '}
            {formatDateTime(request.createdAt)}
          </p>
        </div>

        <div className="page-actions">
          {isOwner && request.status === 'DRAFT' && (
            <>
              <Link to={`/requests/${request._id}/edit`} className="btn btn-secondary">
                <Edit3 size={15} /> Edit Draft
              </Link>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={handleSubmitDraft}>
                <Send size={15} /> Submit Request
              </button>
            </>
          )}
          {canReview && (
            <>
              <button type="button" className="btn btn-success" disabled={busy} onClick={() => setApproveOpen(true)}>
                <CheckCircle2 size={15} /> Approve
              </button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setRejectOpen(true)}>
                <XCircle size={15} /> Reject
              </button>
            </>
          )}
          {canCreatePo && (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={openGeneratePoModal}>
              <ShoppingCart size={15} /> Generate Purchase Order
            </button>
          )}
          {canCancel && (
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleCancel}>
              <Ban size={15} /> Cancel Request
            </button>
          )}
        </div>
      </div>

      {request.status === 'REJECTED' && request.rejectionReason && (
        <div className="alert alert-danger" style={{ marginBottom: 18 }}>
          <strong>Rejection Reason:</strong> {request.rejectionReason}
        </div>
      )}

      {request.purchaseOrder && (
        <div className="alert alert-info" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            Linked Purchase Order: <strong>{request.purchaseOrder.orderNumber}</strong> (
            {request.purchaseOrder.status})
          </span>
          <Link to={`/orders/${request.purchaseOrder._id}`} className="btn btn-primary btn-sm">
            View Purchase Order
          </Link>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Summary</h3>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Estimated Total</span>
              <strong className="tabular-nums" style={{ fontSize: 16 }}>
                {formatINR(request.estimatedTotalPaise)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Required By</span>
              <span>{formatDate(request.requiredDate)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Submitted At</span>
              <span>{formatDateTime(request.submittedAt)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Reviewed By</span>
              <span>{request.reviewedBy?.name || 'Pending Review'}</span>
            </div>
            <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Justification</div>
              <div>{request.justification}</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Approval & Audit Timeline</h3>
          </div>
          <div className="card-body">
            {!request.reviewHistory?.length ? (
              <div style={{ color: 'var(--text-muted)' }}>No workflow events recorded yet.</div>
            ) : (
              <div className="timeline">
                {request.reviewHistory.map((ev, idx) => (
                  <div key={idx} className="timeline-item">
                    <span className="timeline-dot" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {ev.action} · {ev.actor?.name || 'User'} ({ev.actorRole})
                      </div>
                      {(ev.comment || ev.reason) && (
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {ev.reason || ev.comment}
                        </div>
                      )}
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {formatDateTime(ev.timestamp)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Requested Line Items ({request.items?.length || 0})</h3>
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
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {(request.items || []).map((item) => (
                <tr key={item._id}>
                  <td style={{ fontWeight: 600 }}>{item.itemName}</td>
                  <td>{item.category?.name || '—'}</td>
                  <td className="tabular-nums">{item.quantity}</td>
                  <td className="tabular-nums">{formatINR(item.unitPricePaise)}</td>
                  <td className="tabular-nums" style={{ fontWeight: 600 }}>
                    {formatINR(item.lineTotalPaise)}
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{item.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approve Modal */}
      <Modal
        isOpen={approveOpen}
        title={`Approve ${request.requestNumber}`}
        onClose={() => setApproveOpen(false)}
      >
        <form onSubmit={handleApprove} style={{ display: 'grid', gap: 14 }}>
          <div className="form-field">
            <label className="form-label">Approval Comment (Optional)</label>
            <textarea
              className="textarea"
              placeholder="Budget allocation or approval note..."
              value={approveComment}
              onChange={(e) => setApproveComment(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setApproveOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-success" disabled={busy}>
              Confirm Approval
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectOpen}
        title={`Reject ${request.requestNumber}`}
        onClose={() => setRejectOpen(false)}
      >
        <form onSubmit={handleReject} style={{ display: 'grid', gap: 14 }}>
          <div className="form-field">
            <label className="form-label">Rejection Reason (Required)</label>
            <textarea
              className="textarea"
              placeholder="Explain why this purchase request is rejected (min 5 characters)..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              required
              minLength={5}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Additional Comment (Optional)</label>
            <input
              type="text"
              className="input"
              value={rejectComment}
              onChange={(e) => setRejectComment(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRejectOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={busy}>
              Confirm Rejection
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Generate PO Modal */}
      <Modal
        isOpen={poModalOpen}
        title={`Generate Purchase Order from ${request.requestNumber}`}
        onClose={() => setPoModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleCreatePo} style={{ display: 'grid', gap: 16 }}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Select Active Supplier</label>
              <select
                className="select"
                value={poForm.supplierId}
                onChange={(e) => setPoForm((prev) => ({ ...prev, supplierId: e.target.value }))}
                required
              >
                <option value="">Choose supplier...</option>
                {suppliers.map((sup) => (
                  <option key={sup._id} value={sup._id}>
                    {sup.name} ({sup.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Expected Delivery Date</label>
              <input
                type="date"
                className="input"
                value={poForm.expectedDeliveryDate}
                onChange={(e) => setPoForm((prev) => ({ ...prev, expectedDeliveryDate: e.target.value }))}
                required
              />
            </div>
          </div>

          <div>
            <div className="form-label" style={{ marginBottom: 8 }}>
              Negotiated Final Unit Prices (INR)
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {(request.items || []).map((item, idx) => (
                <div
                  key={item._id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 90px 150px',
                    gap: 10,
                    alignItems: 'center'
                  }}
                >
                  <span>{item.itemName}</span>
                  <span style={{ color: 'var(--text-muted)' }}>Qty: {item.quantity}</span>
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    className="input"
                    value={poForm.itemPrices[idx] || ''}
                    onChange={(e) => {
                      const next = [...poForm.itemPrices];
                      next[idx] = e.target.value;
                      setPoForm((prev) => ({ ...prev, itemPrices: next }));
                    }}
                    required
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Order Notes / Delivery Terms</label>
            <textarea
              className="textarea"
              value={poForm.notes}
              onChange={(e) => setPoForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Warranty, shipping dock, or payment terms..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setPoModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !poForm.supplierId}>
              {busy ? 'Generating PO...' : 'Create Purchase Order'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
