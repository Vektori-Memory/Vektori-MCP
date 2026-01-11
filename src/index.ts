#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { VektoriAPI } from "./api.js";

// Get API key from environment
const VEKTORI_API_KEY = process.env.VEKTORI_API_KEY;
if (!VEKTORI_API_KEY) {
    console.error("Error: VEKTORI_API_KEY environment variable is required");
    console.error("Get your key from Vektori extension → Settings → MCP Keys");
    process.exit(1);
}

const api = new VektoriAPI(VEKTORI_API_KEY);

// Create MCP server
const server = new Server(
    {
        name: "vektori-cortex",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {},
        },
    }
);

// Define available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "save_decision",
                description:
                    "Save a technical decision or insight to Vektori memory. Use this when the user makes an important architectural choice, picks a technology, or establishes a pattern.",
                inputSchema: {
                    type: "object",
                    properties: {
                        content: {
                            type: "string",
                            description: "The decision in one clear sentence, e.g. 'Use Redis for session caching'",
                        },
                        topic: {
                            type: "string",
                            description: "Single word topic, e.g. 'caching', 'auth', 'database'",
                        },
                        reasoning: {
                            type: "string",
                            description: "Brief explanation of why this decision was made",
                        },
                        type: {
                            type: "string",
                            enum: ["decision", "fact", "insight"],
                            description: "Type of memory: decision (choice made), fact (established truth), insight (learned observation)",
                        },
                        project_id: {
                            type: "string",
                            description: "Optional project identifier to scope this decision",
                        },
                    },
                    required: ["content", "topic", "type"],
                },
            },
            {
                name: "search_memory",
                description:
                    "Search the user's past decisions, facts, and insights from previous sessions. Use this to recall what was decided before or to check for existing patterns.",
                inputSchema: {
                    type: "object",
                    properties: {
                        query: {
                            type: "string",
                            description: "Natural language search query, e.g. 'authentication decisions'",
                        },
                        project_id: {
                            type: "string",
                            description: "Optional project ID to scope search",
                        },
                        types: {
                            type: "array",
                            items: {
                                type: "string",
                                enum: ["decision", "fact", "insight"],
                            },
                            description: "Filter by memory types",
                        },
                        limit: {
                            type: "number",
                            description: "Maximum results to return (default 5)",
                        },
                    },
                    required: ["query"],
                },
            },
            {
                name: "get_context",
                description:
                    "Get recent decisions and active features for a project. Call this at the start of a session to understand what the user has been working on.",
                inputSchema: {
                    type: "object",
                    properties: {
                        project_id: {
                            type: "string",
                            description: "Project identifier to get context for",
                        },
                        limit: {
                            type: "number",
                            description: "Maximum number of recent decisions to return",
                        },
                    },
                    required: [],
                },
            },
        ],
    };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    if (!args) {
        return {
            content: [{ type: "text", text: "Error: No arguments provided" }],
            isError: true,
        };
    }

    try {
        switch (name) {
            case "save_decision": {
                const result = await api.saveDecision({
                    content: args.content as string,
                    topic: args.topic as string,
                    reasoning: args.reasoning as string | undefined,
                    type: args.type as "decision" | "fact" | "insight",
                    project_id: args.project_id as string | undefined,
                });
                return {
                    content: [
                        {
                            type: "text",
                            text: `✓ Saved ${args.type}: "${args.content}" (ID: ${result.id})`,
                        },
                    ],
                };
            }

            case "search_memory": {
                const result = await api.searchMemory({
                    query: args.query as string,
                    project_id: args.project_id as string | undefined,
                    types: args.types as ("decision" | "fact" | "insight")[] | undefined,
                    limit: args.limit as number | undefined,
                });

                if (result.results.length === 0) {
                    return {
                        content: [
                            {
                                type: "text",
                                text: "No matching memories found.",
                            },
                        ],
                    };
                }

                const formatted = result.results
                    .map(
                        (r, i) =>
                            `${i + 1}. [${r.topic}] ${r.content}${r.reasoning ? `\n   Reason: ${r.reasoning}` : ""}`
                    )
                    .join("\n\n");

                return {
                    content: [
                        {
                            type: "text",
                            text: `Found ${result.results.length} memories:\n\n${formatted}`,
                        },
                    ],
                };
            }

            case "get_context": {
                const result = await api.getContext(
                    args.project_id as string | undefined,
                    args.limit as number | undefined
                );

                let text = `Project: ${result.project_id || "default"}\n\n`;

                if (result.warnings.length > 0) {
                    text += `⚠️ Warnings:\n${result.warnings.map((w) => `- ${w}`).join("\n")}\n\n`;
                }

                if (result.active_features.length > 0) {
                    text += `Active Features:\n`;
                    text += result.active_features
                        .map((f) => `- ${f.name} (${f.status})`)
                        .join("\n");
                    text += "\n\n";
                }

                if (result.recent_decisions.length > 0) {
                    text += `Recent Decisions:\n`;
                    text += result.recent_decisions
                        .map((d) => `- [${d.topic}] ${d.decision}`)
                        .join("\n");
                }

                if (
                    result.active_features.length === 0 &&
                    result.recent_decisions.length === 0
                ) {
                    text += "No context available yet for this project.";
                }

                return {
                    content: [
                        {
                            type: "text",
                            text,
                        },
                    ],
                };
            }

            default:
                throw new Error(`Unknown tool: ${name}`);
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
            content: [
                {
                    type: "text",
                    text: `Error: ${message}`,
                },
            ],
            isError: true,
        };
    }
});

// Start server
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("Vektori Cortex MCP server running");
}

main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
});
