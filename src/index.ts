import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { GetKlarClient, GetKlarError, GetKlarRateLimitError } from './api/client.js';
import { getAllTools, handleToolCall } from './tools/index.js';
import { logger } from './utils/logger.js';

// Get configuration from environment
const apiToken = process.env.GETKLAR_API_TOKEN;
const refreshToken = process.env.GETKLAR_REFRESH_TOKEN;
const timeout = process.env.GETKLAR_TIMEOUT_MS
  ? parseInt(process.env.GETKLAR_TIMEOUT_MS, 10)
  : undefined;

if (!apiToken) {
  console.error('Error: GETKLAR_API_TOKEN environment variable is required');
  console.error('Set it to your GetKlar API token from Settings → Store Configurator → Data Sources → Klar Api');
  process.exit(1);
}

// Initialize GetKlar client
const client = new GetKlarClient(apiToken, { refreshToken, timeout });

// Initialize MCP server
const server = new Server(
  {
    name: 'getklar-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

logger.info('GetKlar MCP server initializing');

// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: getAllTools(),
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    const result = await handleToolCall(client, name, args ?? {});

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
      const issues = error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
      return {
        content: [
          {
            type: 'text',
            text: `Validation error: ${issues}`,
          },
        ],
        isError: true,
      };
    }

    // Handle GetKlar rate limit errors
    if (error instanceof GetKlarRateLimitError) {
      const retryMsg = error.retryAfter
        ? ` Retry after ${error.retryAfter} seconds.`
        : '';
      return {
        content: [
          {
            type: 'text',
            text: `Rate limit exceeded.${retryMsg}`,
          },
        ],
        isError: true,
      };
    }

    // Handle other GetKlar errors
    if (error instanceof GetKlarError) {
      return {
        content: [
          {
            type: 'text',
            text: `GetKlar API error (${error.statusCode ?? 'unknown'}): ${error.message}`,
          },
        ],
        isError: true,
      };
    }

    // Handle unknown errors
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('GetKlar MCP server running on stdio');
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Shutting down...');
  process.exit(0);
});

main().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});

// Export for direct usage
export { GetKlarClient, GetKlarError, GetKlarRateLimitError } from './api/client.js';
export { getAllTools, handleToolCall } from './tools/index.js';
