import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Link2,
  ExternalLink,
  CheckCircle,
  Circle,
  Loader2,
  AlertCircle,
  ChevronDown,
  Copy,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { ethers } from 'ethers';
import confetti from 'canvas-confetti';

type RegistrationStatus = 'checking' | 'not-registered' | 'registered' | 'error';
type TransactionState = 'idle' | 'pending' | 'mining' | 'success' | 'error';

// ABI mínimo del contrato IdentityAuth
const IDENTITY_AUTH_ABI = [
  'function registerIdentity() external',
  'function isRegistered(address user) external view returns (bool)',
];

const CONTRACT_ADDRESS: string = import.meta.env.VITE_CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3';

export default function WalletRegistration() {
  const [walletAddress, setWalletAddress] = useState('');
  const [walletConnected, setWalletConnected] = useState(false);
  const [balance, setBalance] = useState<string | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<RegistrationStatus>('checking');
  const [txState, setTxState] = useState<TransactionState>('idle');
  const [txHash, setTxHash] = useState('');
  const [showRemixSection, setShowRemixSection] = useState(false);
  const [miningProgress, setMiningProgress] = useState(0);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);

  const chainId = parseInt(import.meta.env.VITE_CHAIN_ID || '31337');
  const isMainnet = chainId === 11155111;
  const etherscanBase = isMainnet
    ? 'https://sepolia.etherscan.io'
    : 'https://sepolia.etherscan.io'; // fallback

  const truncateAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copiado', { duration: 2000 });
  };

  // Conectar wallet automáticamente si ya está disponible
  useEffect(() => {
    const autoConnect = async () => {
      if (!window.ethereum) return;
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' }) as string[];
        if (accounts.length > 0) {
          await connectWallet();
        } else {
          setRegistrationStatus('error');
        }
      } catch { /* no conectado */ }
    };
    autoConnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Mining progress bar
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

  const connectWallet = async () => {
    if (!window.ethereum) {
      toast.error('MetaMask no detectado');
      return;
    }
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send('eth_requestAccounts', []);
      const s = await provider.getSigner();
      const address = await s.getAddress();
      const balWei = await provider.getBalance(address);
      const balEth = parseFloat(ethers.formatEther(balWei)).toFixed(4);

      setSigner(s);
      setWalletAddress(address);
      setBalance(balEth);
      setWalletConnected(true);

      await checkRegistration(s, address);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Error conectando wallet: ${msg}`);
      setRegistrationStatus('error');
    }
  };

  const checkRegistration = async (s: ethers.JsonRpcSigner, address: string) => {
    setRegistrationStatus('checking');
    try {
      const provider = s.provider;
      const contract = new ethers.Contract(CONTRACT_ADDRESS, IDENTITY_AUTH_ABI, provider);
      const isRegistered = await contract.isRegistered(address) as boolean;
      setRegistrationStatus(isRegistered ? 'registered' : 'not-registered');
    } catch (e: unknown) {
      console.warn('Error verificando registro on-chain:', e);
      // Si falla la verificación (contrato no desplegado en esta red), mostrar not-registered
      setRegistrationStatus('not-registered');
    }
  };

  const registerIdentity = async () => {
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
      } else {
        toast.error(`Error en la transacción: ${error.message}`);
      }
    }
  };

  const resetDemo = () => {
    setTxState('idle');
    setMiningProgress(0);
    if (signer && walletAddress) {
      checkRegistration(signer, walletAddress);
    }
  };

  const remixCode = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

interface IIdentityAuth {
    function registerIdentity() external;
}

// Dirección del contrato en uso:
// ${CONTRACT_ADDRESS}
// Llama a registerIdentity() con Injected Provider en Remix`;

  return (
    <div className="h-full w-full bg-[#0F172A] flex items-center justify-center p-6 overflow-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[560px] bg-slate-900 rounded-2xl border border-slate-800 p-8 shadow-2xl shadow-blue-500/10"
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="size-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
            <Link2 className="size-7 text-white" />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white">Registrar Wallet</h1>
            <p className="text-slate-400 text-sm">Verificación de Identidad On-Chain</p>
          </div>
        </div>

        {/* Contract Address */}
        <div className="mb-6 flex items-center gap-2 flex-wrap">
          <span className="text-sm text-slate-400">Contrato:</span>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg">
            <code className="text-sm text-slate-300 font-mono">{truncateAddress(CONTRACT_ADDRESS)}</code>
            <button onClick={() => copyToClipboard(CONTRACT_ADDRESS)} className="p-1 hover:bg-slate-700 rounded transition-colors">
              <Copy className="size-3 text-slate-400" />
            </button>
            {isMainnet && (
              <a
                href={`${etherscanBase}/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1 hover:bg-slate-700 rounded transition-colors"
              >
                <ExternalLink className="size-3 text-blue-400" />
              </a>
            )}
          </div>
          <span className="text-xs text-slate-500 font-mono">Chain ID: {chainId}</span>
        </div>

        {/* Status Check */}
        <div className="mb-8 p-4 bg-slate-800/50 border border-slate-700 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Wallet Conectada:</span>
            {walletConnected ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/30 rounded-full">
                <div className="size-2 bg-green-400 rounded-full" />
                <code className="text-sm text-green-400 font-mono">{truncateAddress(walletAddress)}</code>
              </div>
            ) : (
              <button
                onClick={connectWallet}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-sm font-medium transition-all"
              >
                Conectar
              </button>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-400">Estado On-Chain:</span>
            {registrationStatus === 'checking' ? (
              <div className="flex items-center gap-2 text-slate-400">
                <Loader2 className="size-4 animate-spin" />
                <span className="text-sm">Verificando...</span>
              </div>
            ) : registrationStatus === 'registered' ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/30 rounded-full">
                <CheckCircle className="size-4 text-green-400" />
                <span className="text-sm text-green-400 font-medium">Registrado ✓</span>
              </div>
            ) : registrationStatus === 'not-registered' ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/30 rounded-full">
                <AlertCircle className="size-4 text-red-400" />
                <span className="text-sm text-red-400 font-medium">No Registrado</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full">
                <AlertCircle className="size-4 text-amber-400" />
                <span className="text-sm text-amber-400 font-medium">Conecta tu wallet</span>
              </div>
            )}
          </div>
        </div>

        {/* Step Guide */}
        <div className="space-y-6 mb-8">
          {/* Step 1 */}
          <div className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className={`size-10 rounded-full flex items-center justify-center ${walletConnected ? 'bg-green-500' : 'bg-slate-700'}`}>
                {walletConnected
                  ? <CheckCircle className="size-6 text-white" strokeWidth={2.5} />
                  : <span className="text-white font-bold">1</span>}
              </div>
              <div className={`flex-1 w-0.5 mt-2 h-12 ${walletConnected ? 'bg-green-500' : 'bg-slate-700'}`} />
            </div>
            <div className="flex-1 pb-6">
              <h3 className="text-white font-semibold mb-1">Conectar MetaMask a la red correcta</h3>
              <p className={`text-sm ${walletConnected ? 'text-green-400' : 'text-slate-400'}`}>
                {walletConnected ? 'Conectado correctamente' : `Necesitas Chain ID ${chainId}`}
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className={`size-10 rounded-full flex items-center justify-center ${walletConnected ? 'bg-blue-500 animate-pulse' : 'bg-slate-700'}`}>
                {walletConnected
                  ? <Circle className="size-6 text-white" strokeWidth={2.5} />
                  : <span className="text-white font-bold">2</span>}
              </div>
              <div className="flex-1 w-0.5 bg-slate-700 mt-2 h-24" />
            </div>
            <div className="flex-1 pb-6">
              <h3 className="text-white font-semibold mb-2">Verifica tu saldo para gas</h3>
              {balance !== null && (
                <div className="mb-3 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-blue-300">Tu saldo:</span>
                    <span className="text-lg font-mono font-bold text-blue-400">{balance} ETH</span>
                  </div>
                </div>
              )}
              {isMainnet && (
                <div className="flex items-start gap-2 p-3 bg-slate-800 rounded-lg border border-slate-700">
                  <Sparkles className="size-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-slate-300 mb-1">¿Necesitas Sepolia ETH?</p>
                    <a href="https://sepoliafaucet.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 transition-colors">
                      Consíguelo gratis en sepoliafaucet.com <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              )}
              {!isMainnet && (
                <div className="p-3 bg-slate-800 rounded-lg border border-slate-700">
                  <p className="text-sm text-slate-300">
                    Red local Hardhat — el gas es gratuito (cuentas de prueba pre-financiadas)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className={`size-10 rounded-full flex items-center justify-center ${
                registrationStatus === 'registered' ? 'bg-green-500' : 'bg-slate-700'
              }`}>
                {registrationStatus === 'registered'
                  ? <CheckCircle className="size-6 text-white" strokeWidth={2.5} />
                  : <span className="text-white font-bold">3</span>}
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-white font-semibold mb-3">Llamar a registerIdentity()</h3>

              {registrationStatus === 'not-registered' && txState === 'idle' && walletConnected && (
                <>
                  <motion.button
                    onClick={registerIdentity}
                    className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg shadow-blue-500/30 mb-3"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Registrar Identidad
                  </motion.button>
                  <p className="text-xs text-slate-400 text-center">
                    Envía 1 transacción, no transfiere ETH — solo comisión de gas (~$0.00)
                  </p>
                </>
              )}

              {registrationStatus === 'error' && (
                <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                  <p className="text-sm text-amber-300">Conecta tu wallet para continuar.</p>
                </div>
              )}

              {registrationStatus === 'registered' && (
                <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle className="size-5 text-green-400" />
                    <span className="text-green-400 font-semibold">¡Registro completado!</span>
                  </div>
                  <p className="text-sm text-green-300/70">Ya puedes autenticarte con AuthBlock.</p>
                  <a
                    href="/"
                    className="inline-block mt-3 text-sm text-blue-400 hover:text-blue-300 transition-colors underline"
                  >
                    Ir al Login →
                  </a>
                </div>
              )}

              {txState === 'error' && (
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl mt-3">
                  <p className="text-sm text-red-300">Error en la transacción. Intenta de nuevo.</p>
                  <button onClick={resetDemo} className="mt-2 text-sm text-red-400 hover:text-red-300 underline">
                    Reintentar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Remix IDE Alternative */}
        <div className="border-t border-slate-800 pt-6">
          <button
            onClick={() => setShowRemixSection(!showRemixSection)}
            className="w-full flex items-center justify-between p-4 bg-slate-800/50 hover:bg-slate-800 border border-slate-700 rounded-xl transition-colors"
          >
            <span className="text-white font-medium">Registrar via Remix IDE (alternativo)</span>
            <ChevronDown className={`size-5 text-slate-400 transition-transform ${showRemixSection ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {showRemixSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 p-4 bg-slate-800/30 border border-slate-700 rounded-xl">
                  <div className="relative">
                    <pre className="text-xs text-slate-300 font-mono bg-slate-900 p-4 rounded-lg overflow-x-auto border border-slate-700">
                      {remixCode}
                    </pre>
                    <button
                      onClick={() => copyToClipboard(remixCode)}
                      className="absolute top-2 right-2 p-2 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
                    >
                      <Copy className="size-4 text-slate-400" />
                    </button>
                  </div>
                  <a
                    href="https://remix.ethereum.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Abrir Remix IDE <ExternalLink className="size-3" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Transaction State Overlay */}
      <AnimatePresence>
        {(txState === 'pending' || txState === 'mining') && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-700 p-8 shadow-2xl"
            >
              {txState === 'pending' && (
                <div className="text-center">
                  <div className="size-20 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Loader2 className="size-10 text-blue-500 animate-spin" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Confirma en MetaMask</h3>
                  <p className="text-slate-400">Acepta la transacción en tu wallet...</p>
                </div>
              )}

              {txState === 'mining' && (
                <div className="text-center">
                  <div className="size-20 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <div className="size-16 rounded-full border-4 border-slate-700 border-t-blue-500 animate-spin" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Minando transacción...</h3>
                  <p className="text-slate-400 mb-4">Espera la confirmación en la red</p>
                  {txHash && (
                    <div className="mb-4 p-3 bg-slate-800 rounded-lg border border-slate-700">
                      <p className="text-xs text-slate-400 mb-1">Hash de transacción:</p>
                      <div className="flex items-center gap-2">
                        <code className="text-xs text-slate-300 font-mono flex-1 truncate">{truncateAddress(txHash)}</code>
                        <button onClick={() => copyToClipboard(txHash)} className="p-1 hover:bg-slate-700 rounded">
                          <Copy className="size-3 text-slate-400" />
                        </button>
                        {isMainnet && (
                          <a href={`${etherscanBase}/tx/${txHash}`} target="_blank" rel="noopener noreferrer" className="p-1 hover:bg-slate-700 rounded">
                            <ExternalLink className="size-3 text-blue-400" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <motion.div
                      className="h-full bg-blue-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${miningProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-2">{miningProgress}%</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
