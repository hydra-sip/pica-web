import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { http, createConfig } from 'wagmi';
import { connect, getAccount } from 'wagmi/actions';
import { defineChain } from 'viem';
import { baseSepolia, sepolia as sepoliaReal } from 'wagmi/chains';
import { mock } from 'wagmi/connectors';
import { CUENTA_DE_PRUEBA, RPC_BASE_SEPOLIA } from '../mocks/cadenaHandlers';
import {
  configWallet,
  OPCIONES_DE_LECTURA,
  usarConfigWallet,
} from '../billetera/cripto/configWallet';

/**
 * La wallet de las pruebas: el conector `mock` de wagmi, ya conectado con `CUENTA_DE_PRUEBA`. Lo que no resuelve
 * él mismo (balance, gas, envío, recibo) va al RPC de Base Sepolia, que simula `cadenaHandlers`. Con
 * `enOtraRed`, arranca en Ethereum Sepolia, para probar la red equivocada.
 */
// la "otra red": el conector `mock` manda a su RPC por defecto lo que no resuelve, así que va al nodo simulado
const sepolia = defineChain({ ...sepoliaReal, rpcUrls: { default: { http: [RPC_BASE_SEPOLIA] } } });

export const conectarWalletDePrueba = ({ enOtraRed = false }: { enOtraRed?: boolean } = {}) => {
  const chains = enOtraRed ? ([sepolia, baseSepolia] as const) : ([baseSepolia, sepolia] as const);
  usarConfigWallet(
    createConfig({
      ...OPCIONES_DE_LECTURA,
      chains,
      connectors: [
        mock({
          accounts: [CUENTA_DE_PRUEBA],
          features: { defaultConnected: true, reconnect: true },
        }),
      ],
      transports: {
        [baseSepolia.id]: http(RPC_BASE_SEPOLIA),
        [sepolia.id]: http(RPC_BASE_SEPOLIA),
      },
    })
  );
};

/** Lo que responde MetaMask cuando la cuenta conectada no está autorizada para el sitio. */
export const CUENTA_NO_AUTORIZADA = {
  code: 4100,
  message: 'The requested account and/or method has not been authorized by the user.',
};

/**
 * Después de «Volver a conectar»: espera que la wallet se desconecte y la vuelve a conectar, como haría el usuario
 * desde el modal de RainbowKit.
 */
export const volverAConectar = async () => {
  const config = configWallet();
  await waitFor(() => expect(getAccount(config).status).toBe('disconnected'));
  await act(async () => {
    await connect(config, { connector: config.connectors[0] });
  });
};
