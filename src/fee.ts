import { addressToHex, NODES, RATE, USDT } from './transfer.js'

type Fetch = typeof fetch

export type FeeEstimate = {
  receiverHoldsUsdt: boolean
  energyNeeded: number
  burnTrx: number
  maxBandwidthTrx: number
  rent: { seller: string; energy: number; trx: string; quotedAt: string; order: string } | null
  note: string
}

/** What one USDT (TRC-20) transfer to this receiver costs now. Reads public nodes and a public price. */
export async function estimateFee({ to }: { to: string }, fetchImpl: Fetch = (...input) => fetch(...input)): Promise<FeeEstimate | { error: string }> {
  const receiver = await addressToHex(to)
  if (!receiver) return { error: 'The receiver is not a valid TRON address. Copy it again, do not correct it by hand.' }
  if (to === USDT) return { error: 'The receiver is the USDT contract. Money sent there is lost.' }

  const post = async (path: string, body: object): Promise<any> => {
    let last: unknown
    for (const node of NODES) {
      try {
        const response = await fetchImpl(node + path, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return await response.json()
      } catch (error) {
        last = error
      }
    }
    throw last
  }

  let holds: boolean
  let energySun: number
  let bandwidthSun: number
  try {
    const [balance, parameters] = await Promise.all([
      post('/wallet/triggerconstantcontract', {
        owner_address: to,
        contract_address: USDT,
        function_selector: 'balanceOf(address)',
        parameter: receiver.padStart(64, '0'),
        visible: true,
      }),
      post('/wallet/getchainparameters', {}),
    ])
    const word = balance?.constant_result?.[0]
    if (!balance?.result?.result || !/^[0-9a-f]{64}$/i.test(word ?? '')) throw new Error('no balance')
    holds = BigInt(`0x${word}`) > 0n
    const setting = (key: string) => {
      const value = parameters?.chainParameter?.find((entry: { key: string }) => entry.key === key)?.value
      if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`no ${key}`)
      return value as number
    }
    energySun = setting('getEnergyFee')
    bandwidthSun = setting('getTransactionFee')
  } catch {
    return { error: 'The TRON nodes gave no usable answer, so there is no estimate. Try again later.' }
  }

  const energyNeeded = holds ? 64_285 : 130_285
  const size = holds ? 65_000 : 131_000
  const rent = await fetchImpl(RATE + size, { signal: AbortSignal.timeout(8_000) })
    .then(async (response) => {
      const body: any = await response.json()
      if (!response.ok || body.ok !== true || !(Number(body.priceTrx) > 0)) return null
      return {
        seller: 'Tronergy (it wrote this tool; other sellers have other prices)',
        energy: size,
        trx: String(body.priceTrx),
        quotedAt: String(body.quotedAt),
        order: `https://dash.tronergy.io/buy?utm_source=agent-tools&utm_medium=tool&utm_campaign=tron-agent-tools#energy=${size}`,
      }
    })
    .catch(() => null)

  return {
    receiverHoldsUsdt: holds,
    energyNeeded,
    burnTrx: (energyNeeded * energySun) / 1e6,
    maxBandwidthTrx: (345 * bandwidthSun) / 1e6,
    rent,
    note: 'burnTrx is for a sending wallet without energy. Bandwidth is burned too when the free daily part is used up. Energy goes to the wallet that sends the USDT.',
  }
}
