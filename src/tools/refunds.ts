import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { MAX_BATCH_SIZE } from '../utils/validation.js';

// Validation schemas
const refundedLineItemSchema = z.object({
  id: z.string(),
  lineItemId: z.string(),
  reasonDescriptor: z.string().optional(),
  refundedQuantity: z.number(),
  createdAt: z.number().optional(),
  processedAt: z.number().optional(),
});

const refundSchema = z.object({
  id: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  lineItems: z.array(refundedLineItemSchema),
});

const validateRefundsSchema = z.object({
  refunds: z.array(refundSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

const uploadRefundsSchema = z.object({
  refunds: z.array(refundSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

export function getRefundsTools(): Tool[] {
  return [
    {
      name: 'getklar_refunds_status',
      description: 'Get the status of the last refund submissions. Returns submission IDs with their processing status and any errors.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'getklar_refunds_validate',
      description: `Validate refunds before uploading (max ${MAX_BATCH_SIZE} per batch). Use this to check for errors before submitting.`,
      inputSchema: {
        type: 'object',
        properties: {
          refunds: {
            type: 'array',
            description: `Array of refunds to validate (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Unique refund ID' },
                createdAt: { type: 'number', description: 'Unix timestamp' },
                updatedAt: { type: 'number', description: 'Unix timestamp' },
                lineItems: {
                  type: 'array',
                  description: 'Array of refunded line items (empty array to cancel)',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      lineItemId: { type: 'string' },
                      reasonDescriptor: { type: 'string' },
                      refundedQuantity: { type: 'number' },
                      createdAt: { type: 'number' },
                      processedAt: { type: 'number' },
                    },
                    required: ['id', 'lineItemId', 'refundedQuantity'],
                  },
                },
              },
              required: ['id', 'createdAt', 'updatedAt', 'lineItems'],
            },
          },
          fullErrors: {
            type: 'boolean',
            description: 'Return full error details',
          },
          failedOrderIds: {
            type: 'boolean',
            description: 'Include failed refund IDs in response',
          },
          newErrors: {
            type: 'boolean',
            description: 'Only return new errors',
          },
        },
        required: ['refunds'],
      },
    },
    {
      name: 'getklar_refunds_upload',
      description: `Upload/upsert refunds to GetKlar (max ${MAX_BATCH_SIZE} per batch). Refunds with the same ID will be updated (upsert).`,
      inputSchema: {
        type: 'object',
        properties: {
          refunds: {
            type: 'array',
            description: `Array of refunds to upload (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'Unique refund ID' },
                createdAt: { type: 'number', description: 'Unix timestamp' },
                updatedAt: { type: 'number', description: 'Unix timestamp' },
                lineItems: {
                  type: 'array',
                  description: 'Array of refunded line items (empty array to cancel)',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      lineItemId: { type: 'string' },
                      reasonDescriptor: { type: 'string' },
                      refundedQuantity: { type: 'number' },
                      createdAt: { type: 'number' },
                      processedAt: { type: 'number' },
                    },
                    required: ['id', 'lineItemId', 'refundedQuantity'],
                  },
                },
              },
              required: ['id', 'createdAt', 'updatedAt', 'lineItems'],
            },
          },
          fullErrors: {
            type: 'boolean',
            description: 'Return full error details',
          },
          failedOrderIds: {
            type: 'boolean',
            description: 'Include failed refund IDs in response',
          },
          newErrors: {
            type: 'boolean',
            description: 'Only return new errors',
          },
        },
        required: ['refunds'],
      },
    },
  ];
}

export async function handleRefundsTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_refunds_status': {
      return client.getRefundsStatus();
    }

    case 'getklar_refunds_validate': {
      const { refunds, ...options } = validateRefundsSchema.parse(args);
      return client.validateRefunds(refunds, options);
    }

    case 'getklar_refunds_upload': {
      const { refunds, ...options } = uploadRefundsSchema.parse(args);
      return client.uploadRefunds(refunds, options);
    }

    default:
      throw new Error(`Unknown refunds tool: ${toolName}`);
  }
}
