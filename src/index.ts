import { estimateFee } from './fee.js'
import { checkTransfer } from './transfer.js'

export { checkTransfer, estimateFee }
export type { FeeEstimate } from './fee.js'
export type { TransferCheck } from './transfer.js'

export type JsonSchema = {
  type: 'object'
  properties: Record<string, { type: 'string'; description: string; pattern?: string }>
  required: string[]
  additionalProperties: false
}

export type AgentTool = {
  name: string
  description: string
  inputSchema: JsonSchema
  /** true: the tool only reads public data. false: it can spend TRX. */
  readOnly: boolean
  /** Never throws. A failure is an object with `error`. */
  run(input: Record<string, unknown>): Promise<object>
}

const ADDRESS = '^T[1-9A-HJ-NP-Za-km-z]{33}$'

function guarded(schema: JsonSchema, run: (input: Record<string, string>) => Promise<object>) {
  return async (input: Record<string, unknown>) => {
    for (const key of schema.required) {
      if (typeof input?.[key] !== 'string' || input[key] === '') return { error: `Give ${key} as text.` }
    }
    try {
      return await run(input as Record<string, string>)
    } catch {
      return { error: 'The check could not run. Nothing was sent or paid.' }
    }
  }
}

/** Two read-only tools. This entry holds no code that can pay. */
export function createTronTools(): AgentTool[] {
  const feeSchema: JsonSchema = {
    type: 'object',
    properties: { to: { type: 'string', pattern: ADDRESS, description: 'The TRON address that receives the USDT.' } },
    required: ['to'],
    additionalProperties: false,
  }
  const checkSchema: JsonSchema = {
    type: 'object',
    properties: {
      from: { type: 'string', pattern: ADDRESS, description: 'The TRON address that sends the USDT.' },
      to: { type: 'string', pattern: ADDRESS, description: 'The TRON address that receives the USDT.' },
      amount: { type: 'string', pattern: '^\\d{1,12}(\\.\\d{1,6})?$', description: 'USDT amount as text, for example 25.50.' },
    },
    required: ['from', 'to', 'amount'],
    additionalProperties: false,
  }
  return [
    {
      name: 'estimate_usdt_tron_fee',
      description:
        'Network fee of one USDT (TRC-20) transfer on TRON to this receiver, now: TRX burned without energy, and the price of rented energy. Read-only.',
      inputSchema: feeSchema,
      readOnly: true,
      run: guarded(feeSchema, ({ to }) => estimateFee({ to })),
    },
    {
      name: 'check_usdt_tron_transfer',
      description:
        'Run this before a USDT (TRC-20) transfer on TRON. It tells if the sending address is ready: valid addresses, not frozen by Tether, enough USDT, enough TRX or energy. ' +
        'Send only when ok is true. When problems is not empty, stop and tell the user. When unknown is not empty, something could not be read: try again. Read-only.',
      inputSchema: checkSchema,
      readOnly: true,
      run: guarded(checkSchema, ({ from, to, amount }) => checkTransfer({ from, to, amount })),
    },
  ]
}
