import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';
import { catalogApi, requestsApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import LoadingState from '../components/ui/LoadingState';
import { formatINR } from '../utils/formatters';

function createEmptyItem(defaultCatId = '') {
  return {
    itemName: '',
    category: defaultCatId,
    quantity: 1,
    unitPrice: '',
    notes: ''
  };
}

export default function RequestFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const formRef = useRef(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [existingStatus, setExistingStatus] = useState(null);

  const [justification, setJustification] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [requiredDate, setRequiredDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [items, setItems] = useState([createEmptyItem()]);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoading(true);
      try {
        const catRes = await catalogApi.listCategories({ activeOnly: true });
        const cats = catRes.data?.data?.categories || [];
        if (!active) return;
        setCategories(cats);

        if (isEdit) {
          const reqRes = await requestsApi.getById(id);
          const existing = reqRes.data?.data?.request;
          if (!active) return;
          if (existing) {
            setExistingStatus(existing.status);
            setJustification(existing.justification || '');
            setPriority(existing.priority || 'MEDIUM');
            setRequiredDate(existing.requiredDate ? existing.requiredDate.slice(0, 10) : '');
            setItems(
              (existing.items || []).map((item) => ({
                itemName: item.itemName,
                category: item.category?._id || item.category || '',
                quantity: item.quantity,
                unitPrice: String((item.unitPricePaise || 0) / 100),
                notes: item.notes || ''
              }))
            );
          }
        } else if (cats.length > 0) {
          setItems([createEmptyItem(cats[0]._id)]);
        }
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const updateItem = (idx, field, value) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, createEmptyItem(categories[0]?._id || '')]);
  };

  const removeItem = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const estimatedTotalPaise = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    if (qty > 0 && price > 0) {
      return sum + Math.round(price * 100) * qty;
    }
    return sum;
  }, 0);

  const handleSave = async (submitNow) => {
    if (formRef.current && !formRef.current.reportValidity()) {
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((item) => ({
          itemName: item.itemName.trim(),
          category: item.category,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          notes: item.notes?.trim() || ''
        })),
        justification: justification.trim(),
        priority,
        requiredDate,
        ...(isEdit ? {} : { submit: submitNow })
      };

      const res = isEdit
        ? await requestsApi.updateDraft(id, payload)
        : await requestsApi.create(payload);

      const saved = res.data?.data?.request;
      if (isEdit && submitNow && saved?._id) {
        await requestsApi.submit(saved._id);
        toast.success('Purchase request submitted for approval');
      } else {
        toast.success(submitNow ? 'Purchase request submitted' : 'Draft saved successfully');
      }
      navigate(`/requests/${saved._id}`);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Preparing requisition builder..." />;
  }

  if (isEdit && existingStatus && existingStatus !== 'DRAFT') {
    return (
      <div className="card">
        <div className="card-body">
          <div className="alert alert-danger" style={{ marginBottom: 14 }}>
            Only draft purchase requests can be edited (current status: {existingStatus}).
          </div>
          <Link to={`/requests/${id}`} className="btn btn-secondary">
            <ArrowLeft size={14} /> Return to Request Details
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/requests" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Back to Requests
          </Link>
          <h2 className="page-heading">
            {isEdit ? 'Edit Draft Purchase Request' : 'New Purchase Request'}
          </h2>
          <p className="page-description">
            Specify procurement items, business justification, and required delivery timeline.
          </p>
        </div>
      </div>

      {!user?.department && (
        <div className="alert alert-danger" style={{ marginBottom: 18 }}>
          Your account is not currently assigned to a department. Please ask an Administrator to
          assign your department before submitting requests.
        </div>
      )}

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 18 }} role="alert">
          {error}
        </div>
      )}

      <form ref={formRef} onSubmit={(e) => e.preventDefault()}>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Line Items</h3>
            <p className="card-subtitle">Totals are verified server-side in exact minor currency units</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
            <Plus size={14} /> Add Item
          </button>
        </div>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          {items.map((item, idx) => {
            const linePaise = Math.round((Number(item.unitPrice) || 0) * 100) * (Number(item.quantity) || 0);
            return (
              <div
                key={idx}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  padding: 16,
                  backgroundColor: '#fcfdff'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <strong>Item #{idx + 1}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="tabular-nums" style={{ fontWeight: 600 }}>
                      Line Total: {formatINR(linePaise)}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--danger-text)' }}
                        onClick={() => removeItem(idx)}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Item Name</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g., MacBook Pro 14 M4"
                      value={item.itemName}
                      onChange={(e) => updateItem(idx, 'itemName', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Category</label>
                    <select
                      className="select"
                      value={item.category}
                      onChange={(e) => updateItem(idx, 'category', e.target.value)}
                      required
                    >
                      <option value="">Select Category</option>
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      className="input"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Estimated Unit Price (INR)</label>
                    <input
                      type="number"
                      min={0.01}
                      step="0.01"
                      className="input"
                      placeholder="e.g., 45000"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(idx, 'unitPrice', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field full">
                    <label className="form-label">Specification Notes (Optional)</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="Model, warranty, or delivery instructions"
                      value={item.notes}
                      onChange={(e) => updateItem(idx, 'notes', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Request Details & Justification</h3>
          <span className="tabular-nums" style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent-primary)' }}>
            Estimated Total: {formatINR(estimatedTotalPaise)}
          </span>
        </div>
        <div className="card-body">
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label" htmlFor="pr-priority">
                Priority Level
              </label>
              <select
                id="pr-priority"
                className="select"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="pr-required-date">
                Required Delivery Date
              </label>
              <input
                id="pr-required-date"
                type="date"
                className="input"
                value={requiredDate}
                onChange={(e) => setRequiredDate(e.target.value)}
                required
              />
            </div>
            <div className="form-field full">
              <label className="form-label" htmlFor="pr-justification">
                Business Justification
              </label>
              <textarea
                id="pr-justification"
                className="textarea"
                placeholder="Explain why this purchase is needed and its departmental impact..."
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                required
                minLength={5}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting || !user?.department}
              onClick={() => handleSave(false)}
            >
              Save as Draft
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting || !user?.department}
              onClick={() => handleSave(true)}
            >
              {submitting ? 'Submitting...' : 'Submit for Approval'}
            </button>
          </div>
        </div>
      </div>
      </form>
    </div>
  );
}
