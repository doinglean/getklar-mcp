import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { MAX_BATCH_SIZE } from '../utils/validation.js';

// Validation schemas
const logisticsCostsSchema = z.object({
  orderId: z.string(),
  totalLogisticsCosts: z.number(),
});

const validateLogisticsCostsSchema = z.object({
  costs: z.array(logisticsCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

const uploadLogisticsCostsSchema = z.object({
  costs: z.array(logisticsCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

export function getLogisticsCostsTools(): Tool[] {
  return [
    {
      name: 'getklar_logistics_status',
      description: 'Get the status of the last logistics costs submissions. Returns submission IDs with their processing status and any errors.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'getklar_logistics_validate',
      description: `Validate logistics costs data before uploading (max ${MAX_BATCH_SIZE} per batch). Use this to check for errors before submitting.`,
      inputSchema: {
        type: 'object',
        properties: {
          costs: {
            type: 'array',
            description: `Array of logistics cost entries to validate (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                orderId: { type: 'string', description: 'Order ID' },
                totalLogisticsCosts: { type: 'number', description: 'Total logistics/shipping costs' },
              },
              required: ['orderId', 'totalLogisticsCosts'],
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
        required: ['costs'],
      },
    },
    {
      name: 'getklar_logistics_upload',
      description: `Upload/upsert logistics costs data to GetKlar (max ${MAX_BATCH_SIZE} per batch). Entries with the same orderId will be updated (upsert).`,
      inputSchema: {
        type: 'object',
        properties: {
          costs: {
            type: 'array',
            description: `Array of logistics cost entries to upload (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                orderId: { type: 'string', description: 'Order ID' },
                totalLogisticsCosts: { type: 'number', description: 'Total logistics/shipping costs' },
              },
              required: ['orderId', 'totalLogisticsCosts'],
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
        required: ['costs'],
      },
    },
  ];
}

export async function handleLogisticsCostsTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_logistics_status': {
      return client.getLogisticsCostsStatus();
    }

    case 'getklar_logistics_validate': {
      const { costs, ...options } = validateLogisticsCostsSchema.parse(args);
      return client.validateLogisticsCosts(costs, options);
    }

    case 'getklar_logistics_upload': {
      const { costs, ...options } = uploadLogisticsCostsSchema.parse(args);
      return client.uploadLogisticsCosts(costs, options);
    }

    default:
      throw new Error(`Unknown logistics costs tool: ${toolName}`);
  }
}
