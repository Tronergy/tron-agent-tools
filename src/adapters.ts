import type { AgentTool } from './index.js'

/** Vercel AI SDK: toAiSdk(tools, { tool, jsonSchema }) with both functions from 'ai'. */
export function toAiSdk<Tool>(
  tools: AgentTool[],
  { tool, jsonSchema }: { tool: (definition: any) => Tool; jsonSchema: (schema: any) => unknown },
): Record<string, Tool> {
  return Object.fromEntries(
    tools.map(({ name, description, inputSchema, run }) => [
      name,
      tool({ description, inputSchema: jsonSchema(inputSchema), execute: (input: Record<string, unknown>) => run(input) }),
    ]),
  )
}

/** LangChain.js and LangGraph.js: toLangChain(tools, tool) with tool from '@langchain/core/tools'. */
export function toLangChain<Tool>(tools: AgentTool[], tool: (run: any, fields: any) => Tool): Tool[] {
  return tools.map(({ name, description, inputSchema, run }) =>
    tool(async (input: Record<string, unknown>) => JSON.stringify(await run(input)), { name, description, schema: inputSchema }),
  )
}

/**
 * ElizaOS 2: plugins: [toElizaPlugin(createTronTools())].
 * A tool that can spend is only offered to the OWNER of the agent, not to people who chat with it.
 */
export function toElizaPlugin(tools: AgentTool[]) {
  return {
    name: 'tron-agent-tools',
    description: 'USDT (TRC-20) on TRON: network fee and a check before sending',
    actions: tools.map(({ name, description, inputSchema, readOnly, run }) => ({
      name: name.toUpperCase(),
      description,
      similes: [] as string[],
      examples: [],
      parameters: Object.entries(inputSchema.properties).map(([key, { description, ...schema }]) => ({
        name: key,
        description,
        required: inputSchema.required.includes(key),
        schema,
      })),
      ...(!readOnly && { roleGate: { minRole: 'OWNER' as const } }),
      validate: async () => true,
      handler: async (_runtime: unknown, _message: unknown, _state?: unknown, options?: any, callback?: any) => {
        const result: any = await run(options?.parameters ?? {})
        const text = JSON.stringify(result)
        await callback?.({ text })
        return { success: !result.error, text, data: { result } }
      },
    })),
  }
}
