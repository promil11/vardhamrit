import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
  Alert,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { theme } from '../theme';
import { Icon, IconName } from '../components/common/Icon';
import { useResponsive } from '../utils/responsive';

type LegalTab = 'privacy' | 'terms' | 'refund';

interface PolicyHighlight {
  icon: IconName;
  label: string;
}

interface PolicyDoc {
  id: LegalTab;
  tabLabel: string;
  tabIcon: IconName;
  badgeText: string;
  title: string;
  subtitle: string;
  updatedAt: string;
  highlights: PolicyHighlight[];
  sections: Array<{ heading: string; body: string }>;
}

const LEGAL_CONTENT: Record<LegalTab, PolicyDoc> = {
  privacy: {
    id: 'privacy',
    tabLabel: 'Privacy Policy',
    tabIcon: 'lock',
    badgeText: 'DATA PROTECTION & PRIVACY',
    title: 'Privacy Policy',
    subtitle: 'How Vardhamrit protects your personal details, addresses, and OTP sessions.',
    updatedAt: 'Effective December 2026',
    highlights: [
      { icon: 'shield-check', label: 'OTP-Verified Auth' },
      { icon: 'lock', label: 'Encrypted Sessions' },
      { icon: 'trash-2', label: 'Self-Serve Deletion' },
    ],
    sections: [
      {
        heading: 'Information We Collect',
        body: 'Vardhamrit Tea Estates Pvt Ltd collects your name, mobile number, email address, saved delivery addresses, location coordinates (only when you grant GPS permission), and order history solely to fulfill tea deliveries, dispatch order updates, and issue GST tax invoices.',
      },
      {
        heading: 'Authentication & Payment Security',
        body: 'We use passwordless OTP verification (via Email, WhatsApp, or Firebase Phone Auth) and encrypted JWT sessions. UPI and online payment details are processed securely through authorized payment gateways and are never stored in plain text on our servers.',
      },
      {
        heading: 'Notifications & Preferences',
        body: 'With your permission, we store your Expo push notification token and preferred contact channel to deliver live shipment status updates and requested back-in-stock alerts.',
      },
      {
        heading: 'Account Deletion & Data Rights',
        body: 'You may permanently delete your account anytime from Profile -> Delete Account. Account deletion immediately removes your personal profile, saved addresses, wishlist, and notification tokens while retaining statutory GST invoices as required by Indian tax law. Contact care@vardhamrit.com for data requests.',
      },
    ],
  },
  terms: {
    id: 'terms',
    tabLabel: 'Terms',
    tabIcon: 'file-text',
    badgeText: 'TERMS OF SERVICE',
    title: 'Terms & Conditions',
    subtitle: 'Service terms governing orders, pricing, Tea Coins, and GST-compliant fulfillment.',
    updatedAt: 'Effective December 2026',
    highlights: [
      { icon: 'receipt', label: '5% GST Breakdown' },
      { icon: 'coins', label: 'Server-Verified Coins' },
      { icon: 'landmark', label: 'Indian Jurisdiction' },
    ],
    sections: [
      {
        heading: 'Service Area & Pricing',
        body: 'Orders are fulfilled within serviceable delivery zones verified at checkout. All product prices are listed in Indian Rupees (INR) with applicable 5% GST (2.5% CGST + 2.5% SGST) itemized clearly on your tax invoice.',
      },
      {
        heading: 'Coupons, Flash Deals & Tea Coins',
        body: 'Promotional flash deals, coupon codes, and Vardhamrit Tea Coins are validated server-side at checkout. Tea Coins carry no cash value outside Vardhamrit and are redeemed strictly under active offer eligibility.',
      },
      {
        heading: 'Order Acceptance & Availability',
        body: 'An order is confirmed upon estate verification or verified online UPI payment capture. In rare cases of sudden harvest inventory shortage, Vardhamrit may cancel the order and trigger an immediate full refund for prepaid orders.',
      },
      {
        heading: 'Governing Law & Seller Details',
        body: 'These terms are governed by the laws of India. Registered Seller: Vardhamrit Tea Estates Pvt Ltd, 12, Tea Garden Road, Siliguri, West Bengal - 734001 (GSTIN: 19AAACV1234F1Z5).',
      },
    ],
  },
  refund: {
    id: 'refund',
    tabLabel: 'Refund & Shipping',
    tabIcon: 'refresh',
    badgeText: 'CANCELLATIONS, REFUNDS & SLA',
    title: 'Refund & Shipping Policy',
    subtitle: 'Transparent rules for instant cancellations, automated refunds, and express delivery.',
    updatedAt: 'Effective December 2026',
    highlights: [
      { icon: 'x', label: 'Pre-Dispatch Cancel' },
      { icon: 'zap', label: 'Automated Refunds' },
      { icon: 'truck', label: '48-Hr Express SLA' },
    ],
    sections: [
      {
        heading: 'Customer Order Cancellations',
        body: 'You can cancel an order directly from My Orders or Order Tracking while it remains in Placed or Confirmed status (prior to dispatch). Once dispatched with our courier partner, in-app cancellation is locked.',
      },
      {
        heading: 'Automated Online Refunds',
        body: 'When an eligible prepaid online or UPI order is cancelled by you or rejected by our estate team, a full refund is automatically initiated to your original payment source and typically settles within 5-7 business days depending on your bank.',
      },
      {
        heading: 'Damaged, Leaking, or Incorrect Pouches',
        body: 'Because tea leaves are a perishable agricultural product, opened pouches are not eligible for general return. However, if a parcel arrives damaged, unsealed, or incorrect, contact care@vardhamrit.com or +91 98765 43210 within 48 hours of delivery with your Order # and photo for an immediate replacement or refund.',
      },
      {
        heading: 'Shipping & Free Delivery Threshold',
        body: 'Orders within our express service radius are packed in vacuum aroma-lock pouches and delivered within 48 hours. Orders with an item subtotal of ₹499 or above qualify for 100% free delivery.',
      },
    ],
  },
};

