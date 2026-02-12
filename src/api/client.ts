// Error classes
export class GetKlarError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public errors?: unknown[]
  ) {
    super(message);
    this.name = 'GetKlarError';
  }
}

export class GetKlarAuthError extends GetKlarError {
  constructor(message: string = 'Authentication failed') {
    super(message, 401);
    this.name = 'GetKlarAuthError';
  }
}

export class GetKlarNotFoundError extends GetKlarError {
  constructor(message: string = 'Resource not found') {
    super(message, 404);
    this.name = 'GetKlarNotFoundError';
  }
}

export class GetKlarRateLimitError extends GetKlarError {
  constructor(
    message: string = 'Rate limit exceeded',
    public retryAfter?: number
  ) {
    super(message, 429);
    this.name = 'GetKlarRateLimitError';
  }
}

export class GetKlarValidationError extends GetKlarError {
  constructor(message: string, errors?: unknown[]) {
    super(message, 400, errors);
    this.name = 'GetKlarValidationError';
  }
}

// Types
export interface Order {
  id: string;
  createdAt: number;
  updatedAt: number;
  processedAt?: number;
  closedAt?: number;
  cancelledAt?: number;
  currencyCodeIso3Letter: string;
  financialStatus?: 'pending' | 'partially_paid' | 'paid' | 'cancelled';
  shipmentStatus?: string;
  paymentGatewayName?: string;
  paymentMethodName?: string;
  orderName?: string;
  orderNumber?: string;
  tags?: string[];
  lineItems: LineItem[];
  refundedLineItems?: RefundedLineItem[];
  shipping?: Shipping;
  transactionCosts?: number;
  customer?: Customer;
  optionalIdentifiers?: OptionalIdentifiers;
}

export interface LineItem {
  id: string;
  productName?: string;
  productId?: string;
  productVariantName?: string;
  productVariantId?: string;
  productBrand?: string;
  productCollection?: string;
  productCogs?: number;
  productGmv?: number;
  productShippingWeightInGrams?: number;
  sku?: string;
  quantity: number;
  productTags?: string[];
  discounts?: Discount[];
  taxes?: Tax[];
  totalAmountBeforeTaxesAndDiscounts?: number;
  totalAmountAfterTaxesAndDiscounts?: number;
  totalLogisticsCosts?: number;
  bundledProducts?: LineItem[];
}

export interface RefundedLineItem {
  id: string;
  lineItemId: string;
  reasonDescriptor?: string;
  refundedQuantity: number;
  createdAt?: number;
  processedAt?: number;
}

export interface Discount {
  title?: string;
  descriptor?: string;
  isVoucher?: boolean;
  voucherCode?: string;
  voucherType?: string;
  discountAmount: number;
}

export interface Tax {
  title?: string;
  descriptor?: string;
  taxRate?: number;
  taxAmount: number;
}

export interface Shipping {
  city?: string;
  provinceOrState?: string;
  countryCodeIso3Letter?: string;
  countryCodeIso2Letter?: string;
  currencyCodeIso3Letter?: string;
  zipOrPostalCode?: string;
  providerDescriptor?: string;
  shippingTotalAmountBeforeTaxAndDiscounts?: number;
  discounts?: Discount[];
  taxes?: Tax[];
  shippingTotalAmountAfterTaxAndDiscounts?: number;
  totalLogisticsCosts?: number;
}

export interface Customer {
  id?: string;
  email?: string;
  emailHash?: string;
  isNewsletterSubscriberAtTimeOfCheckout?: boolean;
  tags?: string[];
}

export interface OptionalIdentifiers {
  googleAnalyticsTransactionId?: string;
  orderSourceName?: string;
  orderChannelName?: string;
  orderPlatformName?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  landingPage?: string;
  isSubscriptionOrder?: boolean;
  isFirstSubscriptionOrder?: boolean;
}

export interface Refund {
  id: string;
  createdAt: number;
  updatedAt: number;
  lineItems: RefundedLineItem[];
}

export interface Cogs {
  orderId: string;
  productCogs: number;
  lineItemId?: string;
  sku?: string;
}

export interface LogisticsCosts {
  orderId: string;
  totalLogisticsCosts: number;
}

export interface TransactionCosts {
  orderId: string;
  // See https://help.getklar.com/en/articles/12943312-transaction-costs for full structure
  [key: string]: unknown;
}

