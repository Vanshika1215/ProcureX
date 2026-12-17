import { useState, useEffect, useCallback } from 'react';
import { Search, PlusCircle, Edit3, Eye } from 'lucide-react';
import { suppliersApi, catalogApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate } from '../utils/formatters';

const EMPTY_SUPPLIER = {
  name: '',
  code: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  gstNumber: '',
  categories: []
};

export default function SuppliersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '', isActive: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [busy, setBusy] = useState(false);

  const [detailModal, setDetailModal] = useState(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, val]) => val !== ''));
      const res = await suppliersApi.list(params);
      setSuppliers(res.data?.data?.suppliers || []);
      setMeta(res.data?.meta || null);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  useEffect(() => {
    catalogApi
      .listCategories({ activeOnly: true })
      .then((res) => setCategories(res.data?.data?.categories || []))
      .catch(() => setCategories([]));
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_SUPPLIER);
    setModalOpen(true);
  };

  const openEditModal = (sup) => {
    setEditingId(sup._id);
    setForm({
      name: sup.name || '',
      code: sup.code || '',
      contactPerson: sup.contactPerson || '',
      email: sup.email || '',
      phone: sup.phone || '',
      address: sup.address || '',
      gstNumber: sup.gstNumber || '',
      categories: (sup.categories || []).map((c) => c._id || c)
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editingId) {
        await suppliersApi.update(editingId, form);
        toast.success('Supplier updated successfully');
      } else {
        await suppliersApi.create(form);
        toast.success('Supplier created successfully');
      }
      setModalOpen(false);
      await loadSuppliers();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (sup) => {
    try {
      await suppliersApi.updateStatus(sup._id, !sup.isActive);
      toast.success(`Supplier ${sup.isActive ? 'deactivated' : 'activated'}`);
      await loadSuppliers();
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const handleViewDetail = async (supId) => {
    try {
      const res = await suppliersApi.getById(supId);
      setDetailModal(res.data?.data || null);
    } catch (err) {
      toast.error(extractApiError(err).message);
    }
  };

  const toggleCategory = (catId) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(catId)
        ? prev.categories.filter((id) => id !== catId)
        : [...prev.categories, catId]
    }));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Supplier Directory</h2>
          <p className="page-description">
            Verified enterprise vendors, category mappings, and historical purchase order activity.
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <PlusCircle size={16} /> Add Supplier
          </button>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="search-input-wrap">
              <Search size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search name, code, contact, or email..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              />
            </div>

            <select
              className="select"
              style={{ width: 'auto', minWidth: 140 }}
              value={filters.isActive}
              onChange={(e) => setFilters((prev) => ({ ...prev, isActive: e.target.value, page: 1 }))}
            >
              <option value="">All Statuses</option>
              <option value="true">Active Only</option>
              <option value="false">Inactive Only</option>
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
            <LoadingState message="Loading suppliers..." />
          </div>
        ) : suppliers.length === 0 ? (
          <div className="empty-state">
            <h3>No suppliers found</h3>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Code</th>
                  <th>Contact</th>
                  <th>Categories</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((sup) => (
                  <tr key={sup._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{sup.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sup.gstNumber || 'No GST'}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{sup.code}</span>
                    </td>
                    <td>
                      <div>{sup.contactPerson}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {sup.email} · {sup.phone}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(sup.categories || []).map((cat) => (
                          <span key={cat._id} className="badge badge-info">
                            {cat.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={sup.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleViewDetail(sup._id)}
                        >
                          <Eye size={14} /> View
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditModal(sup)}
                            >
                              <Edit3 size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${sup.isActive ? 'btn-danger' : 'btn-success'}`}
                              onClick={() => handleToggleStatus(sup)}
                            >
                              {sup.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination meta={meta} onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))} />
      </div>

      {/* Create/Edit Supplier Modal */}
      <Modal
        isOpen={modalOpen}
        title={editingId ? 'Edit Supplier' : 'Register New Supplier'}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label className="form-label">Supplier Name</label>
            <input
              type="text"
              className="input"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Supplier Code</label>
            <input
              type="text"
              className="input"
              placeholder="SUP-TECH-01"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Contact Person</label>
            <input
              type="text"
              className="input"
              value={form.contactPerson}
              onChange={(e) => setForm((p) => ({ ...p, contactPerson: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Phone</label>
            <input
              type="text"
              className="input"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">GST Number (Optional)</label>
            <input
              type="text"
              className="input"
              value={form.gstNumber}
              onChange={(e) => setForm((p) => ({ ...p, gstNumber: e.target.value }))}
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Address</label>
            <input
              type="text"
              className="input"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              required
            />
          </div>
          <div className="form-field full">
            <label className="form-label">Categories Supplied</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {categories.map((cat) => {
                const selected = form.categories.includes(cat._id);
                return (
                  <button
                    key={cat._id}
                    type="button"
                    className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleCategory(cat._id)}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving...' : editingId ? 'Update Supplier' : 'Create Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Supplier Details & PO History Modal */}
      <Modal
        isOpen={Boolean(detailModal)}
        title={detailModal?.supplier?.name || 'Supplier Details'}
        onClose={() => setDetailModal(null)}
        size="lg"
      >
        {detailModal && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'grid', gap: 6, fontSize: 13.5 }}>
              <div>
                <strong>Code:</strong> {detailModal.supplier.code} ·{' '}
                <StatusBadge status={detailModal.supplier.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </div>
              <div>
                <strong>Contact:</strong> {detailModal.supplier.contactPerson} ({detailModal.supplier.email},{' '}
                {detailModal.supplier.phone})
              </div>
              <div>
                <strong>Address:</strong> {detailModal.supplier.address}
              </div>
            </div>

            <div>
              <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Recent Purchase Orders</h4>
              {!detailModal.purchaseOrders?.length ? (
                <div style={{ color: 'var(--text-muted)' }}>No purchase orders issued to this supplier yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>PO #</th>
                        <th>Department</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailModal.purchaseOrders.map((po) => (
                        <tr key={po._id}>
                          <td style={{ fontWeight: 600 }}>{po.orderNumber}</td>
                          <td>{po.department?.name || '—'}</td>
                          <td>{formatDate(po.orderDate)}</td>
                          <td>
                            <StatusBadge status={po.status} />
                          </td>
                          <td className="tabular-nums">{formatINR(po.totalAmountPaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
