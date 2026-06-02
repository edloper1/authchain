export const IDENTITY_AUTH_ABI = [
  'function registerIdentity() external',
  'function isRegistered(address user) external view returns (bool)',
] as const;

export const CONTRACT_ADDRESS: string =
  import.meta.env.VITE_CONTRACT_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3';