export interface SubmissionStatus {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  errors?: Array<{
    orderId?: string;
    message: string;
    code?: string;
  }>;
}

export interface AttributionReport {
  data: Array<{
    date?: string;
    touchDate?: string;
    orderDate?: string;
    metric: string;
    window: string;
    conversions: number;
    revenue: number;
    [key: string]: unknown;
  }>;
  meta?: {
    startDate: string;
    endDate: string;
    metric: string;
    window: string;
  };
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  useAttributionAuth?: boolean;
}

interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}

export class GetKlarClient {
  private apiToken: string;
  private refreshToken?: string;
  private baseUrl = 'https://open-api.getklar.com';
  private attributionBaseUrl = 'https://api.getklar.com';
  private timeout: number;
  private accessToken?: string;
  private accessTokenExpiry?: number;

  constructor(apiToken: string, options?: { refreshToken?: string; timeout?: number }) {
    if (!apiToken) {
      throw new GetKlarAuthError('API token is required');
    }
    this.apiToken = apiToken;
    this.refreshToken = options?.refreshToken;
    this.timeout = options?.timeout ?? 30000;
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get access token for Attribution API using refresh token
   */
  private async getAttributionAccessToken(): Promise<string> {
    if (!this.refreshToken) {
      throw new GetKlarAuthError('GETKLAR_REFRESH_TOKEN is required for Attribution API');
    }

    // Check if we have a valid cached token
    if (this.accessToken && this.accessTokenExpiry && Date.now() < this.accessTokenExpiry) {
      return this.accessToken;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(`${this.attributionBaseUrl}/public/auth/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'token': this.refreshToken,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const data = await response.json() as TokenResponse;
      this.accessToken = data.accessToken;
      // Set expiry to 30 seconds before actual expiry to be safe
      // expiresIn is in milliseconds (300000 = 5 min), subtract 30s safety margin
      this.accessTokenExpiry = Date.now() + data.expiresIn - 30000;
      return this.accessToken;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof GetKlarError) throw error;
      throw new GetKlarAuthError(`Failed to get access token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, params, useAttributionAuth = false } = options;

    // Build URL with query params - use attribution base URL for attribution endpoints
    const effectiveBaseUrl = useAttributionAuth ? this.attributionBaseUrl : this.baseUrl;
    const url = new URL(`${effectiveBaseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const urlString = url.toString();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    const startTime = Date.now();

    try {
      logger.debug(`${method} ${path}`);

      // Determine auth header
      let authHeader: string;
      if (useAttributionAuth) {
        const accessToken = await this.getAttributionAccessToken();
        authHeader = `Bearer ${accessToken}`;
      } else {
        authHeader = `Bearer ${this.apiToken}`;
      }

      const response = await fetch(urlString, {
        method,
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      logger.debug(`${method} ${path} - ${response.status} (${Date.now() - startTime}ms)`);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      // Handle 204 No Content
      if (response.status === 204) {
        return {} as T;
      }

      return await response.json() as T;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof GetKlarError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new GetKlarError(`Request timeout after ${this.timeout}ms`, 408);
      }
      throw new GetKlarError(`Request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `API error: ${response.status} ${response.statusText}`;
    let errors: unknown[] | undefined;

    try {
      const errorData = await response.json() as { message?: string; errors?: unknown[] };
      if (errorData.message) {
        errorMessage = errorData.message;
      }
      if (errorData.errors) {
        errors = errorData.errors;
        errorMessage += ': ' + JSON.stringify(errorData.errors);
      }
    } catch {
      // Failed to parse error response
    }

    switch (response.status) {
      case 401:
      case 403:
        throw new GetKlarAuthError(errorMessage);
      case 404:
        throw new GetKlarNotFoundError(errorMessage);
      case 429:
        const retryAfter = response.headers.get('Retry-After');
        throw new GetKlarRateLimitError(
          errorMessage,
          retryAfter ? parseInt(retryAfter, 10) : undefined
        );
      case 400:
      case 422:
        throw new GetKlarValidationError(errorMessage, errors);
      default:
        throw new GetKlarError(errorMessage, response.status, errors);
    }
  }

  // ============================================================================
  // ORDERS API
  // ============================================================================

  async getOrdersStatus(): Promise<SubmissionStatus[]> {
    return this.request<SubmissionStatus[]>('/orders/status');
  }

  async validateOrdersV1(orders: Order[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/12.2022/orders/validate', {
      method: 'POST',
      body: orders,
      params,
    });
  }

  async uploadOrdersV1(orders: Order[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/12.2022/orders/json', {
      method: 'POST',
      body: orders,
      params,
    });
  }

  async validateOrdersV2(orders: Order[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/07.2025/orders/validate', {
      method: 'POST',
      body: orders,
      params,
    });
  }

