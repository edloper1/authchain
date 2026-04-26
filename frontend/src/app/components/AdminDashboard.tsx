import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Link2,
  LayoutDashboard,
  FolderKanban,
  Clock,
  FileText,
  Settings,
  Copy,
  Eye,
  EyeOff,
  TrendingUp,
  Users,
  CheckCircle,
  XCircle,
  Menu,
  X,
  ChevronRight,
  RefreshCw,
  Link as LinkIcon,
  Plus,
  KeyRound,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

type NavItemId = 'overview' | 'projects' | 'attempts' | 'logs' | 'settings';

type Attempt = {
  status: 'ok' | 'error';
  stage: string;
  detail: string;
  at: string;
  projectId: string;
};

type Project = {
  id: string;
  name: string;
  secret?: string;
  allowedOrigins?: string[];
  allowedChainIds?: number[];
};

const navItems: { id: NavItemId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="size-5" /> },
  { id: 'projects', label: 'Projects', icon: <FolderKanban className="size-5" /> },
  { id: 'attempts', label: 'Attempts', icon: <Clock className="size-5" /> },
  { id: 'logs', label: 'Logs', icon: <FileText className="size-5" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="size-5" /> },
];

const MiniSparkline = ({ data }: { data: number[] }) => (
  <svg width="60" height="24" className="inline-block">
    <polyline
      points={data.map((v, i) => `${(i / (data.length - 1)) * 60},${24 - (v / Math.max(...data, 1)) * 24}`).join(' ')}
      fill="none" stroke="currentColor" strokeWidth="2"
      className="text-blue-400"
    />
  </svg>
);

