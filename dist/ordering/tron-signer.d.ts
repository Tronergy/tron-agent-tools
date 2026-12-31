import type { TronWeb } from 'tronweb';
import { type Signer } from './agent-energy.js';
export declare function createTronSigner(tronWeb: TronWeb, address: string, readPrivateKey: () => Promise<string>): Signer;
