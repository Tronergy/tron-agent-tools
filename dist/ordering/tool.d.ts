import { type Request, type Result } from './agent-energy.js';
type Buy = (request: Request) => Promise<Result>;
export declare function onlyKnownPayouts(buy: Buy, find: (id: string) => Promise<Omit<Request, 'id'> | undefined>): Buy;
export declare function createEnergyTool(buy: Buy, onError: (error: unknown) => void): {
    name: string;
    description: string;
    inputSchema: {
        type: string;
        properties: {
            id: {
                type: string;
                description: string;
            };
            recipient: {
                type: string;
                description: string;
            };
            energyAmount: {
                type: string;
                minimum: number;
                maximum: number;
                description: string;
            };
        };
        required: string[];
        additionalProperties: boolean;
    };
    run(request: Request): Promise<{
        broadcastError?: string | undefined;
        signed: boolean;
        state: string;
        final: boolean;
        energyAmount: number;
        amountTrx: number;
        refund: {
            status: string;
            amountTrx: number;
        } | null;
        error?: undefined;
        message?: undefined;
    } | {
        error: string;
        message: string;
    }>;
};
export {};
