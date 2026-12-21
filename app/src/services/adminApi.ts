
import { apiRequest } from '@/services/apiClient';
import type { User, UserRole } from '@/services/authApi';
import type {
  PaginatedResponse,
  PaginationParams,
} from '@/services/workspacesApi';

/**
 * GET /api/admin/users
 *
 * Returns all registered users.
 * Only system administrators can access this endpoint.
 */
export async function fetchAdminUsers(
  params: PaginationParams = {}
): Promise<PaginatedResponse<User>> {
  const page = params.page ?? 1;
  const perPage = params.per_page ?? 20;

  return apiRequest<PaginatedResponse<User>>(
    `/api/admin/users?page=${page}&per_page=${perPage}`
  );
}

/**
 * PATCH /api/admin/users/:id/role
 *
 * Changes a user's global role.
 * Only administrators can promote Developers to Managers
 * or demote Managers to Developers.
 */
export async function updateUserRole(
  userId: number,
  role: Extract<UserRole, 'manager' | 'developer'>
): Promise<{
  message: string;
  user: User;
}> {
  return apiRequest<{
    message: string;
    user: User;
  }>(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: { role },
  });
}
