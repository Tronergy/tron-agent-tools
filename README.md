# tron-agent-tools

Tools for AI agents that send USDT (TRC-20) on TRON. An agent without energy burns about 6.4 TRX for a transfer, or about 13 TRX when the receiver holds no USDT, and a transfer with too little TRX fails and still costs TRX. These tools let the agent see that before it sends.

| Tool | What it does | Can it spend? |
|---|---|---|
| `estimate_usdt_tron_fee` | Fee for this receiver now: burned TRX, and the price of rented energy | No |
| `check_usdt_tron_transfer` | Is the sender ready: addresses, Tether freeze, USDT, TRX and energy | No |
| `order_tron_energy` | Buys energy for a payout that your program knows | Yes. You do not get it unless you add it |

Works with the Vercel AI SDK 7, LangChain.js 1, ElizaOS 2, and any framework that takes a name, a JSON schema and a function.

## Install

Node.js 22.13 or newer. It installs from GitHub:

```sh
npm install github:Tronergy/tron-agent-tools
```

## Two tools that only read

No account, no API key, no wallet.

**Vercel AI SDK**

```js
import { generateText, jsonSchema, stepCountIs, tool } from 'ai'
import { createTronTools } from 'tron-agent-tools'
import { toAiSdk } from 'tron-agent-tools/adapters'

const tools = toAiSdk(createTronTools(), { tool, jsonSchema })
const { text } = await generateText({ model, tools, stopWhen: stepCountIs(5), prompt: 'What does it cost to send USDT to T...?' })
```

**LangChain.js and LangGraph.js**

```js
import { tool } from '@langchain/core/tools'
import { createTronTools } from 'tron-agent-tools'
import { toLangChain } from 'tron-agent-tools/adapters'

const tools = toLangChain(createTronTools(), tool)
```

**ElizaOS**

```js
import { createTronTools } from 'tron-agent-tools'
import { toElizaPlugin } from 'tron-agent-tools/adapters'

export const tronPlugin = toElizaPlugin(createTronTools()) // add it to the plugins of your agent
```

**Anything else:** each tool is `{ name, description, inputSchema, readOnly, run }`, and `run(input)` returns an object.

Python: `pip install langchain-tronergy` has two tools that compare fees.

## Let the agent buy energy

**This spends real TRX on TRON mainnet. There is no test network.** Use a wallet that holds only what you can lose.

```js
import { TronWeb } from 'tronweb'
import { createTronTools } from 'tron-agent-tools'
import { createOrderTool, createState, createTronSigner } from 'tron-agent-tools/ordering'

// Once, before the first start: createState('purchases.db')

const wallet = 'T...' // the wallet of the agent: it sends the USDT, gets the energy and pays the TRX
const payouts = new Map([['payout-1042', { from: wallet, energyAmount: 65_000 }]]) // filled by your program

const tools = [
  ...createTronTools(),
  createOrderTool({
    file: 'purchases.db',
    limits: { recipients: [wallet], maxEnergy: 131_000, maxOrderSun: 4_000_000, maxDaySun: 10_000_000 },
    signer: createTronSigner(new TronWeb({ fullHost: 'https://api.trongrid.io' }), wallet, readPrivateKey),
    findPayout: async (id) => payouts.get(id),
    onError: console.error,
  }),
]
```

1 TRX is 1,000,000 sun, so these limits are 4 TRX for one order and 10 TRX in 24 hours. Use 65,000 energy when the receiver of the USDT holds USDT, and 131,000 when it holds none.

- **The model cannot change a limit.** It can only name a payout from your list. Address, size, price and the total of 24 hours are checked in code before anything is signed.
- **One payout pays once.** Also after a crash or when the model asks again. The file remembers it, so keep it on a disk that stays.
- **The model never sees the private key.** `readPrivateKey` is your function, and only the signer calls it. The key is not sent to Tronergy. To use another wallet or a signing service, write your own `sign` and `broadcast`.
- **It stops itself.** After an order that was not delivered it buys nothing new until the refund is back.
- **In ElizaOS** this tool has the role gate `OWNER`, so ElizaOS should not offer it to people who chat with your agent.
- The limits are in your program. Somebody who has the private key can ignore them.

## What is not proven

- The order tool is tested on a stand-in for the shop. No agent has bought energy on mainnet with this package. Make one small purchase yourself and watch it first.
- The adapters are tested with `ai` 7.1.23, `@langchain/core` 1.5.7 and `@elizaos/core` 2.0.5. Other versions may differ.
- This is not x402, and Tronergy does not support x402.

## Who wrote this

[Tronergy](https://tronergy.io), a seller of TRON energy. The tools show our live price and a link to our shop. Other sellers have other prices, and the two read-only tools are useful without buying anything. The check sends the addresses to public TRON nodes (publicnode.com, and TronGrid if that fails), and only the energy amount to our price API. The link holds the addresses after `#`.

Guide with all payment rules: [Let an AI agent buy TRON energy](https://docs.tronergy.io/docs/guides/ai-agent-energy)

Tests: `npm test` needs no network. `npm run test:live` reads mainnet.

MIT licence.

## 中文

给在波场（TRON）上转 USDT（TRC-20）的 AI 智能体用的工具：估算手续费、转账前检查地址和余额。这两个工具只读取数据，不需要账号、API key 或私钥。第三个工具可以购买能量，默认没有，需要您自己添加并设置金额上限；模型看不到私钥，也不能修改上限。支持 Vercel AI SDK、LangChain.js 和 ElizaOS。购买功能只在模拟环境中测试过，请先自己做一笔小额购买。
