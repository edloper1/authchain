import { useState, useEffect, useRef } from 'react';
import { ethers } from 'ethers';
import { toast } from 'sonner';
import { Check, X, UserCheck, LogOut, AlertTriangle } from 'lucide-react';
import { authApi } from '../lib/api';

export type AuthState = 'initial' | 'connected' | 'signing' | 'authenticated';

export function useWalletAuth() {
  const [authState, setAuthState] = useState<AuthState>('initial');
  const [walletAddress, setWalletAddress] = useState('');
  const [currentChainId, setCurrentChainId] = useState<number | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [meData, setMeData] = useState<Record<string, unknown> | null>(null);
  const [showFieldError, setShowFieldError] = useState(false);
  const [failedStep, setFailedStep] = useState<number | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [projectId, setProjectId] = useState('demo-app');
  const challengeExpiresAtRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setProjectId(params.get('projectId') || import.meta.env.VITE_DEFAULT_PROJECT_ID || 'demo-app');

    const handleChainChanged = () => window.location.reload();
    const handleAccountsChanged = () => window.location.reload();

    if (window.ethereum) {
      window.ethereum.on('chainChanged', handleChainChanged);
      window.ethereum.on('accountsChanged', handleAccountsChanged);
    }
    return () => {
      if (window.ethereum?.removeListener) {
        window.ethereum.removeListener('chainChanged', handleChainChanged);
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
      }
    };
  }, []);

  // Countdown sincronizado con la fecha de expiración del challenge
  useEffect(() => {
    if (!challengeExpiresAtRef.current) return;
    const expiresAt = challengeExpiresAtRef.current;
    const tick = () => {
      const remaining = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setTimeRemaining(remaining);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [authState]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      toast.error('MetaMask no detectado. Instala la extensión.');
      return;
    }
    try {
      const p = new ethers.BrowserProvider(window.ethereum);
      await p.send('eth_requestAccounts', []);
      const s = await p.getSigner();
      const address = await s.getAddress();
      const network = await p.getNetwork();
      const chainId = Number(network.chainId);

      setSigner(s);
      setWalletAddress(address);
      setCurrentChainId(chainId);
      setAuthState('connected');

      const expected = parseInt(import.meta.env.VITE_CHAIN_ID || '31337');
      if (chainId !== expected) {
        toast.warning(`Red incorrecta — se esperaba Chain ID ${expected}, conectado a ${chainId}`, {
          icon: <AlertTriangle className="size-5" />,
          description: (
            <span className="text-xs text-slate-300">
              Cambia la red en MetaMask a la red configurada
            </span>
          ),
          duration: Infinity,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Error conectando wallet: ${msg}`);
    }
  };

  const signAndAuthenticate = async () => {
    if (!signer || !walletAddress) return;
    setAuthState('signing');
    setFailedStep(null);
    setShowFieldError(false);

    try {
      const challengeData = await authApi.challenge(projectId, {
        address: walletAddress,
        chainId: currentChainId,
      });

      // Sincronizar timer con expiresAt del backend; fallback 272 s
      challengeExpiresAtRef.current = challengeData.expiresAt
        ?? new Date(Date.now() + 272_000).toISOString();
      setTimeRemaining(
        Math.max(0, Math.floor((new Date(challengeExpiresAtRef.current).getTime() - Date.now()) / 1000))
      );

      const signature = await signer.signMessage(challengeData.message);

      const verifyData = await authApi.verify(projectId, {
        address: walletAddress,
        chainId: currentChainId,
        nonce: challengeData.nonce,
        signature,
      });

      setAuthToken(verifyData.token);
      setAuthState('authenticated');
      toast.success('Autenticado correctamente', { icon: <Check className="size-5" />, duration: 4000 });
    } catch (err: unknown) {
      setAuthState('connected');
      const error = err as { code?: number; message?: string };

      if (error.message?.includes('NOT_REGISTERED')) setShowFieldError(true);

      if (error.code === 4001 || error.message?.includes('rejected') || error.message?.includes('denied')) {
        setFailedStep(2);
        toast.error('Firma rechazada por MetaMask', {
          icon: <X className="size-5" />,
          action: { label: 'Reintentar', onClick: () => signAndAuthenticate() },
          duration: Infinity,
        });
      } else {
        setFailedStep(2);
        toast.error(error.message || 'Error de autenticación', { duration: 6000 });
      }
    }
  };

  const fetchMe = async () => {
    if (!authToken) return;
    try {
      const data = await authApi.me(projectId, authToken);
      setMeData(data);
      toast.success('Sesión verificada', { icon: <UserCheck className="size-5" />, duration: 3000 });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Error en /me: ${msg}`);
    }
  };

  const logout = async () => {
    if (!authToken) return;
    await authApi.logout(projectId, authToken);
    setAuthToken(null);
    setAuthState('initial');
    setWalletAddress('');
    setSigner(null);
    setMeData(null);
    setShowFieldError(false);
    setFailedStep(null);
    challengeExpiresAtRef.current = null;
    toast.info('Sesión cerrada', { icon: <LogOut className="size-5" />, duration: 3000 });
  };

  return {
    authState,
    walletAddress,
    currentChainId,
    authToken,
    meData,
    showFieldError,
    failedStep,
    timeRemaining,
    projectId,
    connectWallet,
    signAndAuthenticate,
    fetchMe,
    logout,
  };
}
