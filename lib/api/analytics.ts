import { apiRequest } from './client';

export type AnalyticsEventType =
  | 'page_view'
  | 'click_through'
  | 'product_view'
  | 'product_click'
  | 'search'
  | 'favorite_add'
  | 'favorite_remove'
  | 'review_submit';

export interface AnalyticsEventPayload {
  type: AnalyticsEventType;
  storeId: string;
  productId?: string;
  referrer?: string;
  sessionId?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

export const analyticsApi = {
  recordEvent: (payload: AnalyticsEventPayload) =>
    apiRequest('/collect/events', {
      method: 'POST',
      body: payload,
    }),
};
