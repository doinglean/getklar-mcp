import { z } from 'zod';

// Maximum batch size for uploads
export const MAX_BATCH_SIZE = 1000;

// Order validation schema
export const orderSchema = z.object({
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

// Refund validation schema
export const refundedLineItemSchema = z.object({
  id: z.string(),
  lineItemId: z.string(),
  reasonDescriptor: z.string().optional(),
  refundedQuantity: z.number(),
  createdAt: z.number().optional(),
  processedAt: z.number().optional(),
});

export const refundSchema = z.object({
  id: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  lineItems: z.array(refundedLineItemSchema),
});

// COGS validation schema
export const cogsSchema = z.object({
  orderId: z.string(),
  productCogs: z.number(),
  lineItemId: z.string().optional(),
  sku: z.string().optional(),
}).refine(data => data.lineItemId || data.sku, {
  message: 'Either lineItemId or sku must be provided',
});

// Logistics costs validation schema
export const logisticsCostsSchema = z.object({
  orderId: z.string(),
  totalLogisticsCosts: z.number(),
});

// Transaction costs validation schema
export const transactionCostsSchema = z.record(z.any()).and(z.object({
  orderId: z.string(),
}));

// List orders schema
export const listOrdersSchema = z.object({
  orders: z.array(orderSchema).max(MAX_BATCH_SIZE),
  version: z.enum(['v1', 'v2']).default('v1'),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Upload orders schema
export const uploadOrdersSchema = z.object({
  orders: z.array(orderSchema).max(MAX_BATCH_SIZE),
  version: z.enum(['v1', 'v2']).default('v1'),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// List refunds schema
export const listRefundsSchema = z.object({
  refunds: z.array(refundSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Upload refunds schema
export const uploadRefundsSchema = z.object({
  refunds: z.array(refundSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// List COGS schema
export const listCogsSchema = z.object({
  cogs: z.array(cogsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Upload COGS schema
export const uploadCogsSchema = z.object({
  cogs: z.array(cogsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// List logistics costs schema
export const listLogisticsCostsSchema = z.object({
  costs: z.array(logisticsCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Upload logistics costs schema
export const uploadLogisticsCostsSchema = z.object({
  costs: z.array(logisticsCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// List transaction costs schema
export const listTransactionCostsSchema = z.object({
  costs: z.array(transactionCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Upload transaction costs schema
export const uploadTransactionCostsSchema = z.object({
  costs: z.array(transactionCostsSchema).max(MAX_BATCH_SIZE),
  fullErrors: z.boolean().optional(),
  failedOrderIds: z.boolean().optional(),
  newErrors: z.boolean().optional(),
});

// Attribution report schema
export const getAttributionReportSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in yyyy-mm-dd format'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in yyyy-mm-dd format'),
  metric: z.enum([
    'first_touch',
    'last_touch',
    'data_driven',
    'linear',
    'any_click',
    'any_click_unique',
    'u_shape',
    'time_decay',
    'marketing_mix',
  ]),
  window: z.enum(['unlimited', '1_day', '7_day', '28_day']),
  dateBreakdown: z.enum(['order', 'touch']).default('order'),
});
