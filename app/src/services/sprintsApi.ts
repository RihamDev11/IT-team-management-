import { ApiError, apiRequest } from '@/services/apiClient';
import { fetchWorkspaceProjects, type PaginatedResponse } from '@/services/projectsApi';
import { fetchWorkspaces } from '@/services/workspacesApi';

export interface SprintInput {
  name: string;
  goal: string;
  start_date: string;
  end_date: string;
}

interface Sprint extends SprintInput {
  id: number;
  project_id: number;
}

export interface ProjectSprint extends Sprint {
  projectName: string;
}

export async function createSprint(projectId: number, body: SprintInput): Promise<Sprint> {
  const response = await apiRequest<{ sprint: Sprint }>(`/api/projects/${projectId}/sprints`, {
    method: 'POST',
    body,
  });
  return response.sprint;
}

async function fetchAll<T>(fetchPage: (page: number) => Promise<PaginatedResponse<T>>): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let result: PaginatedResponse<T>;
  do {
    result = await fetchPage(page);
    items.push(...result.items);
    page += 1;
  } while (page <= result.pages);
  return items;
}

export async function fetchVisibleSprints(): Promise<ProjectSprint[]> {
  const workspaces = await fetchAll((page) => fetchWorkspaces({ page, per_page: 100 }));
  const sprints: ProjectSprint[] = [];
  for (const workspace of workspaces) {
    const projects = await fetchAll((page) => fetchWorkspaceProjects(workspace.id, page, 100));
    for (const project of projects) {
      try {
        const items = await fetchAll((page) => apiRequest<PaginatedResponse<Sprint>>(
          `/api/projects/${project.id}/sprints?page=${page}&per_page=100`
        ));
        sprints.push(...items.map((sprint) => ({ ...sprint, projectName: project.name })));
      } catch (error) {
        // The list of projects can outlive a permission change or project deletion.
        if (!(error instanceof ApiError) || ![403, 404].includes(error.status)) throw error;
      }
    }
  }

  return sprints.sort((first, second) =>
    second.start_date.localeCompare(first.start_date) || second.id - first.id
  );
}
