const adminKeyEl = document.getElementById("adminKey");
const loadProjectsBtn = document.getElementById("loadProjectsBtn");
const projectsListEl = document.getElementById("projectsList");
const nameEl = document.getElementById("name");
const projectIdInputEl = document.getElementById("projectIdInput");
const originsEl = document.getElementById("origins");
const chainIdsEl = document.getElementById("chainIds");
const createBtn = document.getElementById("createBtn");
const createStatusEl = document.getElementById("createStatus");

function getHeaders() {
  return {
    "Content-Type": "application/json",
    "x-admin-key": adminKeyEl.value.trim(),
  };
}

function toOrigins(value) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toChainIds(value) {
  return value
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item));
}

async function loadAttempts(projectId) {
  const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/attempts`, {
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "No se pudieron cargar intentos");
  }
  return data.attempts || [];
}

async function rotateSecret(projectId) {
  const res = await fetch(`/api/admin/projects/${encodeURIComponent(projectId)}/rotate-secret`, {
    method: "POST",
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "No se pudo rotar secret");
  }
  return data.project;
}

async function loadProjects() {
  projectsListEl.textContent = "Cargando...";
  const res = await fetch("/api/admin/projects", { headers: getHeaders() });
  const data = await res.json();

  if (!res.ok) {
    projectsListEl.textContent = data.message || "No se pudieron cargar proyectos";
    return;
  }

  const projects = data.projects || [];
  if (projects.length === 0) {
    projectsListEl.textContent = "No hay proyectos.";
    return;
  }

  projectsListEl.innerHTML = "";
  for (const project of projects) {
    const wrapper = document.createElement("div");
    wrapper.className = "project";
    wrapper.innerHTML = `
      <p><strong>${project.name}</strong> (<code>${project.id}</code>)</p>
      <p>Secret: <code>${project.secret}</code></p>
      <p>Origins: <code>${(project.allowedOrigins || []).join(", ")}</code></p>
      <p>Chain IDs: <code>${(project.allowedChainIds || []).join(", ")}</code></p>
      <p>URL login demo: <code>/?projectId=${project.id}</code></p>
      <button data-action="attempts">Ver intentos</button>
      <button data-action="rotate">Rotar secret</button>
      <pre></pre>
    `;

    const pre = wrapper.querySelector("pre");
    const attemptsBtn = wrapper.querySelector('button[data-action="attempts"]');
    const rotateBtn = wrapper.querySelector('button[data-action="rotate"]');

    attemptsBtn.addEventListener("click", async () => {
      pre.textContent = "Cargando intentos...";
      try {
        const attempts = await loadAttempts(project.id);
        pre.textContent = JSON.stringify(attempts, null, 2);
      } catch (error) {
        pre.textContent = `Error: ${error.message}`;
      }
    });

    rotateBtn.addEventListener("click", async () => {
      pre.textContent = "Rotando secret...";
      try {
        const updated = await rotateSecret(project.id);
        pre.textContent = `Nuevo secret: ${updated.secret}`;
        await loadProjects();
      } catch (error) {
        pre.textContent = `Error: ${error.message}`;
      }
    });

    projectsListEl.appendChild(wrapper);
  }
}

async function createProject() {
  const payload = {
    name: nameEl.value.trim(),
    projectId: projectIdInputEl.value.trim().toLowerCase(),
    allowedOrigins: toOrigins(originsEl.value),
    allowedChainIds: toChainIds(chainIdsEl.value),
  };

  createStatusEl.textContent = "Creando proyecto...";
  const res = await fetch("/api/admin/projects", {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    createStatusEl.textContent = data.message || "Error al crear proyecto";
    return;
  }
  createStatusEl.textContent = `Proyecto creado: ${data.project.id}`;
  await loadProjects();
}

loadProjectsBtn.addEventListener("click", loadProjects);
createBtn.addEventListener("click", createProject);
