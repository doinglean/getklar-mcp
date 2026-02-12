import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { MAX_BATCH_SIZE } from '../utils/validation.js';

// Validation schemas
const transactionCostsSchema = z.record(z.any()).and(z.object({
  orderId: z.string(),
}));

const validateTransactionCostsSchema = z.object({
  costs: z.array(transactionCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

const uploadTransactionCostsSchema = z.object({
  costs: z.array(transactionCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

export function getTransactionCostsTools(): Tool[] {
  return [
    {
      name: 'getklar_transaction_status',
      description: 'Get the status of the last transaction costs submissions. Returns submission IDs with their processing status and any errors.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'getklar_transaction_validate',
      description: `Validate transaction costs data before uploading (max ${MAX_BATCH_SIZE} per batch). Use this to check for errors before submitting.`,
      inputSchema: {
        type: 'object',
        properties: {
          costs: {
            type: 'array',
            description: `Array of transaction cost entries to validate (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              description: 'Transaction costs object with orderId and cost fields. See https://help.getklar.com/en/articles/12943312-transaction-costs for full structure.',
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
      name: 'getklar_transaction_upload',
      description: `Upload/upsert transaction costs data to GetKlar (max ${MAX_BATCH_SIZE} per batch). Entries with the same orderId will be updated (upsert).`,
      inputSchema: {
        type: 'object',
        properties: {
          costs: {
            type: 'array',
            description: `Array of transaction cost entries to upload (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              description: 'Transaction costs object with orderId and cost fields. See https://help.getklar.com/en/articles/12943312-transaction-costs for full structure.',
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

export async function handleTransactionCostsTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_transaction_status': {
      return client.getTransactionCostsStatus();
    }

    case 'getklar_transaction_validate': {
      const { costs, ...options } = validateTransactionCostsSchema.parse(args);
      return client.validateTransactionCosts(costs, options);
    }

    case 'getklar_transaction_upload': {
      const { costs, ...options } = uploadTransactionCostsSchema.parse(args);
      return client.uploadTransactionCosts(costs, options);
    }

    default:
      throw new Error(`Unknown transaction costs tool: ${toolName}`);
  }
}
