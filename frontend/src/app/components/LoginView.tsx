import { motion, AnimatePresence } from 'motion/react';
import {
  Link2,
  Check,
  Loader2,
  Wallet,
  X,
  AlertTriangle,
  Info,
  ExternalLink,
  AlertCircle,
  LogOut,
  UserCheck,
} from 'lucide-react';
import { useWalletAuth } from '../../hooks/useWalletAuth';
import { truncateAddress, formatTime } from '../../lib/utils';

export default function LoginView() {
  const {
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
  } = useWalletAuth();

  const getStepColor = (step: number) => {
    if (failedStep === step) return 'bg-red-500 text-white';
    const cur = authState === 'initial' ? 1 : authState === 'connected' ? 2 : 3;
    if (step < cur) return 'bg-green-500 text-white';
    if (step === cur) return 'bg-blue-500 text-white';
    return 'bg-slate-700 text-slate-400';
  };

  return (
    <div className="h-full w-full flex items-center justify-center bg-[#0F172A] p-4 overflow-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[480px] bg-slate-900 rounded-2xl border border-slate-800 p-8 shadow-2xl shadow-blue-500/10"
      >
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="size-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
            <Link2 className="size-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">AuthBlock</h1>
        </div>

        {/* Project ID badge */}
        <div className="flex justify-center mb-2">
          <span className="text-xs text-slate-500 font-mono bg-slate-800 px-3 py-1 rounded-full">
            project: {projectId}
          </span>
        </div>

        <p className="text-center text-slate-400 mb-8">
          Passwordless Web3 Authentication
        </p>

        {/* Step Indicator */}
        <div className="flex items-center justify-between mb-8 px-4">
          {[1, 2, 3].map((step, idx) => (
            <div key={step} className="flex items-center">
              <div className="relative">
                <motion.div
                  className={`size-10 rounded-full flex items-center justify-center font-mono font-bold transition-all duration-300 ${getStepColor(step)}`}
                  whileHover={{ scale: 1.05 }}
                >
                  {step < (authState === 'initial' ? 1 : authState === 'connected' ? 2 : 3)
                    ? <Check className="size-5" strokeWidth={3} />
                    : step}
                </motion.div>
                {failedStep === step && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1 -right-1 size-3 bg-red-500 rounded-full border-2 border-slate-900"
                  />
                )}
              </div>
              {idx < 2 && <div className="w-16 h-0.5 bg-slate-700 mx-2" />}
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {/* Network badge */}
          <AnimatePresence>
            {authState !== 'initial' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex justify-center"
              >
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 text-sm font-mono">
                  <div className="size-2 bg-green-400 rounded-full animate-pulse" />
                  Chain {currentChainId} · {
                    currentChainId === 11155111 ? 'Sepolia'
                    : currentChainId === 31337 ? 'Hardhat Local'
                    : 'Red desconocida'
                  }
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Wallet Address */}
          <AnimatePresence>
            {walletAddress && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-center gap-2 p-3 bg-slate-800/50 rounded-lg border border-slate-700"
              >
                <Wallet className="size-4 text-blue-400" />
                <span className="font-mono text-sm text-slate-300">{truncateAddress(walletAddress)}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Error: wallet no registrada */}
          <AnimatePresence>
            {showFieldError && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="border-l-4 border-red-500 bg-red-500/10 rounded-lg p-4"
              >
                <div className="flex gap-3">
                  <AlertCircle className="size-5 text-red-400 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-red-200">
                      Wallet no registrada on-chain. Llama a{' '}
                      <code className="px-1.5 py-0.5 bg-red-900/50 rounded text-red-300 font-mono text-xs">
                        registerIdentity()
                      </code>
                      {' '}en el contrato.
                    </p>
                    <a
                      href="https://remix.ethereum.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-sm text-red-400 hover:text-red-300 transition-colors"
                    >
                      Abrir Remix IDE <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Conectar MetaMask */}
          {authState === 'initial' && (
            window.ethereum ? (
              <motion.button
                onClick={connectWallet}
                className="w-full py-4 px-6 bg-slate-800 hover:bg-slate-700 border-2 border-orange-500 text-white rounded-xl font-semibold flex items-center justify-center gap-3 transition-all duration-200"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                style={{ boxShadow: '0 0 20px rgba(251,146,60,0.3)' }}
              >
                <MetaMaskIcon />
                Conectar MetaMask
              </motion.button>
            ) : (
              <div className="space-y-3">
                <a
                  href={`https://metamask.app.link/dapp/${window.location.host}${window.location.pathname}${window.location.search}`}
                  className="w-full py-4 px-6 bg-slate-800 hover:bg-slate-700 border-2 border-orange-500 text-white rounded-xl font-semibold flex items-center justify-center gap-3 transition-all duration-200"
                  style={{ boxShadow: '0 0 20px rgba(251,146,60,0.3)', display: 'flex' }}
                >
                  <MetaMaskIcon />
                  Abrir con MetaMask Mobile
                </a>
                <p className="text-center text-xs text-slate-500">
                  No se detectó ninguna wallet.{' '}
                  <a
                    href="https://metamask.io/download/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-400 hover:text-orange-300 underline"
                  >
                    Instalar MetaMask
                  </a>
                </p>
              </div>
            )
          )}

          {/* Firmar y autenticar */}
          {authState === 'connected' && (
            <motion.button
              onClick={signAndAuthenticate}
              className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white rounded-xl font-semibold transition-all duration-200"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, boxShadow: '0 0 30px rgba(59,130,246,0.5)' }}
              whileTap={{ scale: 0.98 }}
            >
              Firmar y Autenticar
            </motion.button>
          )}

          {/* Estado signing */}
          {authState === 'signing' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center gap-4 py-8"
            >
              <div className="relative">
                <motion.div
                  className="absolute inset-0 rounded-full bg-blue-500/20"
                  animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <Loader2 className="size-12 text-blue-500 animate-spin" />
              </div>
              <p className="text-slate-300 text-center">
                Esperando firma en MetaMask...
              </p>
            </motion.div>
          )}

          {/* Estado autenticado */}
          {authState === 'authenticated' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4"
            >
              <div className="flex flex-col items-center gap-4 py-4">
                <motion.div
                  className="size-16 bg-green-500 rounded-full flex items-center justify-center"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                >
                  <Check className="size-8 text-white" strokeWidth={3} />
                </motion.div>
                <p className="text-xl font-semibold text-green-400">Autenticado ✓</p>
              </div>

              {/* JWT Token (blureado) */}
              <div className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                <p className="text-xs text-slate-400 mb-2 font-mono">JWT Token:</p>
                <div className="relative">
                  <p className="font-mono text-xs text-slate-500 blur-sm select-none break-all">
                    {authToken}
                  </p>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-xs text-slate-400 bg-slate-900 px-3 py-1 rounded border border-slate-700">
                      Token Seguro
                    </span>
                  </div>
                </div>
              </div>

              {/* Respuesta /me */}
              {meData && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 bg-slate-800/50 rounded-lg border border-slate-700"
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-slate-400 font-mono">GET /me</p>
                    <span className="text-xs text-green-400 font-mono">200 OK</span>
                  </div>
                  <pre className="text-xs text-slate-300 font-mono overflow-x-auto">
                    {JSON.stringify(meData, null, 2)}
                  </pre>
                </motion.div>
              )}

              {/* Acciones post-auth */}
              <div className="grid grid-cols-2 gap-3">
                <motion.button
                  onClick={fetchMe}
                  className="py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-all flex items-center justify-center gap-2 text-sm"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <UserCheck className="size-4" />
                  Consultar /me
                </motion.button>
                <motion.button
                  onClick={logout}
                  className="py-3 px-4 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl font-medium transition-all flex items-center justify-center gap-2 text-sm"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <LogOut className="size-4" />
                  Cerrar Sesión
                </motion.button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Step labels */}
        <div className="flex justify-between mt-6 px-4 text-xs text-slate-500 font-mono">
          <span className={authState !== 'initial' ? 'text-green-400' : 'text-blue-400'}>Conectar</span>
          <span className={
            authState === 'authenticated' ? 'text-green-400'
            : (authState === 'connected' || authState === 'signing') ? 'text-blue-400'
            : ''
          }>Firmar</span>
          <span className={authState === 'authenticated' ? 'text-green-400' : ''}>Auth</span>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800">
          <p className="text-center text-xs text-slate-500">
            Secured by blockchain technology · AuthBlock MVP
          </p>
        </div>

        {/* Challenge expiry */}
        {authState === 'signing' && timeRemaining > 0 && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Info className="size-3" />
            Challenge expira en {formatTime(timeRemaining)}
          </div>
        )}
      </motion.div>
    </div>
  );
}

function MetaMaskIcon() {
  return (
    <svg className="size-6" viewBox="0 0 40 40" fill="none">
      <path d="M32.5 4L20 13L22.5 7L32.5 4Z" fill="#E17726" stroke="#E17726" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 4L19.8 13.1L17.5 7L7.5 4Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28 28L24.5 34L31.5 36L33.5 28.1L28 28Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 28.1L8.5 36L15.5 34L12 28L6.5 28.1Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15 18L13 21L19.9 21.3L19.7 14L15 18Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 18L20.2 13.9L20 21.3L27 21L25 18Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.5 34L19.9 31.9L16.1 28.1L15.5 34Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20.1 31.9L24.5 34L23.9 28.1L20.1 31.9Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
