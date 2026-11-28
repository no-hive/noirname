import { EthereumProvider } from '@walletconnect/ethereum-provider';
import QRCode from 'qrcode';

// Extracted from the v0.3 prototype. This adapter is not wired into the current app.
export async function createWalletConnectProvider(options: {
  projectId: string;
  qrCanvas: HTMLCanvasElement;
  rpcUrl?: string;
  onUri?: (uri: string) => void;
  onAccountsChanged?: () => void;
  onChainChanged?: () => void;
  onDisconnect?: () => void;
  onError?: (error: unknown) => void;
}) {
  if (!/^[a-f0-9]{32}$/i.test(options.projectId)) throw new Error('A WalletConnect project ID is required.');
  const provider = await EthereumProvider.init({
    projectId: options.projectId,
    optionalChains: [1],
    showQrModal: false,
    ...(options.rpcUrl ? { rpcMap: { 1: options.rpcUrl } } : {}),
    metadata: { name: 'NoirName Prototype', description: 'ENS ownership portal', url: location.origin, icons: [] },
  });
  provider.on('display_uri', (uri: string) => {
    options.onUri?.(uri);
    void QRCode.toCanvas(options.qrCanvas, uri, { width: 280, margin: 2 }).catch(options.onError);
  });
  provider.on('accountsChanged', () => options.onAccountsChanged?.());
  provider.on('chainChanged', () => options.onChainChanged?.());
  provider.on('disconnect', () => options.onDisconnect?.());
  return provider;
}
