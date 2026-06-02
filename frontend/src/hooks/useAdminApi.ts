import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { adminApi, type Project, type Attempt } from '../lib/api';

export function useAdminApi(adminKey: string) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [allAttempts, setAllAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async (): Promise<Project[]> => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.getProjects(adminKey);
      const list = data.projects || [];
      setProjects(list);
      return list;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      toast.error(msg);
      return [];
    } finally {
      setLoading(false);
    }
  }, [adminKey]);

  const loadAllAttempts = useCallback(async (projectsList: Project[]) => {
    const results: Attempt[] = [];
    for (const p of projectsList) {
      try {
        const data = await adminApi.getAttempts(p.id, adminKey);
        results.push(...(data.attempts || []).map(a => ({ ...a, projectId: p.id })));
      } catch { /* continuar con los demás proyectos */ }
    }
    results.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    setAllAttempts(results);
  }, [adminKey]);

  const rotateSecret = useCallback(async (projectId: string) => {
    try {
      await adminApi.rotateSecret(projectId, adminKey);
      toast.success(`Secret rotado para ${projectId}`);
      const list = await loadProjects();
      return list;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
    }
  }, [adminKey, loadProjects]);

  const createProject = useCallback(async (name: string, projectId: string): Promise<boolean> => {
    try {
      const data = await adminApi.createProject(adminKey, {
        name,
        projectId: projectId.toLowerCase(),
        allowedOrigins: ['*'],
        allowedChainIds: [31337, 11155111],
      });
      toast.success(`Proyecto "${data.project.id}" creado`);
      await loadProjects();
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
      return false;
    }
  }, [adminKey, loadProjects]);

  const refreshData = useCallback(async (projectsList?: Project[]) => {
    const list = projectsList ?? await loadProjects();
    await loadAllAttempts(list);
  }, [loadProjects, loadAllAttempts]);

  return {
    projects,
    allAttempts,
    loading,
    error,
    loadProjects,
    loadAllAttempts,
    rotateSecret,
    createProject,
    refreshData,
  };
}