export default function AdminDashboard() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeNav, setActiveNav] = useState<NavItemId>('overview');
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [allAttempts, setAllAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [expandedAttempt, setExpandedAttempt] = useState<string | null>(null);

  // New project form
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);

  const headers = useCallback(() => ({
    'Content-Type': 'application/json',
    'x-admin-key': adminKey,
  }), [adminKey]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/projects', { headers: headers() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error cargando proyectos');
      setProjects(data.projects || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [headers]);

  const loadAllAttempts = useCallback(async (projectsList: Project[]) => {
    const results: Attempt[] = [];
    for (const p of projectsList) {
      try {
        const res = await fetch(`/api/admin/projects/${encodeURIComponent(p.id)}/attempts`, { headers: headers() });
        if (res.ok) {
          const data = await res.json();
          const attempts = (data.attempts || []) as Attempt[];
          results.push(...attempts.map((a: Attempt) => ({ ...a, projectId: p.id })));
        }
      } catch { /* continuar con los demás proyectos */ }
    }
    results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    setAllAttempts(results);
  }, [headers]);

  const authenticate = async () => {
    if (!adminKeyInput.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/projects', {
        headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKeyInput.trim() },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Clave incorrecta');
      }
      setAdminKey(adminKeyInput.trim());
      setIsAuthenticated(true);
      const data = await res.json();
      const projectsList = data.projects || [];
      setProjects(projectsList);
      await loadAllAttempts(projectsList);
      toast.success('Admin autenticado correctamente');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const rotateSecret = async (projectId: string) => {
    try {
      const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/rotate-secret`, {
        method: 'POST',
        headers: headers(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(`Secret rotado para ${projectId}`);
      await loadProjects();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
    }
  };

  const createProject = async () => {
    if (!newProjectName || !newProjectId) {
      toast.error('Nombre y Project ID son requeridos');
      return;
    }
    setCreatingProject(true);
    try {
      const res = await fetch('/api/admin/projects', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          name: newProjectName,
          projectId: newProjectId.toLowerCase(),
          allowedOrigins: ['*'],
          allowedChainIds: [31337, 11155111],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      toast.success(`Proyecto "${data.project.id}" creado`);
      setShowNewProject(false);
      setNewProjectName('');
      setNewProjectId('');
      await loadProjects();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
    } finally {
      setCreatingProject(false);
    }
  };

  const refreshData = useCallback(async () => {
    await loadProjects();
    await loadAllAttempts(projects);
  }, [loadProjects, loadAllAttempts, projects]);

  useEffect(() => {
    if (isAuthenticated) {
      loadAllAttempts(projects);
    }
  }, [projects, isAuthenticated, loadAllAttempts]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copiado al portapapeles', { duration: 2000 });
  };



  const timeAgo = (at: string) => {
    const diff = Date.now() - new Date(at).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'ahora';
    if (mins < 60) return `${mins} min atrás`;
    return `${Math.floor(mins / 60)} h atrás`;
  };

  // Metrics calculadas desde datos reales
  const totalAttempts = allAttempts.length;
  const successCount = allAttempts.filter(a => a.status === 'ok').length;
  const successRate = totalAttempts ? ((successCount / totalAttempts) * 100).toFixed(1) : '0.0';

  // Chart data: últimos 7 días
  const chartData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dayStr = d.toDateString();
    const dayAttempts = allAttempts.filter(a => new Date(a.at).toDateString() === dayStr);
    return {
      day: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()],
      successful: dayAttempts.filter(a => a.status === 'ok').length,
      failed: dayAttempts.filter(a => a.status === 'error').length,
    };
  });

  const sparklineData = chartData.map(d => d.successful);

  // Login screen
  if (!isAuthenticated) {
    return (
      <div className="h-full w-full bg-[#0F172A] flex items-center justify-center p-6 overflow-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-800 p-8 shadow-2xl shadow-blue-500/10"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="size-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
              <Link2 className="size-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">AuthBlock Admin</h1>
              <p className="text-slate-400 text-sm">Panel de administración</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Admin API Key
              </label>
              <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl p-3">
                <KeyRound className="size-5 text-slate-400 flex-shrink-0" />
                <input
                  type={apiKeyVisible ? 'text' : 'password'}
                  value={adminKeyInput}
                  onChange={e => setAdminKeyInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && authenticate()}
                  placeholder="Ingresa tu ADMIN_API_KEY"
                  className="flex-1 bg-transparent text-white placeholder-slate-500 outline-none text-sm font-mono"
                />
                <button onClick={() => setApiKeyVisible(!apiKeyVisible)} className="p-1 hover:bg-slate-700 rounded">
                  {apiKeyVisible ? <EyeOff className="size-4 text-slate-400" /> : <Eye className="size-4 text-slate-400" />}
                </button>
              </div>
            </div>

            <motion.button
              onClick={authenticate}
              disabled={loading || !adminKeyInput.trim()}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-all flex items-center justify-center gap-2"
              whileHover={{ scale: loading ? 1 : 1.02 }}
              whileTap={{ scale: loading ? 1 : 0.98 }}
            >
              {loading ? <Loader2 className="size-5 animate-spin" /> : <KeyRound className="size-5" />}
              {loading ? 'Verificando...' : 'Acceder al panel'}
            </motion.button>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center gap-2">
              <AlertCircle className="size-4 text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#0F172A] flex overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            className="w-[280px] bg-slate-900 border-r border-slate-800 flex flex-col flex-shrink-0"
          >
            <div className="p-6 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="size-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
                  <Link2 className="size-6 text-white" />
                </div>
                <div>
                  <h1 className="text-white font-bold text-lg">AuthBlock</h1>
                  <p className="text-slate-400 text-xs">Admin Dashboard</p>
                </div>
              </div>
            </div>

            <nav className="flex-1 p-4 space-y-1">
              {navItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    activeNav === item.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span className="font-medium">{item.label}</span>
                  {activeNav === item.id && <ChevronRight className="size-4 ml-auto" />}
                </button>
              ))}
            </nav>

            {/* API Key display */}
            <div className="p-4 border-t border-slate-800">
              <p className="text-xs text-slate-400 mb-2">Admin Key activa</p>
              <div className="flex items-center gap-2 bg-slate-800 rounded-lg p-3">
                <code className="flex-1 text-xs text-slate-300 font-mono overflow-hidden">
                  {apiKeyVisible ? adminKey : '••••••••••••••••••••••••••••'}
                </code>
                <button onClick={() => setApiKeyVisible(!apiKeyVisible)} className="p-1 hover:bg-slate-700 rounded transition-colors">
                  {apiKeyVisible ? <EyeOff className="size-4 text-slate-400" /> : <Eye className="size-4 text-slate-400" />}
                </button>
                <button onClick={() => copyToClipboard(adminKey)} className="p-1 hover:bg-slate-700 rounded transition-colors">
                  <Copy className="size-4 text-slate-400" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
              {sidebarOpen ? <X className="size-5 text-slate-400" /> : <Menu className="size-5 text-slate-400" />}
            </button>
            <h2 className="text-2xl font-bold text-white capitalize">{activeNav}</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={refreshData}
              disabled={loading}
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
              title="Refrescar datos"
            >
              <RefreshCw className={`size-5 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-green-500/10 border border-green-500/30 rounded-full">
              <div className="size-2 bg-green-400 rounded-full animate-pulse" />
              <span className="text-green-400 text-sm font-medium">Live</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 p-6">
            {/* Main area */}
            <div className="xl:col-span-3 space-y-6">

              {/* Metric Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-slate-400 text-sm">Total Intentos</p>
                    <MiniSparkline data={sparklineData.length ? sparklineData : [0]} />
                  </div>
                  <p className="text-3xl font-bold text-white">{totalAttempts.toLocaleString()}</p>
                  <p className="text-xs text-slate-500 mt-1">Últimos 7 días</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-slate-400 text-sm">Tasa de Éxito</p>
                    <TrendingUp className="size-5 text-green-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{successRate}%</p>
                  <p className="text-xs text-slate-500 mt-1">{successCount} exitosos</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-slate-400 text-sm">Proyectos</p>
                    <Users className="size-5 text-blue-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{projects.length}</p>
                  <p className="text-xs text-slate-500 mt-1">Activos</p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-slate-400 text-sm">Fallidos</p>
                    <LinkIcon className="size-5 text-red-400" />
                  </div>
                  <p className="text-3xl font-bold text-white">{totalAttempts - successCount}</p>
                  <p className="text-xs text-slate-500 mt-1">Rechazados / error</p>
                </div>
              </div>

              {/* Line Chart */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-6">Intentos de Auth (últimos 7 días)</h3>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="day" stroke="#64748b" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '12px' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px', padding: '12px' }}
                      labelStyle={{ color: '#e2e8f0', fontWeight: 'bold' }}
                      itemStyle={{ color: '#cbd5e1', fontSize: '12px' }}
                    />
                    <Line type="monotone" dataKey="successful" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} name="Exitosos" />
                    <Line type="monotone" dataKey="failed" stroke="#ef4444" strokeWidth={2} dot={{ fill: '#ef4444', r: 4 }} name="Fallidos" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Attempts Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Intentos Recientes</h3>
                  <span className="text-xs text-slate-500">{allAttempts.length} total</span>
                </div>

                {allAttempts.length === 0 ? (
                  <div className="p-12 text-center">
                    <Clock className="size-12 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400">No hay intentos registrados aún</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-800/50">
                          {['Proyecto', 'Etapa', 'Estado', 'Detalle', 'Hace', 'Acción'].map(h => (
                            <th key={h} className="text-left px-6 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {allAttempts.slice(0, 50).map((attempt, idx) => {
                          const key = `${attempt.projectId}-${attempt.at}-${idx}`;
                          return (
                            <tr key={key}>
                              <td className="px-6 py-4">
                                <code className="text-sm text-slate-300 font-mono">{attempt.projectId}</code>
                              </td>
                              <td className="px-6 py-4">
                                <code className="text-xs text-blue-300 font-mono bg-blue-500/10 px-2 py-1 rounded">
                                  {attempt.stage}
                                </code>
                              </td>
                              <td className="px-6 py-4">
                                {attempt.status === 'ok' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 text-xs font-semibold">
                                    <CheckCircle className="size-3" /> OK
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-500/10 border border-red-500/30 rounded-full text-red-400 text-xs font-semibold">
                                    <XCircle className="size-3" /> ERROR
                                  </span>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <code className="text-xs text-slate-400 font-mono bg-slate-800 px-2 py-1 rounded">
                                    {attempt.detail}
                                  </code>
                                  <button onClick={() => copyToClipboard(attempt.detail)} className="p-1 hover:bg-slate-700 rounded transition-colors flex-shrink-0">
                                    <Copy className="size-3 text-slate-500" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className="text-sm text-slate-400">{timeAgo(attempt.at)}</span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <button
                                  onClick={() => setExpandedAttempt(expandedAttempt === key ? null : key)}
                                  className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
                                >
                                  <Eye className="size-4 text-slate-400" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {/* Filas expandidas separadas del tbody para evitar errores de DOM */}
                    {allAttempts.slice(0, 50).map((attempt, idx) => {
                      const key = `${attempt.projectId}-${attempt.at}-${idx}`;
                      if (expandedAttempt !== key) return null;
                      return (
                        <div key={`${key}-detail`} className="mx-6 mb-2 p-4 bg-slate-800/30 border border-slate-700 rounded-lg">
                          <pre className="text-xs text-slate-300 font-mono overflow-x-auto">
                            {JSON.stringify(attempt, null, 2)}
                          </pre>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right Sidebar - Projects */}
            <div className="xl:col-span-1">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 sticky top-6">
                <h3 className="text-lg font-bold text-white mb-4">Proyectos</h3>
                <div className="space-y-3">
                  {projects.length === 0 && !loading && (
                    <p className="text-slate-400 text-sm text-center py-4">No hay proyectos</p>
                  )}
                  {loading && (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="size-8 text-blue-500 animate-spin" />
                    </div>
                  )}

                  {projects.map(project => (
                    <div
                      key={project.id}
                      className="p-4 bg-slate-800/50 border border-slate-700 rounded-lg hover:border-slate-600 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-white font-semibold text-sm mb-1 truncate">{project.name}</h4>
                          <code className="text-xs text-slate-500 font-mono">{project.id}</code>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/30 ml-2 flex-shrink-0">
                          activo
                        </span>
                      </div>

                      {project.secret && (
                        <div className="mt-2 mb-3">
                          <p className="text-xs text-slate-500 mb-1">Secret:</p>
                          <code className="text-xs text-slate-400 font-mono break-all">{project.secret.slice(0, 20)}...</code>
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3">
                        <a
                          href={`/?projectId=${project.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                        >
                          Demo login →
                        </a>
                        <button
                          onClick={() => rotateSecret(project.id)}
                          className="p-1.5 hover:bg-slate-700 rounded transition-colors"
                          title="Rotar JWT secret"
                        >
                          <RefreshCw className="size-3.5 text-slate-400" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* New Project Button */}
                  {!showNewProject ? (
                    <button
                      onClick={() => setShowNewProject(true)}
                      className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-all text-sm flex items-center justify-center gap-2"
                    >
                      <Plus className="size-4" /> Nuevo Proyecto
                    </button>
                  ) : (
                    <AnimatePresence>
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="p-4 bg-slate-800 border border-slate-700 rounded-xl space-y-3"
                      >
                        <p className="text-sm font-semibold text-white">Nuevo Proyecto</p>
                        <input
                          type="text"
                          value={newProjectName}
                          onChange={e => setNewProjectName(e.target.value)}
                          placeholder="Nombre (ej: Mi App)"
                          className="w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 outline-none focus:border-blue-500 placeholder-slate-500"
                        />
                        <input
                          type="text"
                          value={newProjectId}
                          onChange={e => setNewProjectId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                          placeholder="project-id"
                          className="w-full bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 outline-none focus:border-blue-500 placeholder-slate-500 font-mono"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={createProject}
                            disabled={creatingProject}
                            className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1"
                          >
                            {creatingProject ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                            Crear
                          </button>
                          <button
                            onClick={() => setShowNewProject(false)}
                            className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg text-sm transition-all"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
