'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@/lib/customer/query-shim';
import { useEffect, useRef, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { orderQueryKeys } from '../queries';
import { useCart } from '../cart-provider';
import type { OrderDetailView, OrderLiveEvent, OrderSummaryView, OrderTimelineEntry, ReorderResult } from '../types';

interface OrderListResponse {
  items: OrderSummaryView[];
  nextCursor: string | null;
}

export interface PlaceOrderInput {
  vendorId: string;
  addressId: string;
  items: { serviceItemId: string; qty: number }[];
  pickupSlotStart: string;
  deliverySlotStart: string;
  paymentMethod: 'COD';
  expectedTotal: string;
  customerNote?: string;
}

export function useOrders() {
  return useInfiniteQuery({
    queryKey: orderQueryKeys.list(),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const result = await apiClient.get<OrderSummaryView[]>('/orders', { params: { cursor: pageParam } });
      return { items: result.data, nextCursor: (result.meta?.nextCursor as string | null | undefined) ?? null } satisfies OrderListResponse;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 1000 * 30,
  });
}

export function useOrderDetail(orderId: string | undefined, options?: { enabled?: boolean; refetchInterval?: number }) {
  return useQuery({
    queryKey: orderQueryKeys.detail(orderId ?? ''),
    queryFn: async () => {
      const result = await apiClient.get<OrderDetailView>(`/orders/${orderId}`);
      return result.data;
    },
    enabled: !!orderId && (options?.enabled ?? true),
    staleTime: 1000 * 15,
    refetchInterval: options?.refetchInterval,
  });
}

export function useOrderTimeline(orderId: string | undefined) {
  return useQuery({
    queryKey: [...orderQueryKeys.detail(orderId ?? ''), 'timeline'],
    queryFn: async () => {
      const result = await apiClient.get<OrderTimelineEntry[]>(`/orders/${orderId}/timeline`);
      return result.data ?? [];
    },
    enabled: !!orderId,
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ idempotencyKey, ...input }: PlaceOrderInput & { idempotencyKey: string }) => {
      const result = await apiClient.post<OrderDetailView>('/orders', input, {
        headers: { 'Idempotency-Key': idempotencyKey },
      });
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: string; reason?: string }) => {
      const result = await apiClient.post<OrderDetailView>(`/orders/${orderId}/cancel`, { reason });
      return result.data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: [...orderQueryKeys.detail(variables.orderId), 'timeline'] });
    },
  });
}

export function useReorderOrder() {
  const queryClient = useQueryClient();
  const { clearCart, addItem } = useCart();
  return useMutation({
    mutationFn: async ({ orderId }: { orderId: string }) => {
      const result = await apiClient.post<ReorderResult>(`/orders/${orderId}/reorder`);
      return result.data;
    },
    onSuccess: (result, _variables) => {
      clearCart();
      for (const line of result.cart.items) {
        addItem(result.cart.vendorId, line.itemId, line.quantity);
      }
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.all });
    },
  });
}

export type OrderStreamStatus = 'connecting' | 'live' | 'reconnecting';

export interface UseOrderTrackingResult {
  events: OrderLiveEvent[];
  last: OrderLiveEvent | null;
  status: OrderStreamStatus;
}

const MAX_STREAM_BACKOFF_MS = 30_000;

function streamBackoff(attempt: number): number {
  return Math.min(MAX_STREAM_BACKOFF_MS, 1_000 * 2 ** Math.min(attempt - 1, 5)) + Math.round(Math.random() * 250);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useOrderTracking(orderId: string | undefined, enabled: boolean): UseOrderTrackingResult {
  const [events, setEvents] = useState<OrderLiveEvent[]>([]);
  const [status, setStatus] = useState<OrderStreamStatus>('connecting');
  const lastSeqRef = useRef<number | null>(null);

  useEffect(() => {
    if (!orderId || !enabled) return;

    let stopped = false;
    let attempt = 0;
    let activeController: AbortController | null = null;
    let activeReader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    const connect = async () => {
      while (!stopped) {
        const controller = new AbortController();
        activeController = controller;

        try {
          const response = await fetch(`/api/customer/bff/orders/${orderId}/events`, {
            headers: {
              Accept: 'text/event-stream',
              ...(lastSeqRef.current ? { 'Last-Event-ID': String(lastSeqRef.current) } : {}),
            },
            signal: controller.signal,
            cache: 'no-store',
          });

          if (response.status === 401 || response.status === 403 || response.status === 404) return;
          if (!response.ok || !response.body) throw new Error('Live order updates are unavailable.');

          attempt = 0;
          setStatus('live');

          const reader = response.body.getReader();
          activeReader = reader;
          const decoder = new TextDecoder();
          let buffer = '';

          while (!stopped) {
            const { done, value } = await reader.read();
            if (done) throw new Error('The live stream closed.');

            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split(/\r?\n\r?\n/);
            buffer = blocks.pop() ?? '';

            for (const block of blocks) {
              const dataLines: string[] = [];
              const idLines: string[] = [];
              for (const line of block.split(/\r?\n/)) {
                if (line.startsWith('data:')) dataLines.push(line.slice(5));
                if (line.startsWith('id:')) idLines.push(line.slice(3).trim());
              }
              if (dataLines.length === 0) continue;

              const parsed = JSON.parse(dataLines.join('\n')) as { type?: string; data?: OrderLiveEvent };
              if (parsed?.type !== 'status' || !parsed.data) continue;

              const event = parsed.data;
              const announcedSeq = idLines.map(Number).find((seq) => Number.isFinite(seq));
              const seq = announcedSeq ?? event.seq;
              if (seq <= (lastSeqRef.current ?? 0)) continue;

              lastSeqRef.current = seq;
              setEvents((previous) => [...previous.filter((entry) => entry.seq < seq), event]);
            }
          }
        } catch {
          if (stopped) return;
          attempt += 1;
          setStatus('reconnecting');
          await wait(streamBackoff(attempt));
        } finally {
          activeReader = null;
          activeController = null;
        }
      }
    };

    void connect();

    return () => {
      stopped = true;
      activeController?.abort();
      if (activeReader) void activeReader.cancel().catch(() => undefined);
    };
  }, [orderId, enabled]);

  const last = events.length > 0 ? (events[events.length - 1] ?? null) : null;
  return { events, last, status };
}
