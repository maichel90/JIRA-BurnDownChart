import { useState, useEffect, useCallback } from 'react';

const API = ''; // uses Vite proxy in dev; in Docker, calls go to /api directly

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/projects`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setProjects(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  return { projects, loading, error, refresh: fetchProjects };
}

export function useBoards(projectKey) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!projectKey) { setBoards([]); return; }
    setLoading(true);
    setError(null);
    setBoards([]);

    fetch(`${API}/api/projects/${projectKey}/boards`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setBoards)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [projectKey]);

  return { boards, loading, error };
}

export function useSprints(boardId) {
  const [sprints, setSprints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!boardId) { setSprints([]); return; }
    setLoading(true);
    setError(null);
    setSprints([]);

    fetch(`${API}/api/boards/${boardId}/sprints`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setSprints)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [boardId]);

  return { sprints, loading, error };
}

export function useActiveSprint(boardId) {
  const [sprint, setSprint] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!boardId) { setSprint(null); return; }
    setLoading(true);
    setError(null);
    setSprint(null);

    fetch(`${API}/api/boards/${boardId}/sprint/active`)
      .then((res) => {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setSprint)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [boardId]);

  return { sprint, loading, error };
}

export function useSprintIssues(sprintId) {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sprintId) { setIssues([]); return; }
    setLoading(true);
    setError(null);
    setIssues([]);

    fetch(`${API}/api/sprint/${sprintId}/issues`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setIssues)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [sprintId]);

  return { issues, loading, error };
}

export function useBurndown(sprintId, refreshToken) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sprintId) return;
    setLoading(true);
    setError(null);
    setData(null);

    fetch(`${API}/api/burndown/${sprintId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [sprintId, refreshToken]);

  return { data, loading, error };
}
