
import { apiRequest } from '@/services/apiClient';

// A user's global role.
export type WorkspaceRole = 'admin' | 'manager' | 'developer';

export interface Workspace {
  id: number;
  name: string;
  description: string | null;
  created_by_id: number | null;
  created_at: string | null;
  current_user_role: WorkspaceRole;
}

export interface WorkspaceMember {
  id: number;
  workspace_id: number;
  user_id: number;
  role: 'manager' | 'developer';
  created_at: string | null;
  user: {
    id: number;
    email: string;
    full_name: string;
    role: WorkspaceRole;
    is_active: boolean;
    created_at: string | null;
  } | null;
}

export interface Project {
  id: number;
  workspace_id: number;
  name: string;
  description: string | null;
  created_by_id: number | null;
  created_at: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

export interface PaginationParams {
  page?: number;
  per_page?: number;
}

// GET /api/workspaces
export async function fetchWorkspaces(
  params: PaginationParams = {}
): Promise<PaginatedResponse<Workspace>> {
  const page = params.page ?? 1;
  const perPage = params.per_page ?? 20;

  return apiRequest<PaginatedResponse<Workspace>>(
    `/api/workspaces?page=${page}&per_page=${perPage}`
  );
}

// POST /api/workspaces
export async function createWorkspace(payload: {
  name: string;
  description?: string;
}): Promise<Workspace> {
  const response = await apiRequest<{ workspace: Workspace }>(
    '/api/workspaces',
    {
      method: 'POST',
      body: payload,
    }
  );

  return response.workspace;
}

// GET /api/workspaces/:id
export async function fetchWorkspace(
  workspaceId: number
): Promise<Workspace> {
  const response = await apiRequest<{ workspace: Workspace }>(
    `/api/workspaces/${workspaceId}`
  );

  return response.workspace;
}

// GET /api/workspaces/:id/projects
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

// POST /api/workspaces/:id/projects
export async function createProject(
  workspaceId: number,
  payload: {
    name: string;
    description?: string;
  }
): Promise<Project> {
  const response = await apiRequest<{ project: Project }>(
    `/api/workspaces/${workspaceId}/projects`,
    {
      method: 'POST',
      body: payload,
    }
  );

  return response.project;
}

// GET /api/workspaces/:id/members
export async function fetchWorkspaceMembers(
  workspaceId: number,
  params: PaginationParams = {}
): Promise<PaginatedResponse<WorkspaceMember>> {
  const page = params.page ?? 1;
  const perPage = params.per_page ?? 100;

  return apiRequest<PaginatedResponse<WorkspaceMember>>(
    `/api/workspaces/${workspaceId}/members?page=${page}&per_page=${perPage}`
  );
}

// POST /api/workspaces/:id/members
// Adds an existing user using their email address.
export async function addWorkspaceMember(
  workspaceId: number,
  email: string
): Promise<WorkspaceMember> {
  const response = await apiRequest<{ member: WorkspaceMember }>(
    `/api/workspaces/${workspaceId}/members`,
    {
      method: 'POST',
      body: {
        email,
      },
    }
  );

  return response.member;
}

// DELETE /api/workspaces/:id/members/:userId
export async function removeWorkspaceMember(
  workspaceId: number,
  userId: number
): Promise<void> {
  await apiRequest<{ message: string }>(
    `/api/workspaces/${workspaceId}/members/${userId}`,
    {
      method: 'DELETE',
    }
  );
}
