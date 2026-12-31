import { createEnergyBuyer } from './ordering/agent-energy.js';
import { createEnergyTool, onlyKnownPayouts } from './ordering/tool.js';
export { createState, EnergyError } from './ordering/agent-energy.js';
export { createTronSigner } from './ordering/tron-signer.js';
/** The only tool that can spend. Nothing makes it for you: you import it and give it limits. */
export function createOrderTool(ordering) {
    const { file, limits, signer, findPayout, onError } = ordering;
    if (typeof findPayout !== 'function' || typeof onError !== 'function' || typeof signer?.sign !== 'function' || typeof signer?.broadcast !== 'function') {
        throw new Error('ordering needs file, limits, signer, findPayout and onError.');
    }
    const known = onlyKnownPayouts(createEnergyBuyer({ file, limits, signer }), async (id) => {
        const payout = await findPayout(id);
        return payout && { recipient: payout.from, energyAmount: payout.energyAmount };
    });
    const buyer = createEnergyTool(known, onError);
    const orderSchema = {
        type: 'object',
        properties: { payoutId: { type: 'string', description: 'The ID of the payout this energy is for. Never change it for a new try.' } },
        required: ['payoutId'],
        additionalProperties: false,
    };
    return {
        name: 'order_tron_energy',
        description: 'Buys TRON energy for 1 hour for the sending wallet of one known payout and pays with real TRX, inside limits that you cannot change. ' +
            'The same payoutId never pays twice, so repeat it after a temporary error. Send the USDT only after state is delivered. ' +
            'Stop and tell the user after refund_owed, refunded, payment_reverted, expired with signed true, a broadcastError, ' +
            'REFUND_OPEN, NOT_ENOUGH_TRX, UNKNOWN_ID or a LIMIT error.',
        inputSchema: orderSchema,
        readOnly: false,
        run: async (input) => {
            const id = input?.payoutId;
            if (typeof id !== 'string' || id === '')
                return { error: 'Give payoutId as text. Nothing was paid.' };
            return buyer.run({ id, recipient: '', energyAmount: 0 });
        },
    };
}
