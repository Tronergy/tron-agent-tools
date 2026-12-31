// Reads public TRON nodes and the public price. Sends and orders nothing.
import assert from 'node:assert/strict'
import { createTronTools } from '../dist/index.js'

const [fee, check] = createTronTools()
const holder = 'TNXoiAJ3dct8Fjg4M9fkLFh9S2v9TXc32G' // a public exchange wallet
const answer = await fee.run({ to: holder })
console.log(answer)
assert.equal(answer.receiverHoldsUsdt, true)
assert.ok(answer.burnTrx > 0)
const ready = await check.run({ from: holder, to: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8', amount: '1' })
console.log(ready)
assert.deepEqual(ready.unknown, [])
