import type { AgentTool } from './index.js';
/** Vercel AI SDK: toAiSdk(tools, { tool, jsonSchema }) with both functions from 'ai'. */
export declare function toAiSdk<Tool>(tools: AgentTool[], { tool, jsonSchema }: {
    tool: (definition: any) => Tool;
    jsonSchema: (schema: any) => unknown;
}): Record<string, Tool>;
/** LangChain.js and LangGraph.js: toLangChain(tools, tool) with tool from '@langchain/core/tools'. */
export declare function toLangChain<Tool>(tools: AgentTool[], tool: (run: any, fields: any) => Tool): Tool[];
/**
 * ElizaOS 2: plugins: [toElizaPlugin(createTronTools())].
 * A tool that can spend is only offered to the OWNER of the agent, not to people who chat with it.
 */
export declare function toElizaPlugin(tools: AgentTool[]): {
    name: string;
    description: string;
    actions: {
        validate: () => Promise<boolean>;
        handler: (_runtime: unknown, _message: unknown, _state?: unknown, options?: any, callback?: any) => Promise<{
            success: boolean;
            text: string;
            data: {
                result: any;
            };
        }>;
        roleGate?: {
            minRole: "OWNER";
        } | undefined;
        name: string;
        description: string;
        similes: string[];
        examples: never[];
        parameters: {
            name: string;
            description: string;
            required: boolean;
            schema: {
                type: "string";
                pattern?: string;
            };
        }[];
    }[];
};
