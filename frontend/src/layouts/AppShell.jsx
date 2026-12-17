import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  CheckSquare,
  ShoppingCart,
  Building2,
  Users,
  FolderKanban,
  Activity,
  UserCog,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getInitials, ROLE_LABELS } from '../utils/formatters';

function getPageTitle(pathname) {
  if (pathname.startsWith('/dashboard')) return 'Executive Dashboard';
  if (pathname === '/requests/new') return 'New Purchase Request';
  if (pathname.startsWith('/requests/')) return 'Purchase Request Details';
  if (pathname.startsWith('/requests')) return 'Purchase Requests';
  if (pathname.startsWith('/approvals')) return 'Department Approval Queue';
  if (pathname.startsWith('/orders/')) return 'Purchase Order Details';
  if (pathname.startsWith('/orders')) return 'Purchase Orders';
  if (pathname.startsWith('/suppliers')) return 'Supplier Directory';
  if (pathname.startsWith('/admin/users')) return 'User & Role Governance';
  if (pathname.startsWith('/admin/catalog')) return 'Departments & Categories';
  if (pathname.startsWith('/admin/audit-logs')) return 'System Audit Logs';
  if (pathname.startsWith('/profile')) return 'Profile & Security';
  return 'ProcureX';
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const role = user?.role;
  const closeMobile = () => setSidebarOpen(false);

  const sections = [
    {
      label: 'Procurement',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
        { to: '/requests', label: 'Purchase Requests', icon: FileText, show: true },
        { to: '/requests/new', label: 'New Request', icon: PlusCircle, show: true }
      ]
    },
    {
      label: 'Operations',
      items: [
        { to: '/approvals', label: 'Approval Queue', icon: CheckSquare, show: role === 'MANAGER' },
        { to: '/orders', label: 'Purchase Orders', icon: ShoppingCart, show: true },
        { to: '/suppliers', label: 'Suppliers', icon: Building2, show: role === 'ADMIN' || role === 'MANAGER' }
      ]
    },
    {
      label: 'Administration',
      items: [
        { to: '/admin/users', label: 'Users & Roles', icon: Users, show: role === 'ADMIN' },
        { to: '/admin/catalog', label: 'Catalog & Depts', icon: FolderKanban, show: role === 'ADMIN' },
        { to: '/admin/audit-logs', label: 'Audit Logs', icon: Activity, show: role === 'ADMIN' }
      ]
    },
    {
      label: 'Account',
      items: [{ to: '/profile', label: 'Profile & Security', icon: UserCog, show: true }]
    }
  ];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={closeMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <span className="brand-icon">PX</span>
            <div>
              <span className="brand-title">ProcureX</span>
              <span className="brand-subtitle">Enterprise Procurement</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-ghost mobile-menu-btn"
            style={{ color: '#cbd5e1', padding: 4 }}
            onClick={closeMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => {
            const visibleItems = section.items.filter((item) => item.show);
            if (!visibleItems.length) return null;
            return (
              <div key={section.label}>
                <div className="nav-section-label">{section.label}</div>
                <div className="nav-list">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/requests'}
                        onClick={closeMobile}
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      >
                        <Icon size={17} />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-card">
            <span className="avatar-circle">{getInitials(user?.name)}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: 13,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {user?.name}
              </div>
              <div style={{ color: 'var(--sidebar-text-muted)', fontSize: 11.5 }}>
                {ROLE_LABELS[role] || role}
                {user?.department?.code ? ` · ${user.department.code}` : ''}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <h1 className="topbar-title">{getPageTitle(location.pathname)}</h1>
          </div>

          <div className="topbar-right">
            {user?.department?.name && (
              <span className="badge badge-info">{user.department.name}</span>
            )}
            <span className="badge badge-neutral">{ROLE_LABELS[role] || role}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
