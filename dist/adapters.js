/** Vercel AI SDK: toAiSdk(tools, { tool, jsonSchema }) with both functions from 'ai'. */
export function toAiSdk(tools, { tool, jsonSchema }) {
    return Object.fromEntries(tools.map(({ name, description, inputSchema, run }) => [
        name,
        tool({ description, inputSchema: jsonSchema(inputSchema), execute: (input) => run(input) }),
    ]));
}
/** LangChain.js and LangGraph.js: toLangChain(tools, tool) with tool from '@langchain/core/tools'. */
export function toLangChain(tools, tool) {
    return tools.map(({ name, description, inputSchema, run }) => tool(async (input) => JSON.stringify(await run(input)), { name, description, schema: inputSchema }));
}
/**
 * ElizaOS 2: plugins: [toElizaPlugin(createTronTools())].
 * A tool that can spend is only offered to the OWNER of the agent, not to people who chat with it.
 */
export function toElizaPlugin(tools) {
    return {
        name: 'tron-agent-tools',
        description: 'USDT (TRC-20) on TRON: network fee and a check before sending',
        actions: tools.map(({ name, description, inputSchema, readOnly, run }) => ({
            name: name.toUpperCase(),
            description,
            similes: [],
            examples: [],
            parameters: Object.entries(inputSchema.properties).map(([key, { description, ...schema }]) => ({
                name: key,
                description,
                required: inputSchema.required.includes(key),
                schema,
            })),
            ...(!readOnly && { roleGate: { minRole: 'OWNER' } }),
            validate: async () => true,
            handler: async (_runtime, _message, _state, options, callback) => {
                const result = await run(options?.parameters ?? {});
                const text = JSON.stringify(result);
                await callback?.({ text });
                return { success: !result.error, text, data: { result } };
            },
        })),
    };
}
