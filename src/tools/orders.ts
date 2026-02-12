import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { MAX_BATCH_SIZE } from '../utils/validation.js';

// Validation schemas
const orderSchema = z.object({
  id: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  processedAt: z.number().optional(),
  closedAt: z.number().optional(),
  cancelledAt: z.number().optional(),
  currencyCodeIso3Letter: z.string(),
  financialStatus: z.enum(['pending', 'partially_paid', 'paid', 'cancelled']).optional(),
  shipmentStatus: z.string().optional(),
  paymentGatewayName: z.string().optional(),
  paymentMethodName: z.string().optional(),
  orderName: z.string().optional(),
  orderNumber: z.string().optional(),
  tags: z.array(z.string()).optional(),
  lineItems: z.array(z.any()),
  refundedLineItems: z.array(z.any()).optional(),
  shipping: z.any().optional(),
  transactionCosts: z.number().optional(),
  customer: z.any().optional(),
  optionalIdentifiers: z.any().optional(),
});

const validateOrdersSchema = z.object({
  orders: z.array(orderSchema).max(MAX_BATCH_SIZE),
  version: z.enum(['v1', 'v2']).default('v1'),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

const uploadOrdersSchema = z.object({
  orders: z.array(orderSchema).max(MAX_BATCH_SIZE),
  version: z.enum(['v1', 'v2']).default('v1'),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

export function getOrdersTools(): Tool[] {
  return [
    {
      name: 'getklar_orders_status',
      description: 'Get the status of the last order submissions. Returns submission IDs with their processing status and any errors.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
    },
    {
      name: 'getklar_orders_validate',
      description: `Validate orders before uploading (max ${MAX_BATCH_SIZE} per batch). Use this to check for errors before submitting. Supports both v1 (12.2022) and v2 (07.2025) formats. V2 supports bundled products in line items.`,
      inputSchema: {
        type: 'object',
        properties: {
          orders: {
            type: 'array',
            description: `Array of orders to validate (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              description: 'Order object with id, createdAt, updatedAt, currencyCodeIso3Letter, lineItems, etc.',
            },
          },
          version: {
            type: 'string',
            enum: ['v1', 'v2'],
            description: 'API version: v1 (12.2022) or v2 (07.2025) with bundled products support',
            default: 'v1',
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
        required: ['orders'],
      },
    },
    {
      name: 'getklar_orders_upload',
      description: `Upload/upsert orders to GetKlar (max ${MAX_BATCH_SIZE} per batch). Orders with the same ID will be updated (upsert). Supports both v1 (12.2022) and v2 (07.2025) formats.`,
      inputSchema: {
        type: 'object',
        properties: {
          orders: {
            type: 'array',
            description: `Array of orders to upload (max ${MAX_BATCH_SIZE})`,
            items: {
              type: 'object',
              description: 'Order object with id, createdAt, updatedAt, currencyCodeIso3Letter, lineItems, etc.',
            },
          },
          version: {
            type: 'string',
            enum: ['v1', 'v2'],
            description: 'API version: v1 (12.2022) or v2 (07.2025) with bundled products support',
            default: 'v1',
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
        required: ['orders'],
      },
    },
  ];
}

export async function handleOrdersTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_orders_status': {
      return client.getOrdersStatus();
    }

    case 'getklar_orders_validate': {
      const { orders, version, ...options } = validateOrdersSchema.parse(args);
      if (version === 'v2') {
        return client.validateOrdersV2(orders, options);
      }
      return client.validateOrdersV1(orders, options);
    }

    case 'getklar_orders_upload': {
      const { orders, version, ...options } = uploadOrdersSchema.parse(args);
      if (version === 'v2') {
        return client.uploadOrdersV2(orders, options);
      }
      return client.uploadOrdersV1(orders, options);
    }

    default:
      throw new Error(`Unknown orders tool: ${toolName}`);
  }
}
