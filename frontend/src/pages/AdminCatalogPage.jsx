import { useState, useEffect, useCallback } from 'react';
import { PlusCircle, Edit3 } from 'lucide-react';
import { catalogApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useToast } from '../hooks/useToast';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';

export default function AdminCatalogPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [deptModal, setDeptModal] = useState({ open: false, id: null, name: '', code: '', description: '', isActive: true });
  const [catModal, setCatModal] = useState({ open: false, id: null, name: '', description: '', isActive: true });
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [deptRes, catRes] = await Promise.all([
        catalogApi.listDepartments(),
        catalogApi.listCategories()
      ]);
      setDepartments(deptRes.data?.data?.departments || []);
      setCategories(catRes.data?.data?.categories || []);
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const saveDepartment = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: deptModal.name,
        code: deptModal.code,
        description: deptModal.description,
        isActive: deptModal.isActive
      };
      if (deptModal.id) {
        await catalogApi.updateDepartment(deptModal.id, payload);
        toast.success('Department updated');
      } else {
        await catalogApi.createDepartment(payload);
        toast.success('Department created');
      }
      setDeptModal((p) => ({ ...p, open: false }));
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: catModal.name,
        description: catModal.description,
        isActive: catModal.isActive
      };
      if (catModal.id) {
        await catalogApi.updateCategory(catModal.id, payload);
        toast.success('Category updated');
      } else {
        await catalogApi.createCategory(payload);
        toast.success('Category created');
      }
      setCatModal((p) => ({ ...p, open: false }));
      await loadAll();
    } catch (err) {
      toast.error(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading departments and procurement categories..." />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Departments & Categories</h2>
          <p className="page-description">
            Configure organizational departments and standardized procurement item categories.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Departments ({departments.length})</h3>
              <p className="card-subtitle">Cost centers and approval boundaries</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setDeptModal({ open: true, id: null, name: '', code: '', description: '', isActive: true })}
            >
              <PlusCircle size={14} /> Add Department
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Status</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{d.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{d.description}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{d.code}</span>
                    </td>
                    <td>
                      <StatusBadge status={d.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setDeptModal({
                            open: true,
                            id: d._id,
                            name: d.name,
                            code: d.code,
                            description: d.description || '',
                            isActive: d.isActive
                          })
                        }
                      >
                        <Edit3 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Categories ({categories.length})</h3>
              <p className="card-subtitle">Classification for line items and vendors</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setCatModal({ open: true, id: null, name: '', description: '', isActive: true })}
            >
              <PlusCircle size={14} /> Add Category
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Edit</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.description}</div>
                    </td>
                    <td>
                      <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setCatModal({
                            open: true,
                            id: c._id,
                            name: c.name,
                            description: c.description || '',
                            isActive: c.isActive
                          })
                        }
                      >
                        <Edit3 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Department Modal */}
      <Modal
        isOpen={deptModal.open}
        title={deptModal.id ? 'Edit Department' : 'Create Department'}
        onClose={() => setDeptModal((p) => ({ ...p, open: false }))}
      >
        <form onSubmit={saveDepartment} style={{ display: 'grid', gap: 14 }}>
          <div className="form-field">
            <label className="form-label">Department Name</label>
            <input
              type="text"
              className="input"
              value={deptModal.name}
              onChange={(e) => setDeptModal((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Code</label>
            <input
              type="text"
              className="input"
              value={deptModal.code}
              onChange={(e) => setDeptModal((p) => ({ ...p, code: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Description</label>
            <input
              type="text"
              className="input"
              value={deptModal.description}
              onChange={(e) => setDeptModal((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          {deptModal.id && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={deptModal.isActive}
                onChange={(e) => setDeptModal((p) => ({ ...p, isActive: e.target.checked }))}
              />
              Department is Active
            </label>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setDeptModal((p) => ({ ...p, open: false }))}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save Department
            </button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        isOpen={catModal.open}
        title={catModal.id ? 'Edit Category' : 'Create Category'}
        onClose={() => setCatModal((p) => ({ ...p, open: false }))}
      >
        <form onSubmit={saveCategory} style={{ display: 'grid', gap: 14 }}>
          <div className="form-field">
            <label className="form-label">Category Name</label>
            <input
              type="text"
              className="input"
              value={catModal.name}
              onChange={(e) => setCatModal((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Description</label>
            <input
              type="text"
              className="input"
              value={catModal.description}
              onChange={(e) => setCatModal((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          {catModal.id && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={catModal.isActive}
                onChange={(e) => setCatModal((p) => ({ ...p, isActive: e.target.checked }))}
              />
              Category is Active
            </label>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setCatModal((p) => ({ ...p, open: false }))}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Save Category
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
