import { toast } from 'sonner';

export const truncateAddress = (addr: string): string =>
  `${addr.slice(0, 6)}...${addr.slice(-4)}`;

export const copyToClipboard = (text: string): void => {
  navigator.clipboard.writeText(text);
  toast.success('Copiado al portapapeles', { duration: 2000 });
};

export const formatTime = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
