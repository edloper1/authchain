import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { truncateAddress } from '../lib/utils';
import { IDENTITY_AUTH_ABI, CONTRACT_ADDRESS } from '../lib/constants';

export type RegistrationStatus = 'checking' | 'not-registered' | 'registered' | 'error';
export type TransactionState = 'idle' | 'pending' | 'mining' | 'success' | 'error';

export function useIdentityContract() {
  const [walletAddress, setWalletAddress] = useState('');
  const [walletConnected, setWalletConnected] = useState(false);
  const [balance, setBalance] = useState<string | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus>('checking');
  const [txState, setTxState] = useState<TransactionState>('idle');
  const [txHash, setTxHash] = useState('');
  const [miningProgress, setMiningProgress] = useState(0);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);

  const chainId = parseInt(import.meta.env.VITE_CHAIN_ID || '31337');
  const isMainnet = chainId === 11155111;
  const etherscanBase = isMainnet
    ? 'https://sepolia.etherscan.io'
    : 'http://localhost:8545';

  const checkRegistration = useCallback(async (s: ethers.JsonRpcSigner, address: string) => {
    setRegistrationStatus('checking');
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, IDENTITY_AUTH_ABI, s.provider);
      const registered = await contract.isRegistered(address) as boolean;
      setRegistrationStatus(registered ? 'registered' : 'not-registered');
    } catch (e: unknown) {
      console.warn('Error verificando registro on-chain:', e);
      setRegistrationStatus('not-registered');
    }
  }, []);

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      toast.error('MetaMask no detectado');
      return;
    }
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send('eth_requestAccounts', []);
      const s = await provider.getSigner();
      const address = await s.getAddress();

      setSigner(s);
      setWalletAddress(address);
      setWalletConnected(true);

      // El balance es informativo — si el nodo no responde (ej. Hardhat no está corriendo)
      // continuamos sin mostrarlo en lugar de cancelar toda la conexión.
      try {
        const balWei = await provider.getBalance(address);
        setBalance(parseFloat(ethers.formatEther(balWei)).toFixed(4));
      } catch { /* nodo no disponible, balance no crítico */ }

      await checkRegistration(s, address);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Error conectando wallet: ${msg}`);
      setRegistrationStatus('error');
    }
  }, [checkRegistration]);

  // Auto-conectar si la wallet ya autorizó la app
  useEffect(() => {
    const autoConnect = async () => {
      if (!window.ethereum) {
        setRegistrationStatus('error');
        return;
      }
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' }) as string[];
        if (accounts.length > 0) await connectWallet();
        else setRegistrationStatus('error');
      } catch { /* no conectado */ }
    };
    autoConnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Barra de progreso durante minado
  useEffect(() => {
    if (txState !== 'mining') return;
    const interval = setInterval(() => {
      setMiningProgress(prev => {
        if (prev >= 95) { clearInterval(interval); return 95; }
        return prev + 3;
      });
    }, 200);
    return () => clearInterval(interval);
  }, [txState]);

  const registerIdentity = useCallback(async () => {
    if (!signer) {
      toast.error('Conecta tu wallet primero');
      return;
    }
    setTxState('pending');
    setMiningProgress(0);
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, IDENTITY_AUTH_ABI, signer);
      toast.info('Confirma la transacción en MetaMask', { duration: 6000 });
      const tx = await contract.registerIdentity() as ethers.TransactionResponse;

      setTxHash(tx.hash);
      setTxState('mining');
      setMiningProgress(10);
      toast.info(`Tx enviada: ${truncateAddress(tx.hash)}`, { duration: 5000 });

      await tx.wait();
      setMiningProgress(100);
      setTxState('success');
      setRegistrationStatus('registered');

      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      toast.success('¡Registro on-chain completado!', { duration: 5000 });
    } catch (e: unknown) {
      const error = e as { code?: number; message?: string };
      setTxState('error');
      if (error.code === 4001 || error.message?.includes('rejected') || error.message?.includes('denied')) {
        toast.error('Transacción rechazada por el usuario');
      } else if (
        error.message?.includes('RPC endpoint') ||
        error.message?.includes('could not coalesce') ||
        error.message?.includes('ECONNREFUSED') ||
        error.message?.includes('-32002')
      ) {
        toast.error('Nodo blockchain no disponible', {
          description: 'Ejecuta "npx hardhat node" en una terminal y asegúrate de que MetaMask apunta a localhost:8545.',
          duration: Infinity,
        });
      } else {
        toast.error(`Error en la transacción: ${error.message}`);
      }
    }
  }, [signer]);

  const resetDemo = useCallback(() => {
    setTxState('idle');
    setMiningProgress(0);
    if (signer && walletAddress) checkRegistration(signer, walletAddress);
  }, [signer, walletAddress, checkRegistration]);

  return {
    walletAddress,
    walletConnected,
    balance,
    registrationStatus,
    txState,
    txHash,
    miningProgress,
    chainId,
    isMainnet,
    etherscanBase,
    connectWallet,
    checkRegistration,
    registerIdentity,
    resetDemo,
  };
}