  async uploadOrdersV2(orders: Order[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/07.2025/orders/json', {
      method: 'POST',
      body: orders,
      params,
    });
  }

  // ============================================================================
  // REFUNDS API
  // ============================================================================

  async getRefundsStatus(): Promise<SubmissionStatus[]> {
    return this.request<SubmissionStatus[]>('/refunds/status');
  }

  async validateRefunds(refunds: Refund[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2023/refunds/validate', {
      method: 'POST',
      body: refunds,
      params,
    });
  }

  async uploadRefunds(refunds: Refund[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2023/refunds/json', {
      method: 'POST',
      body: refunds,
      params,
    });
  }

  // ============================================================================
  // COGS API
  // ============================================================================

  async getCogsStatus(): Promise<SubmissionStatus[]> {
    return this.request<SubmissionStatus[]>('/04.2024/cogs/status');
  }

  async validateCogs(cogs: Cogs[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2024/cogs/validate', {
      method: 'POST',
      body: cogs,
      params,
    });
  }

  async uploadCogs(cogs: Cogs[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2024/cogs/json', {
      method: 'POST',
      body: cogs,
      params,
    });
  }

  // ============================================================================
  // LOGISTICS COSTS API
  // ============================================================================

  async getLogisticsCostsStatus(): Promise<SubmissionStatus[]> {
    return this.request<SubmissionStatus[]>('/04.2024/logistics-costs/status');
  }

  async validateLogisticsCosts(costs: LogisticsCosts[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2024/logistics-costs/validate', {
      method: 'POST',
      body: costs,
      params,
    });
  }

  async uploadLogisticsCosts(costs: LogisticsCosts[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/04.2024/logistics-costs/json', {
      method: 'POST',
      body: costs,
      params,
    });
  }

  // ============================================================================
  // TRANSACTION COSTS API
  // ============================================================================

  async getTransactionCostsStatus(): Promise<SubmissionStatus[]> {
    return this.request<SubmissionStatus[]>('/06.2024/transaction-costs/status');
  }

  async validateTransactionCosts(costs: TransactionCosts[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/06.2024/transaction-costs/validate', {
      method: 'POST',
      body: costs,
      params,
    });
  }

  async uploadTransactionCosts(costs: TransactionCosts[], options?: {
    fullErrors?: boolean;
    failedOrderIds?: boolean;
    newErrors?: boolean;
  }): Promise<unknown> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (options?.fullErrors !== undefined) params.fullErrors = options.fullErrors;
    if (options?.failedOrderIds !== undefined) params.failedOrderIds = options.failedOrderIds;
    if (options?.newErrors !== undefined) params.newErrors = options.newErrors;

    return this.request<unknown>('/06.2024/transaction-costs/json', {
      method: 'POST',
      body: costs,
      params,
    });
  }

  // ============================================================================
  // ATTRIBUTION API
  // ============================================================================

  async getAttributionReport(options: {
    startDate: string;
    endDate: string;
    metric: 'first_touch' | 'last_touch' | 'data_driven' | 'linear' | 'any_click' | 'any_click_unique' | 'u_shape' | 'time_decay' | 'marketing_mix';
    window: 'unlimited' | '1_day' | '7_day' | '28_day';
    dateBreakdown: 'order' | 'touch';
  }): Promise<AttributionReport> {
    const params: Record<string, string | number | boolean | undefined> = {
      startDate: options.startDate,
      endDate: options.endDate,
      metric: options.metric,
      window: options.window,
      date_breakdown: options.dateBreakdown,
    };

    return this.request<AttributionReport>('/public/attribution', {
      params,
      useAttributionAuth: true,
    });
  }
}

// Import logger here to avoid circular dependency
import { logger } from '../utils/logger.js';
