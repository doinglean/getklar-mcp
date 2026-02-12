import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { MAX_BATCH_SIZE } from '../utils/validation.js';

// Validation schemas
const cogsSchema = z.object({
  orderId: z.string(),
  productCogs: z.number(),
  lineItemId: z.string().optional(),
  sku: z.string().optional(),
}).refine(data => data.lineItemId || data.sku, {
  message: 'Either lineItemId or sku must be provided',
});

const validateCogsSchema = z.object({
  cogs: z.array(cogsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

const uploadCogsSchema = z.object({
  cogs: z.array(cogsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

export function getCogsTools(): Tool[] {
  return [
    {
      name: 'getklar_cogs_status',
      description: 'Get the status of the last COGS submissions. Returns submission IDs with their processing status and any errors.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'getklar_cogs_validate',
      description: `Validate COGS (Cost of Goods Sold) data before uploading (max ${MAX_BATCH_SIZE} per batch). Use this to check for errors before submitting.`,
      inputSchema: {
        type: 'object',
        properties: {
          cogs: {
            type: 'array',
            description: `Array of COGS entries to validate (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                orderId: { type: 'string', description: 'Order ID' },
                productCogs: { type: 'number', description: 'Cost of goods sold amount' },
                lineItemId: { type: 'string', description: 'Line item ID (optional if sku provided)' },
                sku: { type: 'string', description: 'Product SKU (optional if lineItemId provided)' },
              },
              required: ['orderId', 'productCogs'],
            },
          },
          fullErrors: {
            type: 'boolean',
            description: 'Return full error details',
          },
          failedOrderIds: {
            type: 'boolean',
            description: 'Include failed order IDs in response',
          },
          newErrors: {
            type: 'boolean',
            description: 'Only return new errors',
          },
        },
        required: ['cogs'],
      },
    },
    {
      name: 'getklar_cogs_upload',
      description: `Upload/upsert COGS (Cost of Goods Sold) data to GetKlar (max ${MAX_BATCH_SIZE} per batch). Entries with the same orderId will be updated (upsert).`,
      inputSchema: {
        type: 'object',
        properties: {
          cogs: {
            type: 'array',
            description: `Array of COGS entries to upload (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                orderId: { type: 'string', description: 'Order ID' },
                productCogs: { type: 'number', description: 'Cost of goods sold amount' },
                lineItemId: { type: 'string', description: 'Line item ID (optional if sku provided)' },
                sku: { type: 'string', description: 'Product SKU (optional if lineItemId provided)' },
              },
              required: ['orderId', 'productCogs'],
            },
          },
          fullErrors: {
            type: 'boolean',
            description: 'Return full error details',
          },
          failedOrderIds: {
            type: 'boolean',
            description: 'Include failed order IDs in response',
          },
          newErrors: {
            type: 'boolean',
            description: 'Only return new errors',
          },
        },
        required: ['cogs'],
      },
    },
  ];
}

export async function handleCogsTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_cogs_status': {
      return client.getCogsStatus();
    }

    case 'getklar_cogs_validate': {
      const { cogs, ...options } = validateCogsSchema.parse(args);
      return client.validateCogs(cogs, options);
    }

    case 'getklar_cogs_upload': {
      const { cogs, ...options } = uploadCogsSchema.parse(args);
      return client.uploadCogs(cogs, options);
    }

    default:
      throw new Error(`Unknown COGS tool: ${toolName}`);
  }
}
