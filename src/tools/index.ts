import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';
import { getOrdersTools, handleOrdersTool } from './orders.js';
import { getRefundsTools, handleRefundsTool } from './refunds.js';
import { getCogsTools, handleCogsTool } from './cogs.js';
import { getLogisticsCostsTools, handleLogisticsCostsTool } from './logistics-costs.js';
import { getTransactionCostsTools, handleTransactionCostsTool } from './transaction-costs.js';
import { getAttributionTools, handleAttributionTool } from './attribution.js';

export function getAllTools(): Tool[] {
  return [
    ...getOrdersTools(),
    ...getRefundsTools(),
    ...getCogsTools(),
    ...getLogisticsCostsTools(),
    ...getTransactionCostsTools(),
    ...getAttributionTools(),
  ];
}

export async function handleToolCall(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  // Orders tools
  if (toolName.startsWith('getklar_orders_')) {
    return handleOrdersTool(client, toolName, args);
  }

  // Refunds tools
  if (toolName.startsWith('getklar_refunds_')) {
    return handleRefundsTool(client, toolName, args);
  }

  // COGS tools
  if (toolName.startsWith('getklar_cogs_')) {
    return handleCogsTool(client, toolName, args);
  }

  // Logistics Costs tools
  if (toolName.startsWith('getklar_logistics_')) {
    return handleLogisticsCostsTool(client, toolName, args);
  }

  // Transaction Costs tools
  if (toolName.startsWith('getklar_transaction_')) {
    return handleTransactionCostsTool(client, toolName, args);
  }

  // Attribution tools
  if (toolName.startsWith('getklar_attribution_')) {
    return handleAttributionTool(client, toolName, args);
  }

  throw new Error(`Unknown tool: ${toolName}`);
}
