import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { authApi, dashboardApi, usersApi } from '../services/endpoints';

vi.mock('../services/endpoints', async () => {
  const actual = await vi.importActual('../services/endpoints');
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      me: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      getRegistrationDepartments: vi.fn().mockResolvedValue({ data: { data: { departments: [] } } })
    },
    dashboardApi: {
      summary: vi.fn(),
      analytics: vi.fn(),
      statusDistribution: vi.fn(),
      recentActivity: vi.fn()
    },
    usersApi: {
      ...actual.usersApi,
      list: vi.fn()
    },
    catalogApi: {
      ...actual.catalogApi,
      listDepartments: vi.fn().mockResolvedValue({ data: { data: { departments: [] } } })
    }
  };
});

function renderWithRouter(initialPath = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('ProcureX Auth, Routing & RBAC Navigation', () => {
  beforeEach(() => {
    dashboardApi.summary.mockResolvedValue({
      data: {
        data: {
          summary: {
            totalRequests: 2,
            draftRequests: 1,
            pendingRequests: 1,
            approvedRequests: 0,
            orderedRequests: 0,
            completedRequests: 0,
            spending: { totalCommittedProcurementPaise: 0, deliveredPaise: 0, estimatedPendingPaise: 500000 },
            recentRequests: []
          }
        }
      }
    });
    dashboardApi.analytics.mockResolvedValue({ data: { data: { analytics: { monthly: [], byDepartment: [] } } } });
    dashboardApi.statusDistribution.mockResolvedValue({ data: { data: { distribution: [] } } });
    dashboardApi.recentActivity.mockResolvedValue({ data: { data: { activities: [] } } });
  });

  it('redirects unauthenticated users to login and signs in successfully', async () => {
    authApi.me.mockRejectedValue(new Error('Unauthorized'));
    authApi.login.mockResolvedValue({
      data: {
        data: {
          user: {
            _id: 'u1',
            name: 'Ananya Iyer',
            email: 'ananya@procurex.local',
            role: 'EMPLOYEE',
            department: { _id: 'd1', name: 'Engineering', code: 'ENG' }
          }
        }
      }
    });

    const user = userEvent.setup();
    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByText('Sign in to ProcureX')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Corporate Email'), 'ananya@procurex.local');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Ananya Iyer/i)).toBeInTheDocument();
    });
  });

  it('blocks EMPLOYEE from accessing Admin routes and hides Admin navigation links', async () => {
    authApi.me.mockResolvedValue({
      data: {
        data: {
          user: {
            _id: 'u1',
            name: 'Ananya Iyer',
            email: 'ananya@procurex.local',
            role: 'EMPLOYEE',
            department: { _id: 'd1', name: 'Engineering', code: 'ENG' }
          }
        }
      }
    });

    renderWithRouter('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    });
    expect(screen.queryByText('Users & Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Approval Queue')).not.toBeInTheDocument();
  });

  it('allows ADMIN to access Users & Roles governance page', async () => {
    authApi.me.mockResolvedValue({
      data: {
        data: {
          user: {
            _id: 'a1',
            name: 'System Admin',
            email: 'admin@procurex.local',
            role: 'ADMIN',
            department: { _id: 'd2', name: 'Finance', code: 'FIN' }
          }
        }
      }
    });
    usersApi.list.mockResolvedValue({
      data: {
        data: { users: [] },
        meta: { page: 1, limit: 10, total: 0, totalPages: 1 }
      }
    });

    renderWithRouter('/admin/users');

    await waitFor(() => {
      expect(screen.getByText('User & Role Governance')).toBeInTheDocument();
    });
    expect(screen.getByText('Audit Logs')).toBeInTheDocument();
  });
});
