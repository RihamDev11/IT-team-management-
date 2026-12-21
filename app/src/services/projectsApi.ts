
import { apiRequest } from '@/services/apiClient';

export interface Project {
  id: number;
  workspace_id: number;
  name: string;
  description: string | null;
  created_by_id: number | null;
  created_at: string | null;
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
  } | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
}

// List projects in a workspace.
export async function fetchWorkspaceProjects(
  workspaceId: number,
  page = 1,
  perPage = 20
): Promise<PaginatedResponse<Project>> {
  return apiRequest<PaginatedResponse<Project>>(
    `/api/workspaces/${workspaceId}/projects?page=${page}&per_page=${perPage}`
  );
}

// Create a project.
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

// Fetch project details.
export async function fetchProject(
  projectId: number
): Promise<Project> {
  const response = await apiRequest<{ project: Project }>(
    `/api/projects/${projectId}`
  );

  return response.project;
}

// Update a project.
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

// Delete a project.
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

// Fetch project members.
export async function fetchProjectMembers(
  projectId: number,
  page = 1,
  perPage = 20
): Promise<PaginatedResponse<ProjectMember>> {
  return apiRequest<PaginatedResponse<ProjectMember>>(
    `/api/projects/${projectId}/members?page=${page}&per_page=${perPage}`
  );
}

// Assign a workspace member to a project.
export async function addProjectMember(
  projectId: number,
  userId: number
): Promise<ProjectMember> {
  const response = await apiRequest<{ member: ProjectMember }>(
    `/api/projects/${projectId}/members`,
    {
      method: 'POST',
      body: {
        user_id: userId,
      },
    }
  );

  return response.member;
}

// Remove a project member.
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
