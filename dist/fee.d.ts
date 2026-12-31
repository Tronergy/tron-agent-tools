type Fetch = typeof fetch;
export type FeeEstimate = {
    receiverHoldsUsdt: boolean;
    energyNeeded: number;
    burnTrx: number;
    maxBandwidthTrx: number;
    rent: {
        seller: string;
        energy: number;
        trx: string;
        quotedAt: string;
        order: string;
    } | null;
    note: string;
};
/** What one USDT (TRC-20) transfer to this receiver costs now. Reads public nodes and a public price. */
export declare function estimateFee({ to }: {
    to: string;
}, fetchImpl?: Fetch): Promise<FeeEstimate | {
    error: string;
}>;
export {};
