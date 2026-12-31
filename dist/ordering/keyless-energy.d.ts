export type Order = {
    id: string;
    recipient: string;
    energyAmount: number;
    payTo: string;
    amountSun: string;
    amountTrx: string;
    expiresAt: string;
    secondsLeftToPay: number;
    estimatedDeliverySeconds: number;
    state: string;
    final: boolean;
    refund: {
        status: string;
        amountTrx: string;
        toAddress: string;
        txHash: string | null;
    } | null;
};
export type SignedTx = {
    txID: string;
};
export type Purchase = {
    key: string;
    recipient: string;
    energyAmount: number;
    maxSun: string;
    orderId?: string;
    accessToken?: string;
    signedTx?: SignedTx;
};
export type Wallet = {
    save(purchase: Purchase): Promise<void>;
    confirm(order: Order): Promise<boolean>;
    sign(order: Order): Promise<SignedTx>;
    broadcast(tx: SignedTx): Promise<unknown>;
};
export declare function buyEnergy(purchase: Purchase, wallet: Wallet): Promise<Order>;