export default function LegalScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<LegalTab>(
    tab === 'terms' || tab === 'refund' ? tab : 'privacy'
  );

  useEffect(() => {
    if (tab === 'privacy' || tab === 'terms' || tab === 'refund') {
      setActiveTab(tab);
    }
  }, [tab]);

  const activeDoc = LEGAL_CONTENT[activeTab];

  const handleSelectTab = (nextTab: LegalTab) => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Ignore haptics fallback
      }
    }
    setActiveTab(nextTab);
  };

  const handleEmailLegal = () => {
    Linking.openURL('mailto:care@vardhamrit.com?subject=Vardhamrit%20Legal%20%26%20Policy%20Inquiry').catch(() => {
      Alert.alert('Email Legal & Care', 'Please email care@vardhamrit.com for legal or privacy inquiries.');
    });
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        {/* Top Navbar */}
        <View style={[styles.topNav, isTablet && { paddingHorizontal: 28, paddingTop: 20, paddingBottom: 16 }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'))}
            style={styles.backBtn}
          >
            <Icon name="arrow-left" size={16} color={theme.colors.primary} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.navCenter}>
            <Text style={[styles.headerTitle, isTablet && { fontSize: 18 }]}>Legal & Policies</Text>
            <Text style={styles.headerSub}>Vardhamrit Tea Estates Pvt Ltd</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/support')}
            style={styles.supportPillBtn}
          >
            <Icon name="headphones" size={13} color={theme.colors.primary} />
            <Text style={styles.supportPillText}>Help</Text>
          </TouchableOpacity>
        </View>

        {/* Segmented Policy Switcher */}
        <View style={styles.tabsWrapper}>
          <View style={[styles.tabsBar, isTablet && { maxWidth: 860, alignSelf: 'center', width: '100%' }]}>
            {(['privacy', 'terms', 'refund'] as LegalTab[]).map((tabId) => {
              const doc = LEGAL_CONTENT[tabId];
              const active = activeTab === tabId;
              return (
                <TouchableOpacity
                  key={tabId}
                  activeOpacity={0.85}
                  onPress={() => handleSelectTab(tabId)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                >
                  <Icon
                    name={doc.tabIcon}
                    size={13}
                    color={active ? '#FDE68A' : theme.colors.textSecondary}
                  />
                  <Text
                    style={[styles.tabPillText, active && styles.tabPillTextActive]}
                    numberOfLines={1}
                  >
                    {doc.tabLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollBody,
            isTablet && { maxWidth: 860, alignSelf: 'center', width: '100%', paddingHorizontal: 24 },
          ]}
        >
          {/* Luxury Policy Hero Card */}
          <LinearGradient
            colors={theme.colors.primaryGradient as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroOrbTop} />
            <View style={styles.heroBadge}>
              <Icon name={activeDoc.tabIcon} size={11} color="#FDE68A" />
              <Text style={styles.heroBadgeText}>{activeDoc.badgeText}</Text>
            </View>

            <Text style={[styles.docTitle, isTablet && { fontSize: 24 }]}>{activeDoc.title}</Text>
            <Text style={[styles.docSubtitle, isTablet && { fontSize: 13.5, lineHeight: 20 }]}>
              {activeDoc.subtitle}
            </Text>

            <View style={styles.heroFooterRow}>
              <View style={styles.metaChip}>
                <Icon name="clock" size={11} color="#A7F3D0" />
                <Text style={styles.metaChipText}>{activeDoc.updatedAt}</Text>
              </View>
              <View style={styles.metaChip}>
                <Icon name="shield-check" size={11} color="#FDE68A" />
                <Text style={styles.metaChipText}>GSTIN 19AAACV1234F1Z5</Text>
              </View>
            </View>
          </LinearGradient>

          {/* At-a-Glance Highlights */}
          <View style={styles.highlightsRow}>
            {activeDoc.highlights.map((item) => (
              <View key={item.label} style={styles.highlightCard}>
                <View style={styles.highlightIconCircle}>
                  <Icon name={item.icon} size={14} color={theme.colors.primary} />
                </View>
                <Text style={styles.highlightText} numberOfLines={2}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Numbered Policy Sections */}
          <View style={styles.sectionsList}>
            {activeDoc.sections.map((sec, idx) => (
              <View key={sec.heading} style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionNumberBadge}>
                    <Text style={styles.sectionNumberText}>
                      {String(idx + 1).padStart(2, '0')}
                    </Text>
                  </View>
                  <Text style={styles.sectionHeading}>{sec.heading}</Text>
                </View>
                <Text style={styles.sectionBody}>{sec.body}</Text>
              </View>
            ))}
          </View>

          {/* Compliance & Inquiries Footer Card */}
          <View style={styles.contactFooterCard}>
            <View style={styles.contactLeft}>
              <View style={styles.contactIconWrap}>
                <Icon name="mail" size={18} color={theme.colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactTitle}>Questions about this policy?</Text>
                <Text style={styles.contactSub}>
                  Write to care@vardhamrit.com or speak with our 24/7 Estate Concierge.
                </Text>
              </View>
            </View>

            <View style={styles.contactActionsRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={handleEmailLegal}
                style={styles.contactSecondaryBtn}
              >
                <Icon name="mail" size={13} color={theme.colors.primary} />
                <Text style={styles.contactSecondaryText}>Email Care</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/support')}
                style={styles.contactPrimaryBtn}
              >
                <Icon name="headphones" size={13} color="#FFFFFF" />
                <Text style={styles.contactPrimaryText}>Open Concierge</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
  },
  backText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  navCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  headerSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  supportPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
  },
  supportPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },

  // Segmented Tabs
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceSecondary,
    padding: 4,
    borderRadius: 14,
    gap: 5,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  tabPillActive: {
    backgroundColor: '#1E6B42',
    shadowColor: '#062316',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 2,
  },
  tabPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  tabPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  scrollBody: {
    padding: 16,
    paddingBottom: 44,
    gap: 14,
  },

  // Hero Card
  heroCard: {
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#062316',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 5,
  },
  heroOrbTop: {
    position: 'absolute',
    top: -36,
    right: -28,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(253, 230, 138, 0.12)',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    marginBottom: 10,
  },
  heroBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  docTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 5,
  },
  docSubtitle: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 18,
    marginBottom: 14,
  },
  heroFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  metaChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Highlights Row
  highlightsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  highlightCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#0F2E1B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  highlightIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
    lineHeight: 14,
  },

  // Numbered Sections
  sectionsList: {
    gap: 10,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#0F2E1B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  sectionNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: theme.colors.primaryMuted,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionNumberText: {
    fontSize: 11,
    fontWeight: '900',
    color: theme.colors.primary,
  },
  sectionHeading: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  sectionBody: {
    fontSize: 12.5,
    color: '#4B5563',
    lineHeight: 19.5,
  },

  // Contact Footer Card
  contactFooterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    gap: 14,
    marginTop: 2,
  },
  contactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  contactIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  contactSub: {
    fontSize: 11.5,
    color: theme.colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  contactActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  contactSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  contactSecondaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  contactPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1E6B42',
  },
  contactPrimaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
