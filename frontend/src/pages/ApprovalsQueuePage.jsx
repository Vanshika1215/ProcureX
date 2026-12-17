import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { requestsApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate } from '../utils/formatters';

export default function ApprovalsQueuePage() {
  const { user } = useAuth();
  const toast = useToast();

  const [requests, setRequests] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedReq, setSelectedReq] = useState(null);
  const [modalMode, setModalMode] = useState(null); // 'approve' | 'reject'
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestsApi.list({
        status: 'SUBMITTED',
        sortBy: 'requiredDate',
        sortOrder: 'asc',
        page,
        limit: 10
      });
      setRequests(res.data?.data?.requests || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const openModal = (req, mode) => {
    setSelectedReq(req);
    setModalMode(mode);
    setComment('');
    setReason('');
  };

  const closeModal = () => {
    setSelectedReq(null);
    setModalMode(null);
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!selectedReq) return;
    setBusy(true);
    try {
      if (modalMode === 'approve') {
        await requestsApi.approve(selectedReq._id, comment);
        toast.success(`Approved ${selectedReq.requestNumber}`);
      } else {
        await requestsApi.reject(selectedReq._id, reason, comment);
        toast.success(`Rejected ${selectedReq.requestNumber}`);
      }
      closeModal();
      await loadQueue();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Department Approval Queue</h2>
          <p className="page-description">
            Review submitted requisitions for {user?.department?.name || 'your department'}.
            Self-approval of your own requests is restricted.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card">
        {loading ? (
          <div style={{ padding: 20 }}>
            <LoadingState message="Loading pending approvals..." />
          </div>
        ) : requests.length === 0 ? (
          <div className="empty-state">
            <h3>No pending approvals</h3>
            <p>All submitted requests for your department have been processed.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Request #</th>
                  <th>Employee</th>
                  <th>Summary</th>
                  <th>Priority</th>
                  <th>Needed By</th>
                  <th>Estimated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => {
                  const isOwn = String(req.employee?._id) === String(user?._id);
                  return (
                    <tr key={req._id}>
                      <td>
                        <Link to={`/requests/${req._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                          {req.requestNumber}
                        </Link>
                      </td>
                      <td>{req.employee?.name || '—'}</td>
                      <td style={{ maxWidth: 260 }}>
                        <div style={{ fontWeight: 500 }}>{req.items?.[0]?.itemName}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{req.justification}</div>
                      </td>
                      <td>
                        <StatusBadge status={req.priority} />
                      </td>
                      <td>{formatDate(req.requiredDate)}</td>
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>
                        {formatINR(req.estimatedTotalPaise)}
                      </td>
                      <td>
                        {isOwn ? (
                          <span className="badge badge-neutral">Own Request</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => openModal(req, 'approve')}
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => openModal(req, 'reject')}
                            >
                              <XCircle size={14} /> Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      <Modal
        isOpen={Boolean(modalMode)}
        title={
          modalMode === 'approve'
            ? `Approve ${selectedReq?.requestNumber}`
            : `Reject ${selectedReq?.requestNumber}`
        }
        onClose={closeModal}
      >
        <form onSubmit={handleConfirm} style={{ display: 'grid', gap: 14 }}>
          {modalMode === 'reject' && (
            <div className="form-field">
              <label className="form-label">Rejection Reason (Required)</label>
              <textarea
                className="textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                minLength={5}
                placeholder="Provide clear feedback for the requester..."
              />
            </div>
          )}
          <div className="form-field">
            <label className="form-label">Review Comment (Optional)</label>
            <textarea
              className="textarea"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional note recorded in audit timeline..."
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="submit"
              className={`btn ${modalMode === 'approve' ? 'btn-success' : 'btn-danger'}`}
              disabled={busy}
            >
              {busy ? 'Processing...' : modalMode === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
