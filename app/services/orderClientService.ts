import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { api, API_BASE_URL } from './api';
import { storage } from './storage';

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number;
  product_name: string;
  variant_label: string;
  unit_price: number;
  quantity: number;
  total_price: number;
  product_image?: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  address_snapshot: any;
  subtotal: number;
  discount_amount: number;
  delivery_fee: number;
  tax_amount: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  status: string;
  courier_name?: string;
  tracking_number?: string;
  invoice_number?: string;
  invoice_url?: string;
  rejection_reason?: string;
  created_at: string;
  items: OrderItem[];
  status_history?: any[];
  scratch_card_claimed?: boolean;
  scratch_card_coins?: number;
  scratch_card_claimed_at?: string | null;
}

export async function fetchUserOrders(page = 1, limit = 50): Promise<{
  orders: Order[];
  total: number;
  totalPages?: number;
  page?: number;
}> {
  try {
    const res = await api.get('/api/v1/orders', { params: { page, limit } });
    if (res.data?.success && res.data?.data) {
      return {
        orders: res.data.data.items || [],
        total: res.data.data.pagination?.total || 0,
        totalPages: res.data.data.pagination?.totalPages || 1,
        page: res.data.data.pagination?.page || 1,
      };
    }
    return { orders: [], total: 0, totalPages: 1, page: 1 };
  } catch (err) {
    console.warn('Error fetching orders:', err);
    return { orders: [], total: 0, totalPages: 1, page: 1 };
  }
}

export async function fetchOrderDetail(id: number): Promise<Order | null> {
  try {
    const res = await api.get(`/api/v1/orders/${id}`);
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
    return null;
  } catch (err) {
    console.warn(`Error fetching order ${id}:`, err);
    return null;
  }
}

export async function cancelUserOrder(orderId: number, reason?: string): Promise<Order> {
  try {
    const res = await api.post(`/api/v1/orders/${orderId}/cancel`, {
      reason: reason?.trim() || 'Cancelled by customer',
    });
    if (res.data?.success && res.data?.data) {
      return res.data.data;
    }
    throw new Error(res.data?.error || res.data?.message || 'Unable to cancel order');
  } catch (err: any) {
    const msg =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err?.message ||
      'Unable to cancel order right now.';
    throw new Error(msg);
  }
}

/**
 * Downloads the GST Tax Invoice PDF from GET /api/v1/orders/:id/invoice
 * and opens the native share sheet on mobile or triggers a browser download on web.
 */
export async function downloadAndShareInvoice(
  orderId: number,
  orderNumber?: string
): Promise<{ success: boolean; filename: string; uri?: string }> {
  const safeOrderLabel = String(orderNumber || orderId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Vardhamrit_GST_Invoice_${safeOrderLabel}.pdf`;
  const resolvedBase =
    API_BASE_URL ||
    (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '');
  const invoiceUrl = `${resolvedBase}/api/v1/orders/${orderId}/invoice`;
  const token = await storage.getAccessToken();

  if (!token) {
    throw new Error('Please sign in to download your GST invoice.');
  }

  if (Platform.OS === 'web') {
    const response = await fetch(invoiceUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      let errMessage = 'Failed to generate GST invoice PDF.';
      try {
        const jsonErr = await response.json();
        errMessage = jsonErr?.error || jsonErr?.message || errMessage;
      } catch {
        // Non-JSON error body
      }
      throw new Error(errMessage);
    }

    const blob = await response.blob();
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
    }
    return { success: true, filename };
  }

  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) {
    throw new Error('Device storage directory is unavailable for saving the invoice.');
  }

  const localUri = `${baseDir}${filename}`;
  const downloadResult = await FileSystem.downloadAsync(invoiceUrl, localUri, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (downloadResult.status !== 200) {
    throw new Error(`Could not download GST invoice (status ${downloadResult.status}).`);
  }

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(downloadResult.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Vardhamrit GST Invoice #${orderNumber || orderId}`,
      UTI: 'com.adobe.pdf',
    });
  }

  return { success: true, filename, uri: downloadResult.uri };
}
