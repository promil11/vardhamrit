import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  Image,
  Linking,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { theme } from '../theme';
import { Icon } from '../components/common/Icon';
import { EmptyState } from '../components/common/EmptyState';
import { OrderTrackingSkeleton } from '../components/common/Skeleton';
import {
  fetchUserOrders,
  cancelUserOrder,
  downloadAndShareInvoice,
} from '../services/orderClientService';
import { socket } from '../services/socketService';
import { useResponsive } from '../utils/responsive';

const ESTATE_DISPATCH_PHONE = '+919876543210';

interface Step {
  id: number;
  title: string;
  subtitle: string;
  time: string;
  completed: boolean;
  current: boolean;
}

interface OrderItemPreview {
  id: number;
  name: string;
  variant: string;
  qty: number;
  price: number;
  imageUrl: string;
}

interface TrackedOrder {
  id: string;
  rawId?: number;
  rawStatus: string;
  orderNumber: string;
  date: string;
  status: string;
  statusLabel: string;
  eta: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  invoiceNumber?: string | null;
  deliveryAddress: string;
  total: number;
  paymentMethod: string;
  paymentStatus?: string;
  items: OrderItemPreview[];
  steps: Step[];
}

export default function OrderTrackingScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const params = useLocalSearchParams<{
    orderId?: string;
    orderIds?: string;
    total?: string;
  }>();

  const [activeFilterTab, setActiveFilterTab] = useState<string>('all');
  const [dynamicOrders, setDynamicOrders] = useState<TrackedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);
  const [cancelModalOrder, setCancelModalOrder] = useState<TrackedOrder | null>(null);
  const [cancelReason, setCancelReason] = useState('Ordered by mistake');
  const [cancelling, setCancelling] = useState(false);
  const [copiedTrackingId, setCopiedTrackingId] = useState<string | null>(null);

  // Parse requested IDs
  const requestedOrderIds = useMemo(() => {
    if (params.orderIds && params.orderIds.trim().length > 0) {
      return params.orderIds.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (params.orderId && params.orderId.trim().length > 0) {
      return [params.orderId.trim()];
    }
    return [];
  }, [params.orderIds, params.orderId]);

  const loadOrdersFromBackend = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchUserOrders(1, 50);
      if (res.orders && res.orders.length > 0) {
        const mapped: TrackedOrder[] = res.orders
          .filter((o: any) => {
            const oId = String(o.order_number || `VRD-${o.id}`);
            const rawStatus = String(o.order_status || o.status || '').toUpperCase();
            return (
              requestedOrderIds.includes(oId) ||
              ['PLACED', 'CONFIRMED', 'APPROVED', 'PACKED', 'DISPATCHED'].includes(rawStatus)
            );
          })
          .map((o: any) => {
            const id = o.order_number || `VRD-${o.id}`;
            const addr = o.address_snapshot;
            const addressStr = addr
              ? `${addr.tag || 'Home'} • ${addr.line1 || addr.addressLine || ''}${addr.city ? `, ${addr.city}` : ''}`
              : 'Delivery address on file';

            const rawStatus = String(o.order_status || o.status || 'PLACED').toUpperCase();
            const courierName = o.courier_name ? String(o.courier_name).trim() : null;
            const trackingNumber = o.tracking_number ? String(o.tracking_number).trim() : null;

            const historyMap = new Map<string, string>();
            if (Array.isArray(o.status_history)) {
              for (const h of o.status_history) {
                const stKey = String(h.status || '').toUpperCase();
                if (stKey && h.created_at) {
                  historyMap.set(
                    stKey,
                    new Date(h.created_at).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  );
                }
              }
            }

            let status = 'PLACED';
            let statusLabel = 'Waiting for Confirmation';
            let eta = 'Verification in progress';
            let steps: Step[] = [];

            if (rawStatus === 'CANCELLED' || rawStatus === 'REJECTED') {
              status = 'CANCELLED';
              statusLabel = 'Order Cancelled';
              eta = o.rejection_reason ? `Reason: ${o.rejection_reason}` : 'Cancelled';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch received',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Cancelled',
                  subtitle: o.rejection_reason || 'Order was cancelled',
                  time: historyMap.get(rawStatus) || 'Cancelled',
                  completed: false,
                  current: true,
                },
                {
                  id: 3,
                  title: 'Out for Delivery',
                  subtitle: 'Shipment halted',
                  time: 'N/A',
                  completed: false,
                  current: false,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Not delivered',
                  time: 'N/A',
                  completed: false,
                  current: false,
                },
              ];
            } else if (rawStatus === 'DELIVERED') {
              status = 'DELIVERED';
              statusLabel = 'Delivered to Doorstep';
              eta = 'Delivered Fresh';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch reserved',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Confirmed & Packed',
                  subtitle: 'Aroma-lock technology sealed',
                  time: historyMap.get('CONFIRMED') || historyMap.get('APPROVED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 3,
                  title: 'Dispatched via Courier',
                  subtitle: courierName
                    ? `Shipped via ${courierName}${trackingNumber ? ` (${trackingNumber})` : ''}`
                    : 'Dispatched from Siliguri Estate',
                  time: historyMap.get('DISPATCHED') || 'Completed',
                  completed: true,
                  current: false,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Brisk mountain tea at your door',
                  time: historyMap.get('DELIVERED') || 'Delivered',
                  completed: true,
                  current: true,
                },
              ];
            } else if (rawStatus === 'DISPATCHED') {
              status = 'DISPATCHED';
              statusLabel = 'Out for Delivery';
              eta = trackingNumber
                ? `AWB: ${trackingNumber}`
                : courierName
                  ? `Via ${courierName}`
                  : 'In transit to you';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch reserved',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Confirmed & Packed',
                  subtitle: 'Aroma-lock technology sealed',
                  time: historyMap.get('CONFIRMED') || historyMap.get('APPROVED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 3,
                  title: 'Dispatched via Courier',
                  subtitle: courierName
                    ? `Shipped with ${courierName}${trackingNumber ? ` • AWB ${trackingNumber}` : ''}`
                    : 'Shipment is on its way from our estate hub',
                  time: historyMap.get('DISPATCHED') || 'In Transit',
                  completed: true,
                  current: true,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Brisk mountain tea at your door',
                  time: 'Upcoming',
                  completed: false,
                  current: false,
                },
              ];
            } else if (rawStatus === 'PACKED' || rawStatus === 'APPROVED') {
              status = 'PACKED';
              statusLabel = 'Packed & Ready for Dispatch';
              eta = 'Ready for Courier Pickup';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch reserved',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Confirmed & Packed',
                  subtitle: 'Aroma-lock technology sealed',
                  time: historyMap.get('APPROVED') || historyMap.get('PACKED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 3,
                  title: 'Out for Delivery',
                  subtitle: 'Preparing for courier handover',
                  time: 'Next',
                  completed: false,
                  current: true,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Brisk mountain tea at your door',
                  time: 'Upcoming',
                  completed: false,
                  current: false,
                },
              ];
            } else if (rawStatus === 'CONFIRMED') {
              status = 'CONFIRMED';
              statusLabel = 'Order Confirmed by Estate';
              eta = 'Preparing for Packaging';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch reserved',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Confirmed & Packed',
                  subtitle: 'Confirmed by estate • Packing in progress',
                  time: historyMap.get('CONFIRMED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 3,
                  title: 'Out for Delivery',
                  subtitle: 'Courier partner will be assigned upon dispatch',
                  time: 'Upcoming',
                  completed: false,
                  current: true,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Brisk mountain tea at your door',
                  time: 'Upcoming',
                  completed: false,
                  current: false,
                },
              ];
            } else {
              status = 'PLACED';
              statusLabel = 'Waiting for Confirmation';
              eta = 'Est. ~48 hrs delivery';
              steps = [
                {
                  id: 1,
                  title: 'Order Placed',
                  subtitle: 'Fresh estate harvest batch reserved',
                  time: historyMap.get('PLACED') || 'Verified',
                  completed: true,
                  current: false,
                },
                {
                  id: 2,
                  title: 'Order Confirmation',
                  subtitle: 'Waiting for tea estate admin to verify & confirm',
                  time: 'In Review',
                  completed: false,
                  current: true,
                },
                {
                  id: 3,
                  title: 'Out for Delivery',
                  subtitle: 'Courier partner will be assigned once confirmed',
                  time: 'Upcoming',
                  completed: false,
                  current: false,
                },
                {
                  id: 4,
                  title: 'Delivered at Doorstep',
                  subtitle: 'Brisk mountain tea at your door',
                  time: 'Upcoming',
                  completed: false,
                  current: false,
                },
              ];
            }

            return {
              id,
              rawId: Number(o.id),
              rawStatus,
              orderNumber: id,
              date: new Date(o.created_at).toLocaleDateString('en-IN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
              status,
              statusLabel,
              eta,
              courierName,
              trackingNumber,
              invoiceNumber: o.invoice_number || null,
              deliveryAddress: addressStr,
              total: Number(o.total_amount || o.total),
              paymentMethod: o.payment_method === 'ONLINE' ? 'UPI • Online' : o.payment_method === 'UPI' ? 'UPI • GoKwik' : 'Cash on Delivery',
              paymentStatus: o.payment_status || (o.payment_method === 'COD' ? 'PENDING' : 'PAID'),
              items: (o.items || []).map((it: any) => ({
                id: it.id,
                name: it.product_name,
                variant: it.variant_label,
                qty: it.quantity,
                price: Number(it.unit_price),
                imageUrl:
                  it.product_image ||
                  'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=300&q=80',
              })),
              steps,
            };
          });

        setDynamicOrders(mapped);
      } else {
        setDynamicOrders([]);
      }
    } catch (e) {
      console.warn('Error loading dynamic tracking orders:', e);
      setDynamicOrders([]);
    } finally {
      setLoading(false);
    }
  }, [requestedOrderIds]);

  useEffect(() => {
    loadOrdersFromBackend();

    const handleStatusUpdated = () => {
      loadOrdersFromBackend();
    };

    socket.on('order.status_updated', handleStatusUpdated);
    socket.on('order.created', handleStatusUpdated);
    return () => {
      socket.off('order.status_updated', handleStatusUpdated);
      socket.off('order.created', handleStatusUpdated);
    };
  }, [loadOrdersFromBackend]);

  const allOnTheWayOrders: TrackedOrder[] = useMemo(() => {
    if (dynamicOrders.length > 0) {
      if (requestedOrderIds.length > 0) {
        const matching = dynamicOrders.filter((o) =>
          requestedOrderIds.includes(o.id)
        );
        if (matching.length > 0) return matching;
      }
      return dynamicOrders.slice(0, 5);
    }
    return [];
  }, [dynamicOrders, requestedOrderIds]);

  const displayedOrders = useMemo(() => {
    if (activeFilterTab === 'all') return allOnTheWayOrders;
    return allOnTheWayOrders.filter((o) => o.id === activeFilterTab);
  }, [allOnTheWayOrders, activeFilterTab]);

  const isMultiple = allOnTheWayOrders.length > 1;

  const handleCallDispatchSupport = () => {
    Linking.openURL(`tel:${ESTATE_DISPATCH_PHONE}`).catch(() => {
      Alert.alert('Dispatch Support', `Please call us at ${ESTATE_DISPATCH_PHONE}`);
    });
  };

  const handleCopyTracking = async (trackingNum: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(trackingNum);
      }
      setCopiedTrackingId(trackingNum);
      setTimeout(() => setCopiedTrackingId(null), 2000);
    } catch {
      Alert.alert('Tracking Number', trackingNum);
    }
  };

  const handleDownloadInvoice = async (order: TrackedOrder) => {
    if (!order.rawId || downloadingInvoiceId) return;
    setDownloadingInvoiceId(order.id);
    try {
      await downloadAndShareInvoice(order.rawId, order.id);
    } catch (err: any) {
      Alert.alert(
        'Invoice Unavailable',
        err?.message || 'Unable to download GST invoice right now.'
      );
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelModalOrder?.rawId || cancelling) return;
    setCancelling(true);
    try {
      await cancelUserOrder(cancelModalOrder.rawId, cancelReason);
      if (Platform.OS !== 'web') {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
      }
      setCancelModalOrder(null);
      await loadOrdersFromBackend();
      Alert.alert('Order Cancelled', 'Your order has been cancelled successfully.');
    } catch (err: any) {
      Alert.alert('Cannot Cancel Order', err?.message || 'Unable to cancel this order.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.container}>
        {/* 1. TOP NAVIGATION NAVBAR */}
        <View style={[styles.topNav, isTablet && { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 16 }]}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.replace('/(tabs)/orders')}
            style={[styles.backButton, isTablet && { paddingVertical: 8, paddingHorizontal: 16 }]}
          >
            <Icon name="arrow-left" size={isTablet ? 18 : 16} color={theme.colors.primary} />
            <Text style={[styles.backText, isTablet && { fontSize: 13.5 }]}>Orders</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, isTablet && { fontSize: 20 }]}>
              {isMultiple
                ? `${allOnTheWayOrders.length} Active Deliveries`
                : allOnTheWayOrders.length > 0
                  ? `Order #${allOnTheWayOrders[0]?.id}`
                  : 'Order Tracking'}
            </Text>
            <View style={styles.headerSubtitleRow}>
              <Icon name="zap" size={isTablet ? 13 : 11} color={theme.colors.accentGoldDark} />
              <Text style={[styles.headerSubtitle, isTablet && { fontSize: 13.5 }]}>Live 48 hrs Express Tracking</Text>
            </View>
          </View>

          <View style={[styles.livePill, isTablet && { paddingHorizontal: 12, paddingVertical: 5 }]}>
            <View style={[styles.liveDot, isTablet && { width: 8, height: 8, borderRadius: 4 }]} />
            <Text style={[styles.liveText, isTablet && { fontSize: 12 }]}>LIVE</Text>
          </View>
        </View>

        {loading && allOnTheWayOrders.length === 0 ? (
          <OrderTrackingSkeleton />
        ) : allOnTheWayOrders.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
            <EmptyState
              iconName="truck"
              title="No Active Shipments"
              subtitle="You don't have any tea deliveries on the way right now."
              buttonLabel="View All Orders"
              onButtonPress={() => router.replace('/(tabs)/orders')}
            />
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.scrollContent, isTablet && { paddingHorizontal: 24, paddingVertical: 18 }]}
          >
            {/* 2. HERO CALLOUT BANNER */}
            {(() => {
              const currentOrder = displayedOrders[0];
              const isOrderPlaced = currentOrder?.status === 'PLACED';
              const isOrderConfirmed = currentOrder?.status === 'CONFIRMED' || currentOrder?.status === 'PACKED';
              const isOrderDispatched = currentOrder?.status === 'DISPATCHED';
              const isOrderDelivered = currentOrder?.status === 'DELIVERED';

              const bannerBadge = isOrderPlaced
                ? 'AWAITING ADMIN CONFIRMATION'
                : isOrderConfirmed
                  ? 'ORDER CONFIRMED & PACKING'
                  : isOrderDispatched
                    ? 'EXPRESS FLEET DISPATCHED'
                    : isOrderDelivered
                      ? 'DELIVERY COMPLETED'
                      : 'ORDER UPDATE';

              const bannerTitle = isOrderPlaced
                ? 'Order Placed — Waiting for Confirmation'
                : isOrderConfirmed
                  ? 'Order Confirmed by Estate!'
                  : isOrderDispatched
                    ? (isMultiple ? `${allOnTheWayOrders.length} Tea Deliveries On The Way!` : '1 Tea Delivery On The Way!')
                    : isOrderDelivered
                      ? 'Delivered to Your Doorstep!'
                      : 'Order Status Update';

              const bannerSub = isOrderPlaced
                ? 'We have received your tea order. Our estate admin will review and confirm it shortly.'
                : isOrderConfirmed
                  ? 'Your order is confirmed and being sealed with aroma-lock technology for dispatch.'
                  : isOrderDispatched
                    ? (isMultiple ? 'All shipments are dispatched with our express tea riders.' : 'Your fresh harvest chai is arriving hot & brisk at your door.')
                    : isOrderDelivered
                      ? 'Your fresh harvest chai was safely delivered. Enjoy your exquisite tea cup!'
                      : 'Status has been updated by the team.';

              const bannerIcon = isOrderPlaced
                ? 'clock'
                : isOrderConfirmed
                  ? 'package'
                  : isOrderDispatched
                    ? 'truck'
                    : isOrderDelivered
                      ? 'badge-check'
                      : 'info';

              return (
                <LinearGradient
                  colors={
                    isOrderPlaced
                      ? ['#644f27ff', '#53410fff']
                      : isOrderConfirmed
                        ? ['#0C2548', '#143C73']
                        : ['#08281B', '#145338']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.heroBanner, isTablet && { padding: 20, borderRadius: 20 }]}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.heroBadgeRow}>
                      <View
                        style={[
                          styles.heroPulseCircle,
                          isOrderPlaced && { backgroundColor: '#F59E0B' },
                          isOrderConfirmed && { backgroundColor: '#38BDF8' },
                          isTablet && { width: 8, height: 8, borderRadius: 4 },
                        ]}
                      />
                      <Text
                        style={[
                          styles.heroBadgeText,
                          isOrderPlaced && { color: '#FDE68A' },
                          isOrderConfirmed && { color: '#BAE6FD' },
                          isTablet && { fontSize: 12 },
                        ]}
                      >
                        {bannerBadge}
                      </Text>
                    </View>
                    <Text style={[styles.heroTitle, isTablet && { fontSize: 20 }]}>{bannerTitle}</Text>
                    <Text style={[styles.heroSub, isTablet && { fontSize: 14, lineHeight: 20 }]}>{bannerSub}</Text>
                  </View>

                  <View style={[styles.heroIconCircle, isTablet && { width: 56, height: 56, borderRadius: 28 }]}>
                    <Icon
                      name={bannerIcon as any}
                      size={isTablet ? 28 : 24}
                      color={isOrderPlaced ? '#FDE68A' : isOrderConfirmed ? '#BAE6FD' : '#FDE68A'}
                    />
                  </View>
                </LinearGradient>
              );
            })()}

            {/* 3. MULTI-ORDER SELECTOR TABS (IF MORE THAN 1 ORDER) */}
            {isMultiple && (
              <View style={[styles.orderSwitcherRow, isTablet && { gap: 12, marginBottom: 16 }]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setActiveFilterTab('all')}
                  style={[
                    styles.switcherTab,
                    isTablet && { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
                    activeFilterTab === 'all' && styles.switcherTabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.switcherTabText,
                      isTablet && { fontSize: 14 },
                      activeFilterTab === 'all' && styles.switcherTabTextActive,
                    ]}
                  >
                    All ({allOnTheWayOrders.length})
                  </Text>
                </TouchableOpacity>

                {allOnTheWayOrders.map((o) => {
                  const isActive = activeFilterTab === o.id;
                  return (
                    <TouchableOpacity
                      key={o.id}
                      activeOpacity={0.8}
                      onPress={() => setActiveFilterTab(o.id)}
                      style={[
                        styles.switcherTab,
                        isTablet && { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
                        isActive && styles.switcherTabActive,
                      ]}
                    >
                      <Icon
                        name="truck"
                        size={isTablet ? 15 : 12}
                        color={isActive ? '#FFFFFF' : '#B45309'}
                      />
                      <Text
                        style={[
                          styles.switcherTabText,
                          isTablet && { fontSize: 14 },
                          isActive && styles.switcherTabTextActive,
                        ]}
                      >
                        #{o.id}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* 4. BRIEF STATUS CARDS FOR THE 2 ON-THE-WAY ORDERS */}
            {displayedOrders.map((order, orderIdx) => {
              return (
                <View key={order.id} style={[styles.briefCard, isTablet && { padding: 18, borderRadius: 18 }]}>
                  {/* Brief Card Header */}
                  <View style={[styles.briefCardHeader, isTablet && { paddingBottom: 14 }]}>
                    <View style={styles.briefHeaderLeftCol}>
                      <View style={styles.briefOrderIdRow}>
                        <Text style={[styles.briefOrderId, isTablet && { fontSize: 17 }]}>#{order.id}</Text>
                      </View>
                      <Text style={[styles.briefOrderDate, isTablet && { fontSize: 13, marginTop: 3 }]}>Placed {order.date}</Text>
                    </View>

                    <View
                      style={[
                        styles.etaBadge,
                        isTablet && { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
                        order.status === 'CONFIRMED' && {
                          backgroundColor: '#EFF6FF',
                          borderColor: '#BFDBFE',
                        },
                        order.status === 'DELIVERED' && {
                          backgroundColor: '#ECFDF5',
                          borderColor: '#A7F3D0',
                        },
                        order.status === 'CANCELLED' && {
                          backgroundColor: '#FEF2F2',
                          borderColor: '#FECACA',
                        },
                      ]}
                    >
                      <Icon
                        name={
                          order.status === 'DELIVERED'
                            ? 'badge-check'
                            : order.status === 'CANCELLED'
                              ? 'x'
                              : 'clock'
                        }
                        size={isTablet ? 14 : 11}
                        color={
                          order.status === 'CONFIRMED'
                            ? '#1D4ED8'
                            : order.status === 'DELIVERED'
                              ? '#065F46'
                              : order.status === 'CANCELLED'
                                ? '#DC2626'
                                : '#92400E'
                        }
                      />
                      <Text
                        style={[
                          styles.etaBadgeText,
                          isTablet && { fontSize: 13 },
                          order.status === 'CONFIRMED' && { color: '#1D4ED8' },
                          order.status === 'DELIVERED' && { color: '#065F46' },
                          order.status === 'CANCELLED' && { color: '#DC2626' },
                        ]}
                        numberOfLines={1}
                      >
                        {order.eta}
                      </Text>
                    </View>
                  </View>

                  {/* Items Brief Preview */}
                  <View style={[styles.itemsBriefContainer, isTablet && { gap: 12 }]}>
                    {order.items.map((item) => (
                      <View key={item.id} style={[styles.itemBriefRow, isTablet && { gap: 12 }]}>
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={[styles.itemBriefThumb, isTablet && { width: 50, height: 50, borderRadius: 10 }]}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemBriefName, isTablet && { fontSize: 15 }]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={[styles.itemBriefVariant, isTablet && { fontSize: 13, marginTop: 2 }]}>
                            {item.variant} • Qty: {item.qty}
                          </Text>
                        </View>
                        <Text style={[styles.itemBriefPrice, isTablet && { fontSize: 15.5 }]}>
                          ₹{item.price * item.qty}
                        </Text>
                      </View>
                    ))}

                    <View style={[styles.orderSummaryRow, isTablet && { paddingTop: 10 }]}>
                      <Text style={[styles.summaryLabel, isTablet && { fontSize: 14 }]}>
                        Total: <Text style={[styles.summaryTotal, isTablet && { fontSize: 16 }]}>₹{order.total}</Text>
                      </Text>
                      <Text style={[styles.summaryMethod, isTablet && { fontSize: 13 }]}>
                        {order.paymentMethod}
                        {order.paymentStatus === 'PAID' ? ' • Paid' : ' • Unpaid (COD)'}
                      </Text>
                    </View>
                  </View>

                  {/* Delivery Address Brief */}
                  <View style={[styles.addressBriefRow, isTablet && { padding: 12, borderRadius: 10 }]}>
                    <Icon name="map-pin" size={isTablet ? 16 : 14} color={theme.colors.primary} />
                    <Text style={[styles.addressBriefText, isTablet && { fontSize: 13.5 }]} numberOfLines={1}>
                      {order.deliveryAddress}
                    </Text>
                  </View>

                  {/* Real Courier / Tracking Card OR Status Notice Card */}
                  {order.status === 'DISPATCHED' ? (
                    <View style={[styles.riderBox, isTablet && { padding: 14, borderRadius: 14 }]}>
                      <View style={[styles.riderAvatar, isTablet && { width: 48, height: 48, borderRadius: 24 }]}>
                        <Icon name="truck" size={isTablet ? 24 : 20} color={theme.colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={styles.riderNameLine}>
                          <Text style={[styles.riderNameText, isTablet && { fontSize: 15.5 }]}>
                            {order.courierName || 'Vardhamrit Express Courier'}
                          </Text>
                        </View>
                        {order.trackingNumber ? (
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => handleCopyTracking(order.trackingNumber!)}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}
                          >
                            <Text style={[styles.riderFleetText, { marginTop: 0, fontWeight: '600', color: theme.colors.primary }, isTablet && { fontSize: 13 }]}>
                              AWB: {order.trackingNumber}
                            </Text>
                            <Icon
                              name={copiedTrackingId === order.trackingNumber ? 'check' : 'copy'}
                              size={12}
                              color={theme.colors.primary}
                            />
                            {copiedTrackingId === order.trackingNumber && (
                              <Text style={{ fontSize: 10, color: '#059669', fontWeight: '700' }}>Copied</Text>
                            )}
                          </TouchableOpacity>
                        ) : (
                          <Text style={[styles.riderFleetText, isTablet && { fontSize: 13, marginTop: 3 }]}>
                            Dispatched from Siliguri Estate Hub
                          </Text>
                        )}
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleCallDispatchSupport}
                        style={[styles.callRiderButton, isTablet && { width: 44, height: 44, borderRadius: 22 }]}
                      >
                        <Icon name="phone" size={isTablet ? 20 : 16} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ) : order.status === 'PLACED' ? (
                    <View style={[styles.statusNoticeBox, isTablet && { padding: 16, borderRadius: 14 }]}>
                      <View style={[styles.statusNoticeIconWrap, { backgroundColor: '#FEF3C7' }, isTablet && { width: 44, height: 44, borderRadius: 22 }]}>
                        <Icon name="clock" size={isTablet ? 22 : 18} color="#D97706" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.statusNoticeTitle, { color: '#92400E' }, isTablet && { fontSize: 15.5 }]}>
                          Waiting for Order Confirmation
                        </Text>
                        <Text style={[styles.statusNoticeSub, isTablet && { fontSize: 13, lineHeight: 18 }]}>
                          Our tea masters will verify your order. Once confirmed, packaging begins and an express delivery partner will be assigned.
                        </Text>
                      </View>
                    </View>
                  ) : order.status === 'CONFIRMED' || order.status === 'PACKED' ? (
                    <View style={[styles.statusNoticeBox, isTablet && { padding: 16, borderRadius: 14 }]}>
                      <View style={[styles.statusNoticeIconWrap, { backgroundColor: '#EFF6FF' }, isTablet && { width: 44, height: 44, borderRadius: 22 }]}>
                        <Icon name="package" size={isTablet ? 22 : 18} color="#2563EB" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.statusNoticeTitle, { color: '#1D4ED8' }, isTablet && { fontSize: 15.5 }]}>
                          Order Confirmed & Preparing
                        </Text>
                        <Text style={[styles.statusNoticeSub, isTablet && { fontSize: 13, lineHeight: 18 }]}>
                          Your tea has been verified by the estate and is being aroma-sealed for dispatch. Express rider will be assigned shortly.
                        </Text>
                      </View>
                    </View>
                  ) : order.status === 'DELIVERED' ? (
                    <View style={[styles.statusNoticeBox, isTablet && { padding: 16, borderRadius: 14 }]}>
                      <View style={[styles.statusNoticeIconWrap, { backgroundColor: '#ECFDF5' }, isTablet && { width: 44, height: 44, borderRadius: 22 }]}>
                        <Icon name="badge-check" size={isTablet ? 22 : 18} color="#059669" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.statusNoticeTitle, { color: '#065F46' }, isTablet && { fontSize: 15.5 }]}>
                          Delivered to Doorstep
                        </Text>
                        <Text style={[styles.statusNoticeSub, isTablet && { fontSize: 13, lineHeight: 18 }]}>
                          Your artisanal tea has been safely delivered. Thank you for drinking Vardhamrit!
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* 4-Step Connected Journey Timeline */}
                  <View style={[styles.journeyTimelineBox, isTablet && { padding: 18, borderRadius: 16 }]}>
                    <Text style={[styles.journeyHeading, isTablet && { fontSize: 13.5, marginBottom: 16 }]}>
                      DELIVERY JOURNEY ({order.steps.filter((s) => s.completed).length}/4 COMPLETE)
                    </Text>

                    <View style={styles.stepsFlow}>
                      {order.steps.map((st, sIdx) => {
                        const isLast = sIdx === order.steps.length - 1;
                        return (
                          <View key={st.id} style={styles.stepFlowRow}>
                            <View style={styles.flowNodeCol}>
                              <View
                                style={[
                                  styles.flowNodeCircle,
                                  isTablet && { width: 26, height: 26, borderRadius: 13 },
                                  st.completed && styles.flowNodeCompleted,
                                  st.current && styles.flowNodeCurrent,
                                ]}
                              >
                                {st.completed ? (
                                  <Icon
                                    name="check"
                                    size={isTablet ? 14 : 11}
                                    color="#FFFFFF"
                                    strokeWidth={3}
                                  />
                                ) : (
                                  <View style={[styles.flowDotInactive, isTablet && { width: 8, height: 8, borderRadius: 4 }]} />
                                )}
                              </View>
                              {!isLast && (
                                <View
                                  style={[
                                    styles.flowConnector,
                                    st.completed && styles.flowConnectorCompleted,
                                  ]}
                                />
                              )}
                            </View>

                            <View style={styles.flowStepContent}>
                              <View style={styles.flowTitleRow}>
                                <Text
                                  style={[
                                    styles.flowStepTitle,
                                    isTablet && { fontSize: 15 },
                                    st.current && styles.flowStepTitleCurrent,
                                  ]}
                                >
                                  {st.title}
                                </Text>
                                <Text style={[styles.flowStepTime, isTablet && { fontSize: 13 }]}>{st.time}</Text>
                              </View>
                              <Text style={[styles.flowStepSub, isTablet && { fontSize: 13, marginTop: 3 }]}>{st.subtitle}</Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Order Actions: GST Invoice & Cancel Order */}
                  {(order.rawId && (['CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED'].includes(order.status) || ['PLACED', 'CONFIRMED', 'APPROVED'].includes(order.rawStatus))) && (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {['CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED'].includes(order.status) && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          disabled={downloadingInvoiceId === order.id}
                          onPress={() => handleDownloadInvoice(order)}
                          style={{
                            flex: 1,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            backgroundColor: '#ECFDF5',
                            borderWidth: 1,
                            borderColor: '#A7F3D0',
                            borderRadius: 12,
                            paddingVertical: 10,
                          }}
                        >
                          {downloadingInvoiceId === order.id ? (
                            <ActivityIndicator size="small" color={theme.colors.primary} />
                          ) : (
                            <>
                              <Icon name="receipt" size={14} color={theme.colors.primary} />
                              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.primary }}>
                                Download GST Invoice
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}

                      {['PLACED', 'CONFIRMED', 'APPROVED'].includes(order.rawStatus) && (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => {
                            setCancelReason('Ordered by mistake');
                            setCancelModalOrder(order);
                          }}
                          style={{
                            flex: 1,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            backgroundColor: '#FEF2F2',
                            borderWidth: 1,
                            borderColor: '#FECACA',
                            borderRadius: 12,
                            paddingVertical: 10,
                          }}
                        >
                          <Icon name="x" size={14} color="#DC2626" />
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#DC2626' }}>
                            Cancel Order
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              );
            })}

            {/* 5. LIVE SOMMELIER / CONCIERGE HELP */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                router.push({
                  pathname: '/support',
                  params: { orderId: displayedOrders[0]?.id },
                })
              }
              style={[styles.helpCard, isTablet && { padding: 18, borderRadius: 16 }]}
            >
              <View style={[styles.helpIconCircle, isTablet && { width: 44, height: 44, borderRadius: 22 }]}>
                <Icon name="message-square" size={isTablet ? 22 : 18} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.helpTitle, isTablet && { fontSize: 15.5 }]}>Need help with these deliveries?</Text>
                <Text style={[styles.helpSub, isTablet && { fontSize: 13 }]}>
                  Connect directly with our 24/7 Tea Concierge team
                </Text>
              </View>
              <Icon name="chevron-right" size={isTablet ? 18 : 16} color="#9CA3AF" />
            </TouchableOpacity>

            {/* 6. BACK TO ALL ORDERS BUTTON */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.replace('/(tabs)/orders')}
              style={[styles.returnOrdersBtn, isTablet && { paddingVertical: 14, borderRadius: 14 }]}
            >
              <Text style={[styles.returnOrdersBtnText, isTablet && { fontSize: 15 }]}>
                View All Orders History
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>

      {/* Cancel Order Confirmation Modal */}
      <Modal
        visible={!!cancelModalOrder}
        transparent
        animationType="fade"
        onRequestClose={() => !cancelling && setCancelModalOrder(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.colors.textPrimary, marginBottom: 6 }}>
              Cancel Order #{cancelModalOrder?.id}
            </Text>
            <Text style={{ fontSize: 12.5, color: theme.colors.textSecondary, marginBottom: 12, lineHeight: 18 }}>
              If you paid online, a refund will be automatically initiated back to your payment source.
            </Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Reason for cancellation"
              placeholderTextColor="#9CA3AF"
              style={{
                borderWidth: 1,
                borderColor: '#E5E7EB',
                borderRadius: 10,
                padding: 10,
                fontSize: 12.5,
                color: theme.colors.textPrimary,
                marginBottom: 14,
              }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                disabled={cancelling}
                onPress={() => setCancelModalOrder(null)}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  borderRadius: 10,
                  backgroundColor: '#F3F4F6',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary }}>Keep Order</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={cancelling}
                onPress={handleConfirmCancelOrder}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  borderRadius: 10,
                  backgroundColor: '#DC2626',
                  alignItems: 'center',
                }}
              >
                {cancelling ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>Confirm Cancel</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  topNav: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.base,
    paddingTop: Platform.OS === 'ios' ? 48 : 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: theme.radius.pill,
    gap: 4,
  },
  backText: {
    fontSize: 12,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.primary,
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: theme.typography.weights.extraBold,
    color: theme.colors.textPrimary,
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  headerSubtitle: {
    fontSize: 10,
    color: theme.colors.accentGoldDark,
    fontWeight: theme.typography.weights.bold,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: theme.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  liveText: {
    fontSize: 10,
    fontWeight: theme.typography.weights.extraBold,
    color: '#15803D',
  },
  scrollContent: {
    padding: theme.spacing.base,
    paddingBottom: 40,
    gap: 14,
  },

  // Hero Callout
  heroBanner: {
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#08281B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  heroPulseCircle: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  heroBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: theme.typography.weights.extraBold,
    color: '#FFFFFF',
    marginTop: 2,
  },
  heroSub: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
    lineHeight: 16,
  },
  heroIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },

  // Switcher Tabs
  orderSwitcherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switcherTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: theme.radius.pill,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  switcherTabActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  switcherTabText: {
    fontSize: 11.5,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textSecondary,
  },
  switcherTabTextActive: {
    color: '#FFFFFF',
  },

  // Brief Order Card
  briefCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.07)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    gap: 14,
  },
  briefCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    gap: 8,
  },
  briefHeaderLeftCol: {
    flex: 1,
    minWidth: 0,
    marginRight: 6,
  },
  briefOrderIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  briefOrderId: {
    fontSize: 14.5,
    fontWeight: theme.typography.weights.extraBold,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: theme.colors.textPrimary,
  },
  dispatchedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: theme.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    gap: 4,
  },
  pulsingDotSmall: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#D97706',
  },
  dispatchedPillText: {
    fontSize: 9.5,
    fontWeight: theme.typography.weights.bold,
    color: '#92400E',
    textTransform: 'uppercase',
  },
  briefOrderDate: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 3,
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: theme.radius.sm,
    gap: 4,
    flexShrink: 0,
    alignSelf: 'flex-start',
  },
  etaBadgeText: {
    fontSize: 11,
    fontWeight: theme.typography.weights.bold,
    color: '#92400E',
  },

  // Items Brief
  itemsBriefContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  itemBriefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemBriefThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
  },
  itemBriefName: {
    fontSize: 12,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  itemBriefVariant: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 1,
  },
  itemBriefPrice: {
    fontSize: 12,
    fontWeight: theme.typography.weights.extraBold,
    color: theme.colors.primary,
  },
  orderSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#4B5563',
  },
  summaryTotal: {
    fontWeight: theme.typography.weights.extraBold,
    color: theme.colors.textPrimary,
  },
  summaryMethod: {
    fontSize: 10.5,
    color: '#6B7280',
    fontWeight: '500',
  },

  // Address
  addressBriefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  addressBriefText: {
    fontSize: 11,
    color: '#4B5563',
    flex: 1,
  },

  // Rider Card
  riderBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 10,
  },
  statusNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 12,
  },
  statusNoticeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusNoticeTitle: {
    fontSize: 12.5,
    fontWeight: theme.typography.weights.bold,
  },
  statusNoticeSub: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 2,
    lineHeight: 14,
  },
  riderAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riderNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  riderNameText: {
    fontSize: 12,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  otpPill: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  otpPillText: {
    fontSize: 9.5,
    fontWeight: theme.typography.weights.extraBold,
    color: '#B45309',
  },
  riderFleetText: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  callRiderButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Journey Timeline Box
  journeyTimelineBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  journeyHeading: {
    fontSize: 10,
    fontWeight: theme.typography.weights.extraBold,
    letterSpacing: 0.8,
    color: '#9CA3AF',
    marginBottom: 10,
  },
  stepsFlow: {
    paddingLeft: 4,
  },
  stepFlowRow: {
    flexDirection: 'row',
  },
  flowNodeCol: {
    alignItems: 'center',
    width: 24,
  },
  flowNodeCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  flowNodeCompleted: {
    backgroundColor: theme.colors.primary,
  },
  flowNodeCurrent: {
    backgroundColor: '#D97706',
    borderWidth: 3,
    borderColor: '#FEF3C7',
  },
  flowDotInactive: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#9CA3AF',
  },
  flowConnector: {
    width: 2,
    height: 38,
    backgroundColor: '#E5E7EB',
    marginVertical: 2,
  },
  flowConnectorCompleted: {
    backgroundColor: theme.colors.primary,
  },
  flowStepContent: {
    flex: 1,
    marginLeft: 10,
    paddingBottom: 16,
  },
  flowTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flowStepTitle: {
    fontSize: 11.5,
    fontWeight: theme.typography.weights.bold,
    color: '#4B5563',
  },
  flowStepTitleCurrent: {
    color: '#B45309',
    fontWeight: theme.typography.weights.extraBold,
  },
  flowStepTime: {
    fontSize: 10,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  flowStepSub: {
    fontSize: 10,
    color: '#6B7280',
    marginTop: 1,
  },

  // Support Card
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  helpIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: {
    fontSize: 12,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
  helpSub: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 1,
  },

  // Return button
  returnOrdersBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnOrdersBtnText: {
    fontSize: 12,
    fontWeight: theme.typography.weights.bold,
    color: theme.colors.textPrimary,
  },
});
