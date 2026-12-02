import { useConnectModal } from '@rainbow-me/rainbowkit';
import { useEffect, useState } from 'react';
import { useAccount, useDisconnect } from 'wagmi';

/**
 * Para cuando la wallet rechaza la cuenta conectada (error 4100: MetaMask no la autorizó para el sitio, por ejemplo
 * si wagmi la reconectó sola): desconecta y abre el modal de RainbowKit, así la wallet vuelve a pedir permiso.
 * RainbowKit solo da `openConnectModal` sin una wallet conectada: se abre recién después de desconectar.
 */
export const useReconectarWallet = () => {
  const { isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const [paso, setPaso] = useState<'nada' | 'desconectando' | 'esperando'>('nada');

  useEffect(() => {
    if (paso === 'desconectando' && !isConnected && openConnectModal) {
      setPaso('esperando');
      openConnectModal();
    }
  }, [paso, isConnected, openConnectModal]);

  const reconectar = () => {
    setPaso('desconectando');
    disconnect();
  };

  return { reconectar, reconectada: paso === 'esperando' && isConnected };
};
