import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/authContextValue';
import RequestFormPage from '../pages/RequestFormPage';
import { catalogApi, requestsApi } from '../services/endpoints';

vi.mock('../services/endpoints', async () => {
  const actual = await vi.importActual('../services/endpoints');
  return {
    ...actual,
    catalogApi: {
      ...actual.catalogApi,
      listCategories: vi.fn()
    },
    requestsApi: {
      ...actual.requestsApi,
      create: vi.fn()
    }
  };
});

describe('RequestFormPage Line Item Builder', () => {
  beforeEach(() => {
    catalogApi.listCategories.mockResolvedValue({
      data: {
        data: {
          categories: [{ _id: 'cat1', name: 'IT Hardware' }]
        }
      }
    });
    requestsApi.create.mockResolvedValue({
      data: { data: { request: { _id: 'req123' } } }
    });
  });

  it('computes live line totals and submits purchase request payload', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/requests/new']}>
        <ToastProvider>
          <AuthContext.Provider
            value={{
              user: {
                _id: 'u1',
                name: 'Ananya',
                role: 'EMPLOYEE',
                department: { _id: 'd1', name: 'Engineering' }
              }
            }}
          >
            <Routes>
              <Route path="/requests/new" element={<RequestFormPage />} />
              <Route path="/requests/:id" element={<div>Request Detail View</div>} />
            </Routes>
          </AuthContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/MacBook Pro/i)).toBeInTheDocument();
    });

    await user.type(screen.getByPlaceholderText(/MacBook Pro/i), 'Ergonomic Keyboard');
    // Locate quantity & price inputs
    const numberInputs = screen.getAllByRole('spinbutton');
    await user.clear(numberInputs[0]);
    await user.type(numberInputs[0], '2');
    await user.type(numberInputs[1], '5000');

    expect(screen.getByText(/Estimated Total:/i)).toHaveTextContent('₹10,000');

    await user.type(screen.getByLabelText(/Business Justification/i), 'Required for engineering team');
    await user.click(screen.getByRole('button', { name: /Submit for Approval/i }));

    await waitFor(() => {
      expect(requestsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          justification: 'Required for engineering team',
          submit: true,
          items: [
            expect.objectContaining({
              itemName: 'Ergonomic Keyboard',
              category: 'cat1',
              quantity: 2,
              unitPrice: 5000
            })
          ]
        })
      );
    });
  });
});
