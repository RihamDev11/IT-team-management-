
import { apiRequest } from '@/services/apiClient';

// A user's role inside a particular workspace.
export type WorkspaceRole = 'manager' | 'developer';

// Workspace information returned by the backend.
export interface Workspace {
  id: number;
  name: string;
  description: string;
  created_by_id: number;
  created_at: string | null;
  current_user_role: WorkspaceRole;
}

// Project information returned by the backend.
export interface Project {
  id: number;
  workspace_id: number;
  name: string;
  description: string;
  created_by_id: number;
  created_at: string | null;
}

// Generic pagination response used by the backend.
export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

// Parameters for paginated requests.
export interface PaginationParams {
  page?: number;
  per_page?: number;
}

/**
 * GET /api/workspaces
 *
 * Returns the workspaces belonging to the authenticated user.
 */
export async function fetchWorkspaces(
  params: PaginationParams = {}
): Promise<PaginatedResponse<Workspace>> {
  const page = params.page ?? 1;
  const perPage = params.per_page ?? 20;

  return apiRequest<PaginatedResponse<Workspace>>(
    `/api/workspaces?page=${page}&per_page=${perPage}`
  );
}

/**
 * POST /api/workspaces
 *
 * Creates a workspace.
 * The authenticated user automatically becomes its manager.
 */
export async function createWorkspace(payload: {
  name: string;
  description?: string;
}): Promise<Workspace> {
  return apiRequest<Workspace>('/api/workspaces', {
    method: 'POST',
    body: payload,
  });
}

/**
 * GET /api/workspaces/:id
 *
 * Returns workspace details and the current user's workspace role.
 */
export async function fetchWorkspace(
  workspaceId: number
): Promise<Workspace> {
  return apiRequest<Workspace>(`/api/workspaces/${workspaceId}`);
}

/**
 * GET /api/workspaces/:id/projects
 *
 * Managers see all workspace projects.
 * Developers see only projects assigned to them.
 */
export async function fetchWorkspaceProjects(
  workspaceId: number,
  params: PaginationParams = {}
): Promise<PaginatedResponse<Project>> {
  const page = params.page ?? 1;
  const perPage = params.per_page ?? 20;

  return apiRequest<PaginatedResponse<Project>>(
    `/api/workspaces/${workspaceId}/projects?page=${page}&per_page=${perPage}`
  );
}

/**
 * POST /api/workspaces/:id/projects
 *
 * Creates a project. Only workspace managers can do this.
 */
export async function createProject(
  workspaceId: number,
  payload: {
    name: string;
    description?: string;
  }
): Promise<Project> {
  return apiRequest<Project>(
    `/api/workspaces/${workspaceId}/projects`,
    {
      method: 'POST',
      body: payload,
    }
  );
}

/**
 * GET /api/projects/:id
 *
 * Returns project details.
 */
export async function fetchProject(
  projectId: number
): Promise<Project> {
  return apiRequest<Project>(`/api/projects/${projectId}`);
}
