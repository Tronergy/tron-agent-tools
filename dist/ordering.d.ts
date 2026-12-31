import type { AgentTool } from './index.js';
import { type Limits, type Signer } from './ordering/agent-energy.js';
export { createState, EnergyError, type Limits, type Signer } from './ordering/agent-energy.js';
export { createTronSigner } from './ordering/tron-signer.js';
export type Ordering = {
    /** SQLite file that remembers every payment. Make it once with createState(file). */
    file: string;
    /** The hard limits. The model cannot see or change them. */
    limits: Limits;
    /** Your wallet. The private key stays inside it and is never given to this package's tools. */
    signer: Signer;
    /** Your list of payouts. The model can only name one of them. */
    findPayout(id: string): Promise<{
        from: string;
        energyAmount: 65_000 | 131_000;
    } | undefined>;
    /** Gets errors that the model must not read. */
    onError(error: unknown): void;
};
/** The only tool that can spend. Nothing makes it for you: you import it and give it limits. */
export declare function createOrderTool(ordering: Ordering): AgentTool;
