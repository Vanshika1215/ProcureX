import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  ShoppingCart,
  IndianRupee,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { dashboardApi } from '../services/endpoints';
import { extractApiError } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import LoadingState from '../components/ui/LoadingState';
import { formatINR, formatDate, formatDateTime } from '../utils/formatters';

const STATUS_COLORS = {
  DRAFT: '#94a3b8',
  SUBMITTED: '#f59e0b',
  APPROVED: '#2563eb',
  REJECTED: '#ef4444',
  ORDERED: '#7c3aed',
  COMPLETED: '#16a34a',
  CANCELLED: '#dc2626'
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState({ monthly: [], byDepartment: [] });
  const [distribution, setDistribution] = useState([]);
  const [activities, setActivities] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [sumRes, anaRes, distRes, actRes] = await Promise.all([
          dashboardApi.summary(),
          dashboardApi.analytics(),
          dashboardApi.statusDistribution(),
          dashboardApi.recentActivity()
        ]);
        if (!active) return;
        setSummary(sumRes.data?.data?.summary || null);
        setAnalytics(anaRes.data?.data?.analytics || { monthly: [], byDepartment: [] });
        setDistribution(distRes.data?.data?.distribution || []);
        setActivities(actRes.data?.data?.activities || []);
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingState message="Loading procurement dashboard & analytics..." />;
  }

  if (error) {
    return (
      <div className="alert alert-danger" role="alert">
        {error}
      </div>
    );
  }

  const role = user?.role;
  const spending = summary?.spending || {};
  const monthlyChartData = (analytics.monthly || []).map((m) => ({
    label: m.label,
    Estimated: Math.round((m.estimatedPaise || 0) / 100),
    Committed: Math.round((m.totalCommittedPaise || 0) / 100),
    Delivered: Math.round((m.deliveredPaise || 0) / 100)
  }));

  const pieData = (distribution || []).filter((item) => item.count > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-heading">Welcome back, {user?.name}</h2>
          <p className="page-description">
            {role === 'ADMIN' && 'Enterprise-wide procurement spend, orders, and vendor governance overview.'}
            {role === 'MANAGER' &&
              `Departmental approval pipeline and spend metrics${
                user?.department?.name ? ` for ${user.department.name}` : ''
              }.`}
            {role === 'EMPLOYEE' && 'Track your submitted requisitions, approvals, and fulfillment progress.'}
          </p>
        </div>
        <div className="page-actions">
          {role === 'MANAGER' && (
            <Link to="/approvals" className="btn btn-secondary">
              Review Queue ({summary?.pendingRequests || 0})
            </Link>
          )}
          <Link to="/requests/new" className="btn btn-primary">
            New Purchase Request
          </Link>
        </div>
      </div>

      {/* Role-specific KPI Grid */}
      <div className="kpi-grid">
        {role === 'EMPLOYEE' && (
          <>
            <StatCard
              label="Total Requests"
              value={summary?.totalRequests ?? 0}
              meta={`${summary?.draftRequests ?? 0} drafts saved`}
              icon={FileText}
            />
            <StatCard
              label="Pending Review"
              value={summary?.pendingRequests ?? 0}
              meta={formatINR(spending.estimatedPendingPaise)}
              icon={Clock}
            />
            <StatCard
              label="Approved & Ordered"
              value={(summary?.approvedRequests ?? 0) + (summary?.orderedRequests ?? 0)}
              meta={`${summary?.completedRequests ?? 0} completed`}
              icon={CheckCircle2}
            />
            <StatCard
              label="Committed Procurement"
              value={formatINR(spending.totalCommittedProcurementPaise)}
              meta={`${formatINR(spending.deliveredPaise)} delivered`}
              icon={IndianRupee}
            />
          </>
        )}

        {role === 'MANAGER' && (
          <>
            <StatCard
              label="Awaiting My Approval"
              value={summary?.pendingRequests ?? 0}
              meta={formatINR(spending.estimatedPendingPaise)}
              icon={Clock}
            />
            <StatCard
              label="Approved Awaiting PO"
              value={summary?.approvedRequests ?? 0}
              meta={formatINR(spending.approvedAwaitingOrderPaise)}
              icon={CheckCircle2}
            />
            <StatCard
              label="Department Requests"
              value={summary?.totalRequests ?? 0}
              meta={`${summary?.orderedRequests ?? 0} ordered · ${summary?.completedRequests ?? 0} completed`}
              icon={FileText}
            />
            <StatCard
              label="Department Committed"
              value={formatINR(spending.totalCommittedProcurementPaise)}
              meta={`${formatINR(spending.deliveredPaise)} delivered`}
              icon={IndianRupee}
            />
          </>
        )}

        {role === 'ADMIN' && (
          <>
            <StatCard
              label="Committed Procurement"
              value={formatINR(spending.totalCommittedProcurementPaise)}
              meta={`${formatINR(spending.deliveredPaise)} delivered`}
              icon={IndianRupee}
            />
            <StatCard
              label="Approved Awaiting PO"
              value={summary?.approvedRequests ?? 0}
              meta={formatINR(spending.approvedAwaitingOrderPaise)}
              icon={FileText}
            />
            <StatCard
              label="Active Purchase Orders"
              value={summary?.activeOrders ?? 0}
              meta={`${summary?.totalOrders ?? 0} total orders`}
              icon={ShoppingCart}
            />
            <StatCard
              label="Active Suppliers & Users"
              value={`${summary?.activeSuppliers ?? 0} / ${summary?.activeUsers ?? 0}`}
              meta={`${summary?.totalUsers ?? 0} total accounts`}
              icon={Users}
            />
          </>
        )}
      </div>

      {/* Analytics Charts */}
      <div className="grid-charts">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">6-Month Spend Trend (INR)</h3>
              <p className="card-subtitle">Estimated requisitions vs committed & delivered orders</p>
            </div>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) =>
                    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
                      value
                    )
                  }
                />
                <Legend />
                <Bar dataKey="Estimated" fill="#93c5fd" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Committed" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Delivered" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Request Pipeline</h3>
              <p className="card-subtitle">Status distribution across scoped requests</p>
            </div>
          </div>
          <div className="card-body" style={{ height: 300 }}>
            {pieData.length === 0 ? (
              <div className="empty-state">No request data available yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Manager Priority Queue */}
      {role === 'MANAGER' && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Priority Approval Queue</h3>
              <p className="card-subtitle">Submitted departmental requests sorted by required delivery date</p>
            </div>
            <Link to="/approvals" className="btn btn-secondary btn-sm">
              Open Full Queue <ArrowRight size={14} />
            </Link>
          </div>
          {!summary?.priorityQueue?.length ? (
            <div className="empty-state">All departmental requests are reviewed.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Request #</th>
                    <th>Requester</th>
                    <th>Priority</th>
                    <th>Required By</th>
                    <th>Estimated</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.priorityQueue.map((req) => (
                    <tr key={req._id}>
                      <td>
                        <Link to={`/requests/${req._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                          {req.requestNumber}
                        </Link>
                      </td>
                      <td>{req.employee?.name || '—'}</td>
                      <td>
                        <StatusBadge status={req.priority} />
                      </td>
                      <td>{formatDate(req.requiredDate)}</td>
                      <td className="tabular-nums">{formatINR(req.estimatedTotalPaise)}</td>
                      <td>
                        <Link to={`/requests/${req._id}`} className="btn btn-primary btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Admin Department Spend Breakdown */}
      {role === 'ADMIN' && analytics.byDepartment?.length > 0 && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Spend by Department</h3>
              <p className="card-subtitle">Non-cancelled purchase order totals across departments</p>
            </div>
            <Building2 size={18} color="var(--text-muted)" />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Orders</th>
                  <th>Committed Spend</th>
                  <th>Delivered Spend</th>
                </tr>
              </thead>
              <tbody>
                {analytics.byDepartment.map((row) => (
                  <tr key={row.departmentId || row.departmentCode}>
                    <td style={{ fontWeight: 600 }}>{row.departmentName}</td>
                    <td>
                      <span className="badge badge-neutral">{row.departmentCode}</span>
                    </td>
                    <td className="tabular-nums">{row.orderCount}</td>
                    <td className="tabular-nums">{formatINR(row.totalPaise)}</td>
                    <td className="tabular-nums">{formatINR(row.deliveredPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bottom Panels: Recent Requests & Activity */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Purchase Requests</h3>
            <Link to="/requests" className="btn btn-ghost btn-sm">
              View All
            </Link>
          </div>
          {!summary?.recentRequests?.length ? (
            <div className="empty-state">No purchase requests found.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Status</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.recentRequests.map((req) => (
                    <tr key={req._id}>
                      <td>
                        <Link to={`/requests/${req._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                          {req.requestNumber}
                        </Link>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {req.employee?.name} · {formatDate(req.createdAt)}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="tabular-nums">{formatINR(req.estimatedTotalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Activity</h3>
            {role === 'ADMIN' && (
              <Link to="/admin/audit-logs" className="btn btn-ghost btn-sm">
                Full Logs
              </Link>
            )}
          </div>
          <div className="card-body">
            {!activities.length ? (
              <div className="empty-state" style={{ padding: 20 }}>
                No activity recorded yet.
              </div>
            ) : (
              <div className="timeline">
                {activities.slice(0, 6).map((item) => (
                  <div key={item._id} className="timeline-item">
                    <span className="timeline-dot" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{item.description}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {item.user?.name || 'System'} · {formatDateTime(item.timestamp)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
