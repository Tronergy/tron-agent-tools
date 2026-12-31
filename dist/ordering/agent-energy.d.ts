import { type Order, type SignedTx } from './keyless-energy.js';
export type Limits = {
    recipients: string[];
    maxEnergy: number;
    maxOrderSun: number;
    maxDaySun: number;
    payTo?: string;
};
export type Signer = {
    check?(amountSun: number): Promise<void>;
    sign(order: Order): Promise<SignedTx>;
    broadcast(tx: SignedTx): Promise<unknown>;
};
export type Request = {
    id: string;
    recipient: string;
    energyAmount: number;
};
export type Result = {
    signed: boolean;
    order: Order;
    broadcastError?: string;
};
export declare class EnergyError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export declare const refuse: (code: string, message: string) => EnergyError;
export declare function createState(file: string): void;
export declare function createEnergyBuyer({ limits, file, signer }: {
    limits: Limits;
    file: string;
    signer: Signer;
}): (request: Request) => Promise<Result>;
