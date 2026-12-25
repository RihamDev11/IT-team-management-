
import { apiRequest } from '@/services/apiClient';

export interface Project {
  id: number;
  workspace_id: number;
  name: string;
  description: string | null;
  created_by_id: number | null;
  created_at: string | null;
  can_create_sprints?: boolean;
}

export interface ProjectMember {
  id: number;
  project_id: number;
  user_id: number;
  created_at: string | null;
  user: {
    id: number;
    name?: string;
    full_name?: string;
    email: string;
    role: 'admin' | 'manager' | 'developer';
    is_active?: boolean;
    created_at?: string | null;
  } | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

// GET /api/workspaces/:workspaceId/projects
export async function fetchWorkspaceProjects(
  workspaceId: number,
  page = 1,
  perPage = 20
): Promise<PaginatedResponse<Project>> {
  return apiRequest<PaginatedResponse<Project>>(
    `/api/workspaces/${workspaceId}/projects?page=${page}&per_page=${perPage}`
  );
}

// POST /api/workspaces/:workspaceId/projects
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

// GET /api/projects/:projectId
export async function fetchProject(
  projectId: number
): Promise<Project> {
  const response = await apiRequest<{ project: Project }>(
    `/api/projects/${projectId}`
  );

  return response.project;
}

// PATCH /api/projects/:projectId
export async function updateProject(
  projectId: number,
  payload: {
    name?: string;
    description?: string;
  }
): Promise<Project> {
  const response = await apiRequest<{ project: Project }>(
    `/api/projects/${projectId}`,
    {
      method: 'PATCH',
      body: payload,
    }
  );

  return response.project;
}

// DELETE /api/projects/:projectId
export async function deleteProject(
  projectId: number
): Promise<void> {
  await apiRequest<{ message: string }>(
    `/api/projects/${projectId}`,
    {
      method: 'DELETE',
    }
  );
}

// GET /api/projects/:projectId/members
export async function fetchProjectMembers(
  projectId: number,
  page = 1,
  perPage = 20
): Promise<PaginatedResponse<ProjectMember>> {
  return apiRequest<PaginatedResponse<ProjectMember>>(
    `/api/projects/${projectId}/members?page=${page}&per_page=${perPage}`
  );
}

// POST /api/projects/:projectId/members
// Automatically adds workspace membership if necessary.
export async function addProjectMember(
  projectId: number,
  email: string
): Promise<ProjectMember> {
  const response = await apiRequest<{
    message: string;
    member: ProjectMember;
  }>(
    `/api/projects/${projectId}/members`,
    {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
      },
    }
  );

  return response.member;
}

// DELETE /api/projects/:projectId/members/:userId
export async function removeProjectMember(
  projectId: number,
  userId: number
): Promise<void> {
  await apiRequest<{ message: string }>(
    `/api/projects/${projectId}/members/${userId}`,
    {
      method: 'DELETE',
    }
  );
}
