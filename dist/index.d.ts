import { estimateFee } from './fee.js';
import { checkTransfer } from './transfer.js';
export { checkTransfer, estimateFee };
export type { FeeEstimate } from './fee.js';
export type { TransferCheck } from './transfer.js';
export type JsonSchema = {
    type: 'object';
    properties: Record<string, {
        type: 'string';
        description: string;
        pattern?: string;
    }>;
    required: string[];
    additionalProperties: false;
};
export type AgentTool = {
    name: string;
    description: string;
    inputSchema: JsonSchema;
    /** true: the tool only reads public data. false: it can spend TRX. */
    readOnly: boolean;
    /** Never throws. A failure is an object with `error`. */
    run(input: Record<string, unknown>): Promise<object>;
};
/** Two read-only tools. This entry holds no code that can pay. */
export declare function createTronTools(): AgentTool[];
