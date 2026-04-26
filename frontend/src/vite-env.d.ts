/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONTRACT_ADDRESS: string
  readonly VITE_CHAIN_ID: string
  readonly VITE_DEFAULT_PROJECT_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Declaración para window.ethereum (MetaMask)
interface Window {
  ethereum?: {
    request: (args: { method: string; params?: unknown[] }) => Promise<unknown>
    on: (event: string, handler: (...args: unknown[]) => void) => void
    removeListener: (event: string, handler: (...args: unknown[]) => void) => void
    isMetaMask?: boolean
  }
}
