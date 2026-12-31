export const NODES: string[]
export const USDT: string
export const RATE: string
export function addressToHex(address: string): Promise<string | null>
export function parseUnits(text: string): bigint | null
export type TransferCheck = {
  ok: boolean
  problems: string[]
  unknown: string[]
  amount?: string
  receiverHoldsUsdt?: boolean | null
  energy?: { needed: number | null; there: number | null }
  burnTrx?: number | null
  suggestedFeeLimitSun?: number | null
  rent?: { seller: string; energy: number; trx: string; quotedAt: string; order: string } | null
}
export function checkTransfer(input: { from: string; to: string; amount: string; source?: string }, fetchImpl?: typeof fetch): Promise<TransferCheck>
