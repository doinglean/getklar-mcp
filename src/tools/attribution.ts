import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { GetKlarClient } from '../api/client.js';

// Validation schema
const getAttributionReportSchema = z.object({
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

export function getAttributionTools(): Tool[] {
  return [
    {
      name: 'getklar_attribution_report',
      description: `Get attribution report from GetKlar. 

REQUIRES: GETKLAR_REFRESH_TOKEN environment variable (get from Klar Frontend: Store Settings → Attribution API).

RATE LIMIT: 2 requests per 30 seconds, max 31 days range per request.

ATTRIBUTION MODELS:
- first_touch: First touch gets 100% credit
- last_touch: Last touch gets 100% credit  
- data_driven: Data-driven attribution (machine learning)
- linear: Equal credit to all touches
- any_click: Any click model
- any_click_unique: Unique clicks only
- u_shape: U-shaped attribution (40% first, 40% last, 20% middle)
- time_decay: Time decay (more credit to recent touches)
- marketing_mix: Marketing mix modeling

WINDOWS:
- unlimited: No time window limit
- 1_day: 1 day attribution window
- 7_day: 7 day attribution window
- 28_day: 28 day attribution window`,
      inputSchema: {
        type: 'object',
        properties: {
          startDate: {
            type: 'string',
            description: 'Start date in yyyy-mm-dd format',
            pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          },
          endDate: {
            type: 'string',
            description: 'End date in yyyy-mm-dd format',
            pattern: '^\\d{4}-\\d{2}-\\d{2}$',
          },
          metric: {
            type: 'string',
            enum: ['first_touch', 'last_touch', 'data_driven', 'linear', 'any_click', 'any_click_unique', 'u_shape', 'time_decay', 'marketing_mix'],
            description: 'Attribution model to use',
          },
          window: {
            type: 'string',
            enum: ['unlimited', '1_day', '7_day', '28_day'],
            description: 'Attribution window',
          },
          dateBreakdown: {
            type: 'string',
            enum: ['order', 'touch'],
            description: 'Breakdown by order date or touch date',
            default: 'order',
          },
        },
        required: ['startDate', 'endDate', 'metric', 'window'],
      },
    },
  ];
}

export async function handleAttributionTool(
  client: GetKlarClient,
  toolName: string,
  args: unknown
): Promise<unknown> {
  switch (toolName) {
    case 'getklar_attribution_report': {
      const options = getAttributionReportSchema.parse(args);
      return client.getAttributionReport(options);
    }

    default:
      throw new Error(`Unknown attribution tool: ${toolName}`);
  }
}
