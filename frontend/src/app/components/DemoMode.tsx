import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronDown, Link2, Loader2, Check, ExternalLink, Play } from 'lucide-react';

type DemoWallet = {
  id: string;
  name: string;
  address: string;
  status: 'Registered' | 'Not registered' | 'Pending';
};

const demoWallets: DemoWallet[] = [
  { id: '1', name: 'Demo Wallet A', address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7', status: 'Registered' },
  { id: '2', name: 'Demo Wallet B', address: '0x8fA3b4E7C29a1D6F842e95A6C014bF3a9E12cD45', status: 'Not registered' },
  { id: '3', name: 'Demo Wallet C', address: '0x1a2b35Cc6634C0532925a3b844Bc9e7595f09f0e', status: 'Pending' },
];

type DemoStep = 'idle' | 'connecting' | 'signing' | 'completed';

export default function DemoMode() {
  const [showBanner, setShowBanner] = useState(true);
  const [selectedWallet, setSelectedWallet] = useState<DemoWallet>(demoWallets[0]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [demoStep, setDemoStep] = useState<DemoStep>('idle');
  const [showMetaMaskPopup, setShowMetaMaskPopup] = useState(false);
  const [signingProgress, setSigningProgress] = useState(0);
  const [currentTime] = useState(new Date().toISOString());

  const nonce = 'abc123def456';
  const message = `Sign this message to authenticate with AuthBlock.\n\nNonce: ${nonce}\nTimestamp: ${currentTime}`;
  const jwtToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIweDc0MmQzNSIsIm5vbmNlIjoiYWJjMTIzIiwiaWF0IjoxNzE0MzkyMDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

  useEffect(() => {
    if (demoStep === 'signing') {
      const interval = setInterval(() => {
        setSigningProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 2;
        });
      }, 40);
      return () => clearInterval(interval);
    }
  }, [demoStep]);

  const simulateConnection = async () => {
    setDemoStep('connecting');
    await new Promise(resolve => setTimeout(resolve, 1000));

    setShowMetaMaskPopup(true);
    setDemoStep('signing');
    setSigningProgress(0);

    await new Promise(resolve => setTimeout(resolve, 2000));

    setShowMetaMaskPopup(false);
    setDemoStep('completed');
  };

  const resetDemo = () => {
    setDemoStep('idle');
    setSigningProgress(0);
  };

  return (
    <div className="h-full w-full bg-slate-800 flex items-center justify-center p-6 overflow-auto">
      <div className="w-full max-w-6xl">
        {/* Demo Banner */}
        <AnimatePresence>
          {showBanner && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-6 bg-amber-500/20 border-2 border-amber-500/50 rounded-xl p-4 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 bg-amber-500 rounded-lg flex items-center justify-center">
                  <Play className="size-6 text-white" />
                </div>
                <div>
                  <p className="text-amber-200 font-semibold">
                    Demo Mode — No real wallet required.
                  </p>
                  <p className="text-amber-300/70 text-sm">
                    Simulated Sepolia environment.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBanner(false)}
                className="p-2 hover:bg-amber-500/20 rounded-lg transition-colors"
              >
                <X className="size-5 text-amber-200" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Demo Card */}
          <div className="lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative bg-slate-700/50 rounded-2xl border border-slate-600 p-8 shadow-2xl"
            >
              {/* DEMO Watermark */}
              <div className="absolute top-4 right-4 px-3 py-1 bg-amber-500/20 border border-amber-500/50 rounded-lg">
                <span className="text-amber-400 font-mono text-sm font-bold">DEMO</span>
              </div>

              {/* Logo */}
              <div className="flex items-center gap-3 mb-2">
                <div className="size-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
                  <Link2 className="size-7 text-white" />
                </div>
                <h1 className="text-3xl font-bold text-white">AuthBlock</h1>
              </div>

              <p className="text-slate-300 mb-8">
                Interactive Demo — Experience Web3 Authentication
              </p>

              {/* Demo Wallet Selector */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Select Demo Wallet
                </label>
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="w-full px-4 py-3 bg-slate-800 hover:bg-slate-750 border border-slate-600 rounded-xl text-left flex items-center justify-between transition-colors"
                  >
                    <div>
                      <p className="text-white font-medium">{selectedWallet.name}</p>
                      <p className="text-slate-400 text-sm font-mono">{selectedWallet.address}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full inline-block mt-1 ${
                        selectedWallet.status === 'Registered'
                          ? 'bg-green-500/20 text-green-400'
                          : selectedWallet.status === 'Not registered'
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-amber-500/20 text-amber-400'
                      }`}>
                        {selectedWallet.status}
                      </span>
                    </div>
                    <ChevronDown className={`size-5 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {dropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-full mt-2 w-full bg-slate-800 border border-slate-600 rounded-xl shadow-xl z-10 overflow-hidden"
                      >
                        {demoWallets.map((wallet) => (
                          <button
                            key={wallet.id}
                            onClick={() => {
                              setSelectedWallet(wallet);
                              setDropdownOpen(false);
                              resetDemo();
                            }}
                            className="w-full px-4 py-3 hover:bg-slate-700 text-left transition-colors border-b border-slate-700 last:border-b-0"
                          >
                            <p className="text-white font-medium">{wallet.name}</p>
                            <p className="text-slate-400 text-sm font-mono">{wallet.address}</p>
                            <span className={`text-xs px-2 py-0.5 rounded-full inline-block mt-1 ${
                              wallet.status === 'Registered'
                                ? 'bg-green-500/20 text-green-400'
                                : wallet.status === 'Not registered'
                                ? 'bg-red-500/20 text-red-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}>
                              {wallet.status}
                            </span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Simulate Connection Button */}
              {demoStep === 'idle' && (
                <motion.button
                  onClick={simulateConnection}
                  className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Play className="size-5" />
                  Simulate Connection
                </motion.button>
              )}

              {/* Loading State */}
              {demoStep === 'connecting' && (
                <div className="flex flex-col items-center gap-4 py-8">
                  <Loader2 className="size-12 text-blue-500 animate-spin" />
                  <p className="text-slate-300">Initializing connection...</p>
                </div>
              )}

              {/* Signing State */}
              {demoStep === 'signing' && (
                <div className="flex flex-col items-center gap-4 py-8">
                  <div className="relative">
                    <div className="size-16 rounded-full border-4 border-slate-700 border-t-blue-500 animate-spin" />
                  </div>
                  <p className="text-slate-300">Signing message...</p>
                  <div className="w-full max-w-xs bg-slate-800 rounded-full h-2 overflow-hidden">
                    <motion.div
                      className="h-full bg-blue-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${signingProgress}%` }}
                    />
                  </div>
                  <p className="text-slate-400 text-sm">{signingProgress}%</p>
                </div>
              )}

              {/* Result Panel */}
              {demoStep === 'completed' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-3 p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                    <div className="size-10 bg-green-500 rounded-full flex items-center justify-center">
                      <Check className="size-6 text-white" strokeWidth={3} />
                    </div>
                    <div>
                      <p className="text-green-400 font-semibold">Authentication Successful</p>
                      <p className="text-green-300/70 text-sm">Demo wallet connected</p>
                    </div>
                  </div>

                  {/* JWT Token */}
                  <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-600">
                    <p className="text-xs text-slate-400 mb-2 font-mono">JWT Token:</p>
                    <div className="relative">
                      <p className="font-mono text-xs text-slate-500 blur-sm select-none break-all">
                        {jwtToken}
                      </p>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs text-slate-300 bg-slate-900 px-3 py-1 rounded border border-slate-700">
                          Token Secured
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* /me Response */}
                  <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-600">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-slate-400 font-mono">GET /api/auth/me</p>
                      <span className="text-xs text-green-400 font-mono">200 OK</span>
                    </div>
                    <pre className="text-xs text-slate-300 font-mono overflow-x-auto">
{`{
  "address": "${selectedWallet.address}",
  "status": "${selectedWallet.status}",
  "chainId": 11155111,
  "network": "sepolia",
  "timestamp": "${currentTime}"
}`}
                    </pre>
                  </div>

                  {/* Timestamp */}
                  <div className="flex items-center justify-between p-3 bg-slate-800/30 rounded-lg">
                    <span className="text-sm text-slate-400">Authenticated at:</span>
                    <span className="text-sm text-slate-300 font-mono">{new Date(currentTime).toLocaleTimeString()}</span>
                  </div>

                  <button
                    onClick={resetDemo}
                    className="w-full py-3 px-6 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-all duration-200"
                  >
                    Reset Demo
                  </button>
                </motion.div>
              )}

              {/* Try with Real Wallet CTA */}
              <div className="mt-8 pt-6 border-t border-slate-600">
                <a
                  href={`/?projectId=${import.meta.env.VITE_DEFAULT_PROJECT_ID || 'demo-app'}`}
                  className="w-full py-4 px-6 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-green-500/20"
                >
                  Probar con Wallet Real
                  <ExternalLink className="size-5" />
                </a>
              </div>
            </motion.div>
          </div>

          {/* Step-by-Step Guide Panel */}
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-slate-700/50 rounded-2xl border border-slate-600 p-6 shadow-xl"
              >
                <h3 className="text-xl font-bold text-white mb-4">How It Works</h3>

                <div className="space-y-4">
                  {/* Step 1 */}
                  <div className={`p-4 rounded-xl border-2 transition-all ${
                    demoStep === 'idle' || demoStep === 'connecting'
                      ? 'bg-blue-500/10 border-blue-500'
                      : 'bg-slate-800/30 border-slate-600'
                  }`}>
                    <div className="flex items-start gap-3">
                      <div className={`size-8 rounded-full flex items-center justify-center font-bold ${
                        demoStep === 'idle' || demoStep === 'connecting'
                          ? 'bg-blue-500 text-white'
                          : 'bg-slate-700 text-slate-400'
                      }`}>
                        1
                      </div>
                      <div className="flex-1">
                        <p className="text-white font-semibold mb-2">Generate Challenge</p>
                        <p className="text-slate-300 text-sm mb-3">We generate a one-time challenge nonce</p>
                        <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                          <pre className="text-xs text-slate-300 font-mono">
{`{
  "nonce": "${nonce}",
  "message": "Sign this..."
}`}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className={`p-4 rounded-xl border-2 transition-all ${
                    demoStep === 'signing'
                      ? 'bg-blue-500/10 border-blue-500'
                      : 'bg-slate-800/30 border-slate-600'
                  }`}>
                    <div className="flex items-start gap-3">
                      <div className={`size-8 rounded-full flex items-center justify-center font-bold ${
                        demoStep === 'signing'
                          ? 'bg-blue-500 text-white'
                          : 'bg-slate-700 text-slate-400'
                      }`}>
                        2
                      </div>
                      <div className="flex-1">
                        <p className="text-white font-semibold mb-2">Sign Message</p>
                        <p className="text-slate-300 text-sm">Wallet signs the challenge to prove ownership</p>
                      </div>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className={`p-4 rounded-xl border-2 transition-all ${
                    demoStep === 'completed'
                      ? 'bg-green-500/10 border-green-500'
                      : 'bg-slate-800/30 border-slate-600'
                  }`}>
                    <div className="flex items-start gap-3">
                      <div className={`size-8 rounded-full flex items-center justify-center font-bold ${
                        demoStep === 'completed'
                          ? 'bg-green-500 text-white'
                          : 'bg-slate-700 text-slate-400'
                      }`}>
                        3
                      </div>
                      <div className="flex-1">
                        <p className="text-white font-semibold mb-2">Verify & Issue JWT</p>
                        <p className="text-slate-300 text-sm">Server verifies signature and issues authentication token</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Info Box */}
                <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                  <p className="text-blue-300 text-sm">
                    <span className="font-semibold">💡 Demo Mode:</span> This simulation doesn't require MetaMask or any blockchain transaction. Perfect for testing and evaluation.
                  </p>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Fake MetaMask Popup */}
        <AnimatePresence>
          {showMetaMaskPopup && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center"
              >
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
                >
                  {/* MetaMask Header */}
                  <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-4 flex items-center gap-3">
                    <svg className="size-8" viewBox="0 0 40 40" fill="none">
                      <path d="M32.5 4L20 13L22.5 7L32.5 4Z" fill="#E17726" stroke="#E17726" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M7.5 4L19.8 13.1L17.5 7L7.5 4Z" fill="#E27625" stroke="#E27625" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <div>
                      <p className="text-white font-bold">MetaMask</p>
                      <p className="text-orange-100 text-sm">Signature Request</p>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-6">
                    <h3 className="text-gray-900 font-bold mb-4">Sign Message</h3>
                    <div className="bg-gray-100 rounded-lg p-4 mb-4">
                      <p className="text-gray-700 text-sm font-mono whitespace-pre-wrap break-all">
                        {message}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 mb-4">
                      <Loader2 className="size-6 text-orange-500 animate-spin" />
                      <p className="text-gray-600 text-sm">Auto-signing in demo mode...</p>
                    </div>

                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                      <motion.div
                        className="h-full bg-orange-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${signingProgress}%` }}
                      />
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
