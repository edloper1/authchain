import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Link2,
  Check,
  Loader2,
  X,
  AlertTriangle,
  Info,
  AlertCircle,
  CheckCircle,
  XCircle,
  Circle,
  Wifi,
  WifiOff
} from 'lucide-react';

// Component Library - Buttons
type ButtonVariant = 'default' | 'hover' | 'loading' | 'disabled';

const Button = ({ variant, children }: { variant: ButtonVariant; children: React.ReactNode }) => {
  const baseClasses = "px-6 py-3 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2";

  const variantClasses = {
    default: "bg-gradient-to-r from-blue-600 to-blue-500 text-white cursor-pointer",
    hover: "bg-gradient-to-r from-blue-500 to-blue-400 text-white cursor-pointer shadow-lg shadow-blue-500/30 scale-102",
    loading: "bg-gradient-to-r from-blue-600 to-blue-500 text-white cursor-wait opacity-90",
    disabled: "bg-slate-700 text-slate-500 cursor-not-allowed opacity-50"
  };

  return (
    <div className={`${baseClasses} ${variantClasses[variant]}`}>
      {variant === 'loading' && <Loader2 className="size-5 animate-spin" />}
      {children}
    </div>
  );
};

// Component Library - Toast
type ToastType = 'success' | 'error' | 'warning' | 'info';

