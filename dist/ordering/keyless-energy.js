const API = 'https://apiv2.tronergy.io/api/energy_shop/public';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const doNotRepeat = ['SHOP_DISABLED', 'TOO_MANY_OPEN_ORDERS', 'TOO_MANY_ORDERS_TODAY', 'TOO_MANY_PAYMENT_REPORTS'];
async function call(path, body) {
    for (let attempt = 1;; attempt++) {
        const limit = new AbortController();
        const timer = setTimeout(() => limit.abort(), 10_000);
        let status = 0; // 0: no usable answer
        let code = 'NO_ANSWER';
        try {
            const response = await fetch(API + path, {
                method: body ? 'POST' : 'GET',
                headers: body && { 'content-type': 'application/json' },
                body: body && JSON.stringify(body),
                signal: limit.signal,
            });
            const data = await response.json();
            if (data.ok)
                return data;
            status = response.status;
            code = data.error;
        }
        catch {
            status = 0;
        }
        finally {
            clearTimeout(timer);
        }
        const repeat = (status === 0 || status === 429 || status >= 500) && !doNotRepeat.includes(code);
        if (!repeat || attempt === 4)
            throw Object.assign(new Error(`${status} ${code}`), { status, code });
        await pause(1_000 * attempt);
    }
}
// Call it again with the saved purchase after an error or a restart. Run it once at a time.
export async function buyEnergy(purchase, wallet) {
    if (!purchase.orderId) {
        const { key, recipient, energyAmount } = purchase;
        const created = await call('/orders', { recipient, energyAmount, idempotencyKey: key });
        purchase = { ...purchase, orderId: created.order.id, accessToken: created.accessToken };
        await wallet.save(purchase);
    }
    const { orderId, accessToken } = purchase;
    const read = async () => (await call(`/orders/${orderId}?token=${accessToken}`)).order;
    let order = await read();
    if (!purchase.signedTx) {
        const asAgreed = order.recipient === purchase.recipient &&
            order.energyAmount >= purchase.energyAmount &&
            BigInt(order.amountSun) <= BigInt(purchase.maxSun);
        if (!asAgreed)
            throw Object.assign(new Error('The order is not what the user asked for. Do not pay it.'), { code: 'ORDER_NOT_AS_AGREED' });
        if (order.state !== 'awaiting_payment' || !(await wallet.confirm(order)))
            return order;
        order = await read();
        if (order.secondsLeftToPay < 90)
            return order;
        purchase = { ...purchase, signedTx: await wallet.sign(order) };
        await wallet.save(purchase); // before the broadcast, so a restart cannot pay twice
    }
    const signedTx = purchase.signedTx;
    if (order.state === 'awaiting_payment') {
        await wallet.broadcast(signedTx).catch(() => undefined); // the order state shows if it arrived
    }
    if (!order.final) {
        await call(`/orders/${orderId}/payment?token=${accessToken}`, { txHash: signedTx.txID }).catch(() => undefined);
    }
    for (const end = Date.now() + 180_000; Date.now() < end; await pause(3_000)) {
        order = await read();
        if (order.final || order.state === 'refund_owed')
            break;
    }
    return order;
}
