const connectButton = document.getElementById("connectButton");
const loginButton = document.getElementById("loginButton");
const meButton = document.getElementById("meButton");
const projectIdEl = document.getElementById("projectId");
const addressEl = document.getElementById("address");
const chainIdEl = document.getElementById("chainId");
const tokenEl = document.getElementById("token");
const statusEl = document.getElementById("status");
const meResultEl = document.getElementById("meResult");

let provider;
let signer;
let currentAddress = null;
let currentChainId = null;
let authToken = null;
const urlParams = new URLSearchParams(window.location.search);
const projectId = urlParams.get("projectId") || "demo-app";
const apiBase = `/v1/projects/${encodeURIComponent(projectId)}`;
projectIdEl.textContent = projectId;

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.className = isError ? "error" : "ok";
}

async function connectWallet() {
  if (!window.ethereum) {
    setStatus("MetaMask no detectado. Instala la extension.", true);
    return;
  }

  try {
    provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    signer = await provider.getSigner();
    currentAddress = await signer.getAddress();
    const network = await provider.getNetwork();
    currentChainId = Number(network.chainId);

    addressEl.textContent = currentAddress;
    chainIdEl.textContent = String(currentChainId);
    loginButton.disabled = false;
    setStatus("Wallet conectada correctamente.");
  } catch (error) {
    setStatus(`Error conectando wallet: ${error.message}`, true);
  }
}

async function loginWithWallet() {
  if (!signer || !currentAddress || !currentChainId) {
    setStatus("Conecta la wallet primero.", true);
    return;
  }

  loginButton.disabled = true;
  setStatus("Solicitando challenge al backend...");

  try {
    const challengeRes = await fetch(`${apiBase}/auth/challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        address: currentAddress,
        chainId: currentChainId,
      }),
    });

    const challengeData = await challengeRes.json();
    if (!challengeRes.ok) {
      throw new Error(challengeData.message || "No se pudo obtener challenge");
    }

    setStatus("Firmando challenge en MetaMask...");
    const signature = await signer.signMessage(challengeData.message);

    setStatus("Verificando firma y registro on-chain...");
    const verifyRes = await fetch(`${apiBase}/auth/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        address: currentAddress,
        chainId: currentChainId,
        nonce: challengeData.nonce,
        signature,
      }),
    });

    const verifyData = await verifyRes.json();
    if (!verifyRes.ok) {
      throw new Error(verifyData.message || "No se pudo verificar autenticacion");
    }

    authToken = verifyData.token;
    tokenEl.textContent = `${authToken.slice(0, 24)}...`;
    meButton.disabled = false;
    setStatus("Autenticacion exitosa.");
  } catch (error) {
    setStatus(`Error de autenticacion: ${error.message}`, true);
  } finally {
    loginButton.disabled = false;
  }
}

async function fetchMe() {
  if (!authToken) {
    setStatus("No hay token de sesion.", true);
    return;
  }

  try {
    const meRes = await fetch(`${apiBase}/me`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });

    const meData = await meRes.json();
    if (!meRes.ok) {
      throw new Error(meData.message || "No se pudo consultar /me");
    }

    meResultEl.textContent = JSON.stringify(meData, null, 2);
    setStatus("Consulta /me exitosa.");
  } catch (error) {
    setStatus(`Error en /me: ${error.message}`, true);
  }
}

connectButton.addEventListener("click", connectWallet);
loginButton.addEventListener("click", loginWithWallet);
meButton.addEventListener("click", fetchMe);