const Toast = ({ type, title, description }: { type: ToastType; title: string; description?: string }) => {
  const config = {
    success: {
      icon: <Check className="size-5" />,
      borderColor: 'border-l-green-500',
      iconBg: 'bg-green-500',
      textColor: 'text-green-400'
    },
    error: {
      icon: <X className="size-5" />,
      borderColor: 'border-l-red-500',
      iconBg: 'bg-red-500',
      textColor: 'text-red-400'
    },
    warning: {
      icon: <AlertTriangle className="size-5" />,
      borderColor: 'border-l-amber-500',
      iconBg: 'bg-amber-500',
      textColor: 'text-amber-400'
    },
    info: {
      icon: <Info className="size-5" />,
      borderColor: 'border-l-blue-500',
      iconBg: 'bg-blue-500',
      textColor: 'text-blue-400'
    }
  };

  const { icon, borderColor, iconBg, textColor } = config[type];

  return (
    <div className={`bg-slate-900/95 backdrop-blur-lg border-l-4 ${borderColor} border border-slate-700 rounded-xl p-4 shadow-2xl max-w-sm`}>
      <div className="flex items-start gap-3">
        <div className={`${iconBg} rounded-lg p-2 flex-shrink-0`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-medium mb-1">{title}</p>
          {description && <p className="text-slate-400 text-sm">{description}</p>}
        </div>
      </div>
    </div>
  );
};

// Component Library - Step Indicator
type StepState = 'pending' | 'active' | 'complete' | 'error';

const StepIndicator = ({ state, number }: { state: StepState; number: number }) => {
  const config = {
    pending: {
      bg: 'bg-slate-700',
      text: 'text-slate-400',
      icon: <span className="font-bold">{number}</span>,
      ring: ''
    },
    active: {
      bg: 'bg-blue-500',
      text: 'text-white',
      icon: <span className="font-bold">{number}</span>,
      ring: 'ring-4 ring-blue-500/30 animate-pulse'
    },
    complete: {
      bg: 'bg-green-500',
      text: 'text-white',
      icon: <CheckCircle className="size-6" strokeWidth={2.5} />,
      ring: ''
    },
    error: {
      bg: 'bg-red-500',
      text: 'text-white',
      icon: <XCircle className="size-6" strokeWidth={2.5} />,
      ring: 'ring-4 ring-red-500/30'
    }
  };

  const { bg, text, icon, ring } = config[state];

  return (
    <div className={`size-12 rounded-full ${bg} ${text} ${ring} flex items-center justify-center transition-all duration-300`}>
      {icon}
    </div>
  );
};

// Component Library - Wallet Badge
type WalletState = 'disconnected' | 'connecting' | 'connected' | 'wrong-network';

const WalletBadge = ({ state, address }: { state: WalletState; address?: string }) => {
  const truncateAddress = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  const config = {
    disconnected: {
      bg: 'bg-slate-700',
      border: 'border-slate-600',
      text: 'text-slate-400',
      icon: <WifiOff className="size-4" />,
      label: 'Disconnected',
      dot: null
    },
    connecting: {
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/30',
      text: 'text-amber-400',
      icon: <Loader2 className="size-4 animate-spin" />,
      label: 'Connecting...',
      dot: <div className="size-2 bg-amber-400 rounded-full animate-pulse" />
    },
    connected: {
      bg: 'bg-green-500/10',
      border: 'border-green-500/30',
      text: 'text-green-400',
      icon: <Wifi className="size-4" />,
      label: address ? truncateAddress(address) : 'Connected',
      dot: <div className="size-2 bg-green-400 rounded-full animate-pulse" />
    },
    'wrong-network': {
      bg: 'bg-red-500/10',
      border: 'border-red-500/30',
      text: 'text-red-400',
      icon: <AlertCircle className="size-4" />,
      label: 'Wrong Network',
      dot: <div className="size-2 bg-red-400 rounded-full animate-pulse" />
    }
  };

  const { bg, border, text, icon, label, dot } = config[state];

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 ${bg} border ${border} rounded-full ${text} font-mono text-sm`}>
      {dot}
      {icon}
      <span className="font-medium">{label}</span>
    </div>
  );
};

// Main Design System Showcase
export default function DesignSystem() {
  const [buttonHover, setButtonHover] = useState<number | null>(null);

  return (
    <div className="size-full bg-[#0F172A] overflow-auto">
      <div className="max-w-7xl mx-auto p-8">
        {/* Header */}
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-4">
            <div className="size-16 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center">
              <Link2 className="size-9 text-white" />
            </div>
            <div>
              <h1 className="text-4xl font-bold text-white mb-2">AuthBlock Design System</h1>
              <p className="text-slate-400">Reusable component library with variants</p>
            </div>
          </div>
        </div>

        <div className="space-y-16">
          {/* Buttons Section */}
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Buttons</h2>
              <p className="text-slate-400">Primary action buttons with interactive states</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-blue-500/20 text-blue-400 text-xs font-mono rounded">
                    default
                  </span>
                </div>
                <Button variant="default">Connect Wallet</Button>
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  State: Default / Idle
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-purple-500/20 text-purple-400 text-xs font-mono rounded">
                    hover
                  </span>
                </div>
                <Button variant="hover">Connect Wallet</Button>
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  State: Hover / Focus
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-amber-500/20 text-amber-400 text-xs font-mono rounded">
                    loading
                  </span>
                </div>
                <Button variant="loading">Connecting...</Button>
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  State: Loading / Processing
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-slate-600/20 text-slate-500 text-xs font-mono rounded">
                    disabled
                  </span>
                </div>
                <Button variant="disabled">Connect Wallet</Button>
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  State: Disabled / Inactive
                </div>
              </div>
            </div>

            {/* Interactive Demo */}
            <div className="mt-8 bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">Interactive Demo</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {(['default', 'hover', 'loading', 'disabled'] as ButtonVariant[]).map((variant, idx) => (
                  <div
                    key={variant}
                    onMouseEnter={() => setButtonHover(idx)}
                    onMouseLeave={() => setButtonHover(null)}
                  >
                    <Button variant={buttonHover === idx ? 'hover' : variant}>
                      {variant === 'loading' ? 'Processing...' : 'Click Me'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Toast Notifications Section */}
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Toast Notifications</h2>
              <p className="text-slate-400">Feedback messages with contextual styling</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-green-500/20 text-green-400 text-xs font-mono rounded">
                    success
                  </span>
                </div>
                <Toast
                  type="success"
                  title="Authenticated successfully"
                  description="Welcome back to AuthBlock"
                />
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  Use: Success confirmations
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-red-500/20 text-red-400 text-xs font-mono rounded">
                    error
                  </span>
                </div>
                <Toast
                  type="error"
                  title="Signature rejected by MetaMask"
                  description="Please try again"
                />
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  Use: Error messages
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-amber-500/20 text-amber-400 text-xs font-mono rounded">
                    warning
                  </span>
                </div>
                <Toast
                  type="warning"
                  title="Wrong network — switch to Sepolia"
                  description="Current: Mainnet"
                />
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  Use: Warnings & alerts
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-blue-500/20 text-blue-400 text-xs font-mono rounded">
                    info
                  </span>
                </div>
                <Toast
                  type="info"
                  title="Challenge expires in 4:32"
                  description="Complete authentication soon"
                />
                <div className="mt-4 text-xs text-slate-500 font-mono">
                  Use: Informational messages
                </div>
              </div>
            </div>
          </section>

          {/* Step Indicators Section */}
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Step Indicators</h2>
              <p className="text-slate-400">Progress tracking for multi-step flows</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-slate-600/20 text-slate-400 text-xs font-mono rounded">
                    pending
                  </span>
                </div>
                <StepIndicator state="pending" number={1} />
                <div className="mt-4 text-center">
                  <p className="text-white font-medium mb-1">Step 1</p>
                  <p className="text-sm text-slate-400">Not started yet</p>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-blue-500/20 text-blue-400 text-xs font-mono rounded">
                    active
                  </span>
                </div>
                <StepIndicator state="active" number={2} />
                <div className="mt-4 text-center">
                  <p className="text-white font-medium mb-1">Step 2</p>
                  <p className="text-sm text-slate-400">Currently processing</p>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-green-500/20 text-green-400 text-xs font-mono rounded">
                    complete
                  </span>
                </div>
                <StepIndicator state="complete" number={3} />
                <div className="mt-4 text-center">
                  <p className="text-white font-medium mb-1">Step 3</p>
                  <p className="text-sm text-slate-400">Successfully completed</p>
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col items-center">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-red-500/20 text-red-400 text-xs font-mono rounded">
                    error
                  </span>
                </div>
                <StepIndicator state="error" number={4} />
                <div className="mt-4 text-center">
                  <p className="text-white font-medium mb-1">Step 4</p>
                  <p className="text-sm text-slate-400">Failed / Error state</p>
                </div>
              </div>
            </div>

            {/* Flow Example */}
            <div className="mt-8 bg-slate-900 border border-slate-800 rounded-xl p-8">
              <h3 className="text-lg font-semibold text-white mb-6">Complete Flow Example</h3>
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center">
                  <StepIndicator state="complete" number={1} />
                  <p className="text-sm text-slate-400 mt-2">Connect</p>
                </div>
                <div className="w-16 h-0.5 bg-green-500" />
                <div className="flex flex-col items-center">
                  <StepIndicator state="complete" number={2} />
                  <p className="text-sm text-slate-400 mt-2">Verify</p>
                </div>
                <div className="w-16 h-0.5 bg-blue-500" />
                <div className="flex flex-col items-center">
                  <StepIndicator state="active" number={3} />
                  <p className="text-sm text-slate-400 mt-2">Sign</p>
                </div>
                <div className="w-16 h-0.5 bg-slate-700" />
                <div className="flex flex-col items-center">
                  <StepIndicator state="pending" number={4} />
                  <p className="text-sm text-slate-400 mt-2">Done</p>
                </div>
              </div>
            </div>
          </section>

          {/* Wallet Badges Section */}
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Wallet Badges</h2>
              <p className="text-slate-400">Connection status indicators</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-slate-600/20 text-slate-400 text-xs font-mono rounded">
                    disconnected
                  </span>
                </div>
                <div className="flex justify-center">
                  <WalletBadge state="disconnected" />
                </div>
                <div className="mt-4 text-xs text-slate-500 font-mono text-center">
                  No wallet connected
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-amber-500/20 text-amber-400 text-xs font-mono rounded">
                    connecting
                  </span>
                </div>
                <div className="flex justify-center">
                  <WalletBadge state="connecting" />
                </div>
                <div className="mt-4 text-xs text-slate-500 font-mono text-center">
                  Connection in progress
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-green-500/20 text-green-400 text-xs font-mono rounded">
                    connected
                  </span>
                </div>
                <div className="flex justify-center">
                  <WalletBadge state="connected" address="0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7" />
                </div>
                <div className="mt-4 text-xs text-slate-500 font-mono text-center">
                  Wallet connected successfully
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <div className="mb-4">
                  <span className="inline-block px-2 py-1 bg-red-500/20 text-red-400 text-xs font-mono rounded">
                    wrong-network
                  </span>
                </div>
                <div className="flex justify-center">
                  <WalletBadge state="wrong-network" />
                </div>
                <div className="mt-4 text-xs text-slate-500 font-mono text-center">
                  Connected to incorrect network
                </div>
              </div>
            </div>
          </section>

          {/* Color Palette */}
          <section>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Color Palette</h2>
              <p className="text-slate-400">AuthBlock brand colors and semantic colors</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[
                { name: 'Primary Blue', class: 'bg-blue-500', hex: '#3B82F6' },
                { name: 'Cyan Accent', class: 'bg-cyan-500', hex: '#06B6D4' },
                { name: 'Success Green', class: 'bg-green-500', hex: '#10B981' },
                { name: 'Error Red', class: 'bg-red-500', hex: '#EF4444' },
                { name: 'Warning Amber', class: 'bg-amber-500', hex: '#F59E0B' },
                { name: 'Info Blue', class: 'bg-blue-400', hex: '#60A5FA' },
                { name: 'Background', class: 'bg-[#0F172A]', hex: '#0F172A' },
                { name: 'Card BG', class: 'bg-slate-900', hex: '#0F172A' },
                { name: 'Border', class: 'bg-slate-800', hex: '#1E293B' },
                { name: 'Text Primary', class: 'bg-white', hex: '#FFFFFF' },
                { name: 'Text Secondary', class: 'bg-slate-400', hex: '#94A3B8' },
                { name: 'Orange Accent', class: 'bg-orange-500', hex: '#F97316' },
              ].map((color) => (
                <div key={color.name} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <div className={`${color.class} h-20 rounded-lg mb-3 border border-slate-700`} />
                  <p className="text-white text-sm font-medium mb-1">{color.name}</p>
                  <code className="text-xs text-slate-500 font-mono">{color.hex}</code>
                </div>
              ))}
            </div>
          </section>

          {/* Typography */}
          <section className="mb-16">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-white mb-2">Typography</h2>
              <p className="text-slate-400">Font styles and hierarchy</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 space-y-6">
              <div>
                <h1 className="text-4xl font-bold text-white mb-2">Heading 1 - Bold 36px</h1>
                <code className="text-xs text-slate-500 font-mono">text-4xl font-bold</code>
              </div>
              <div>
                <h2 className="text-3xl font-bold text-white mb-2">Heading 2 - Bold 30px</h2>
                <code className="text-xs text-slate-500 font-mono">text-3xl font-bold</code>
              </div>
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">Heading 3 - Bold 24px</h3>
                <code className="text-xs text-slate-500 font-mono">text-2xl font-bold</code>
              </div>
              <div>
                <p className="text-lg text-white mb-2">Body Large - Regular 18px</p>
                <code className="text-xs text-slate-500 font-mono">text-lg</code>
              </div>
              <div>
                <p className="text-base text-white mb-2">Body Regular - Regular 16px</p>
                <code className="text-xs text-slate-500 font-mono">text-base</code>
              </div>
              <div>
                <p className="text-sm text-slate-400 mb-2">Body Small - Regular 14px</p>
                <code className="text-xs text-slate-500 font-mono">text-sm text-slate-400</code>
              </div>
              <div>
                <code className="text-sm text-slate-300 font-mono mb-2 block">Monospace - 14px (Wallet addresses, code)</code>
                <code className="text-xs text-slate-500 font-mono">font-mono</code>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
