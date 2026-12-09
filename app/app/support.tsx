import React, { useState } from 'react';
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

const SUPPORT_PHONE = '+919876543210';
const SUPPORT_PHONE_DISPLAY = '+91 98765 43210';
const SUPPORT_EMAIL = 'care@vardhamrit.com';

interface BrewProfile {
  id: string;
  categorySlug: string;
  tabLabel: string;
  title: string;
  tagline: string;
  icon: IconName;
  accentColor: string;
  softBg: string;
  leafQty: string;
  liquidRatio: string;
  simmerTime: string;
  tastingNotes: string[];
  sommelierTip: string;
}

const BREW_PROFILES: BrewProfile[] = [
  {
    id: 'normal',
    categorySlug: 'normal',
    tabLabel: 'Normal Chai',
    title: 'Classic Royal Assam CTC',
    tagline: 'Bold Malty Body • Golden Amber Liquor',
    icon: 'coffee',
    accentColor: '#15803D',
    softBg: '#ECFDF5',
    leafQty: '2.5 g (1 tsp)',
    liquidRatio: '50% Water : 50% Milk',
    simmerTime: '3 – 4 mins',
    tastingNotes: ['Brisk Malt', 'Golden Crema', 'Crisp Finish'],
    sommelierTip:
      'Bring water to a gentle boil with Assam granules for 90 seconds before adding whole milk—this unlocks deep amber briskness without bitterness.',
  },
  {
    id: 'masala',
    categorySlug: 'masala',
    tabLabel: 'Masala Chai',
    title: 'Royal 7-Spice Masala Chai',
    tagline: 'Green Elaichi • Ceylon Cinnamon • Ginger',
    icon: 'flame',
    accentColor: '#B45309',
    softBg: '#FFFBEB',
    leafQty: '3.0 g (1.2 tsp)',
    liquidRatio: '40% Water : 60% Milk',
    simmerTime: '4 – 5 mins',
    tastingNotes: ['Warm Cardamom', 'Crushed Clove', 'Velvet Spice'],
    sommelierTip:
      'Simmer tea leaves and whole spices in water first until aromatic steam rises, then pour milk and simmer twice for a creamy kadak finish.',
  },
  {
    id: 'keser',
    categorySlug: 'keser',
    tabLabel: 'Kesar Chai',
    title: 'Kashmiri Mogra Kesar Chai',
    tagline: 'Grade-A Pampore Saffron • Roasted Almond',
    icon: 'crown',
    accentColor: '#9A3412',
    softBg: '#FFF7ED',
    leafQty: '2.5 g (1 tsp)',
    liquidRatio: '35% Water : 65% Milk',
    simmerTime: '3 mins gentle',
    tastingNotes: ['Pure Saffron', 'Toasted Nut', 'Floral Honey'],
    sommelierTip:
      'Use a low flame once milk is added so the delicate Mogra saffron stigmas infuse naturally into golden crema without scorching.',
  },
  {
    id: 'chocolate',
    categorySlug: 'chocolate',
    tabLabel: 'Chocolate Chai',
    title: 'Velvet Dark Cocoa Chai',
    tagline: 'Roasted Dutch Cacao • Assam Estate Malt',
    icon: 'sparkles',
    accentColor: '#78350F',
    softBg: '#FEF3C7',
    leafQty: '3.5 g (1.5 tsp)',
    liquidRatio: '30% Water : 70% Milk',
    simmerTime: '4 mins whisked',
    tastingNotes: ['Dark Cacao', 'Sweet Cinnamon', 'Silky Mocha'],
    sommelierTip:
      'Whisk gently during the final minute and sweeten with organic jaggery or raw cane sugar to elevate the roasted cocoa notes.',
  },
];

const PURITY_PILLARS: Array<{ icon: IconName; title: string; desc: string }> = [
  {
    icon: 'sprout',
    title: 'Single-Origin Estate Plucking',
    desc: 'Direct harvest from Upper Assam & Siliguri gardens with zero middlemen.',
  },
  {
    icon: 'shield-check',
    title: '48-Hr Vacuum Aroma-Lock',
    desc: 'Sealed fresh at origin so essential tea oils and briskness stay intact.',
  },
  {
    icon: 'leaf',
    title: '100% Pure Leaf & Whole Spices',
    desc: 'Zero artificial food colors, synthetic essences, or dust fillers.',
  },
];

const FAQ_ITEMS: Array<{ icon: IconName; q: string; a: string }> = [
  {
    icon: 'x',
    q: 'When can I cancel my order?',
    a: 'You can cancel directly from My Orders or Order Tracking while your order is in Placed or Confirmed status. Prepaid online orders receive an automated refund to your original payment method.',
  },
  {
    icon: 'receipt',
    q: 'How do I download my GST Tax Invoice?',
    a: 'Once your order is confirmed, tap "GST Invoice" on any order card or inside Order Tracking to download or share the PDF invoice with full CGST/SGST breakdown.',
  },
  {
    icon: 'truck',
    q: 'What are delivery timelines and free delivery limits?',
    a: 'Express orders are delivered within 48 hours of harvest dispatch. Orders with item subtotal ₹499 or above enjoy 100% free delivery.',
  },
  {
    icon: 'badge-check',
    q: 'What if a pouch arrives damaged or incorrect?',
    a: 'Share your Order # and a quick photo via WhatsApp Concierge or care@vardhamrit.com within 48 hours of delivery for an immediate replacement or refund.',
  },
];

export default function SupportScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const { orderId, section } = useLocalSearchParams<{ orderId?: string; section?: string }>();

  const [selectedBrewId, setSelectedBrewId] = useState<string>('normal');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(section === 'purity' ? null : 0);

  const selectedBrew = BREW_PROFILES.find((b) => b.id === selectedBrewId) || BREW_PROFILES[0];

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Ignore haptics fallback
      }
    }
  };

  const openWhatsApp = () => {
    triggerHaptic();
    const prefill = orderId
      ? `Namaste Vardhamrit Concierge! I need assistance with Order #${orderId}.`
      : 'Namaste Vardhamrit Concierge! I would like help choosing or brewing a tea blend.';
    const url = `https://wa.me/919876543210?text=${encodeURIComponent(prefill)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('WhatsApp Unavailable', `Message our concierge on WhatsApp at ${SUPPORT_PHONE_DISPLAY}.`);
    });
  };

  const openPhoneCall = () => {
    triggerHaptic();
    Linking.openURL(`tel:${SUPPORT_PHONE}`).catch(() => {
      Alert.alert('Call Support', `Dial our Tea Concierge directly at ${SUPPORT_PHONE_DISPLAY}.`);
    });
  };

  const openEmailSupport = () => {
    triggerHaptic();
    const subject = orderId
      ? `Vardhamrit Support Request - Order #${orderId}`
      : 'Vardhamrit Tea Sommelier & Customer Care';
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Email Support', `Write to our support team at ${SUPPORT_EMAIL}.`);
    });
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.container}>
        {/* Top Bar */}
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
            <Text style={[styles.headerTitle, isTablet && { fontSize: 18 }]}>
              Tea Sommelier & Care
            </Text>
            <Text style={styles.headerSub}>Vardhamrit Estate Concierge</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.push('/(tabs)/orders')}
            style={styles.ordersPillBtn}
          >
            <Icon name="shopping-bag" size={14} color={theme.colors.primary} />
            <Text style={styles.ordersPillText}>Orders</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollBody,
            isTablet && { maxWidth: 860, alignSelf: 'center', width: '100%', paddingHorizontal: 24 },
          ]}
        >
          {/* 1. LUXURY HERO BANNER */}
          <LinearGradient
            colors={theme.colors.primaryGradient as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroOrbTop} />
            <View style={styles.heroOrbBottom} />

            <View style={styles.heroTopRow}>
              <View style={styles.liveStatusBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveStatusText}>SOMMELIERS ONLINE • AVG REPLY &lt; 3 MINS</Text>
              </View>
            </View>

            <View style={styles.heroContentRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, isTablet && { fontSize: 23 }]}>
                  {orderId
                    ? `Priority Care for #${orderId}`
                    : 'Your Personal Chai Sommelier & Support'}
                </Text>
                <Text style={[styles.heroSub, isTablet && { fontSize: 13.5, lineHeight: 20 }]}>
                  {orderId
                    ? 'Our Siliguri dispatch & master blender desk is ready to help with your shipment, invoice, or brewing notes.'
                    : 'From custom blend recommendations to live shipment help, connect directly with our Upper Assam estate team 24/7.'}
                </Text>
              </View>

              <View style={styles.heroCrestCircle}>
                <Icon name="headphones" size={26} color="#FDE68A" />
              </View>
            </View>

            {orderId ? (
              <View style={styles.orderContextBar}>
                <View style={styles.orderContextLeft}>
                  <Icon name="package-check" size={14} color="#FDE68A" />
                  <Text style={styles.orderContextText}>Active Reference: Order #{orderId}</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() =>
                    router.push({
                      pathname: '/order-tracking',
                      params: { orderId },
                    })
                  }
                  style={styles.orderContextLink}
                >
                  <Text style={styles.orderContextLinkText}>Track</Text>
                  <Icon name="arrow-right" size={12} color="#062316" />
                </TouchableOpacity>
              </View>
            ) : null}
          </LinearGradient>

          {/* 2. PRIORITY CONCIERGE CHANNELS */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>DIRECT CONCIERGE CHANNELS</Text>
            <Text style={styles.sectionMeta}>24/7 Estate Desk</Text>
          </View>

          {/* Featured WhatsApp Priority Card */}
          <TouchableOpacity activeOpacity={0.88} onPress={openWhatsApp} style={styles.whatsappFeaturedWrapper}>
            <LinearGradient
              colors={['#1A5D38', '#2D8B55']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.whatsappFeaturedCard}
            >
              <View style={styles.whatsappIconDisc}>
                <Icon name="whatsapp" size={22} color="#15803D" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.whatsappTitleRow}>
                  <Text style={styles.whatsappTitle}>WhatsApp Tea Concierge</Text>
                  <View style={styles.fastestPill}>
                    <Text style={styles.fastestPillText}>FASTEST</Text>
                  </View>
                </View>
                <Text style={styles.whatsappSub}>
                  Instant chat for order help, custom gifting & brewing advice • {SUPPORT_PHONE_DISPLAY}
                </Text>
              </View>
              <View style={styles.whatsappArrowCircle}>
                <Icon name="arrow-right" size={15} color="#FFFFFF" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* 2-Column Call & Email Cards */}
          <View style={styles.quickGridRow}>
            <TouchableOpacity activeOpacity={0.82} onPress={openPhoneCall} style={styles.quickActionCard}>
              <View style={styles.quickCardTop}>
                <View style={[styles.quickIconWrap, { backgroundColor: '#FEF3C7' }]}>
                  <Icon name="phone-call" size={18} color="#B45309" />
                </View>
                <View style={[styles.miniPill, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.miniPillText, { color: '#92400E' }]}>VOICE</Text>
                </View>
              </View>
              <Text style={styles.quickCardTitle}>Call Sommelier</Text>
              <Text style={styles.quickCardSub} numberOfLines={1}>
                {SUPPORT_PHONE_DISPLAY}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.82} onPress={openEmailSupport} style={styles.quickActionCard}>
              <View style={styles.quickCardTop}>
                <View style={[styles.quickIconWrap, { backgroundColor: '#EFF6FF' }]}>
                  <Icon name="mail" size={18} color="#1D4ED8" />
                </View>
                <View style={[styles.miniPill, { backgroundColor: '#EFF6FF' }]}>
                  <Text style={[styles.miniPillText, { color: '#1E40AF' }]}>EMAIL</Text>
                </View>
              </View>
              <Text style={styles.quickCardTitle}>Email Care Desk</Text>
              <Text style={styles.quickCardSub} numberOfLines={1}>
                {SUPPORT_EMAIL}
              </Text>
            </TouchableOpacity>
          </View>

          {/* 3. INTERACTIVE MASTER SOMMELIER BREW LAB */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>MASTER SOMMELIER BREW LAB</Text>
            <Text style={styles.sectionMeta}>Tap a blend</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.brewTabsRow}
          >
            {BREW_PROFILES.map((blend) => {
              const isSelected = blend.id === selectedBrew.id;
              return (
                <TouchableOpacity
                  key={blend.id}
                  activeOpacity={0.8}
                  onPress={() => {
                    triggerHaptic();
                    setSelectedBrewId(blend.id);
                  }}
                  style={[
                    styles.brewTabChip,
                    isSelected && {
                      backgroundColor: '#1A5D38',
                      borderColor: '#2D8B55',
                    },
                  ]}
                >
                  <Icon
                    name={blend.icon}
                    size={13}
                    color={isSelected ? '#FDE68A' : theme.colors.textSecondary}
                  />
                  <Text style={[styles.brewTabText, isSelected && { color: '#FFFFFF' }]}>
                    {blend.tabLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.brewDetailCard}>
            <View style={styles.brewHeader}>
              <View style={[styles.brewIconDisc, { backgroundColor: selectedBrew.softBg }]}>
                <Icon name={selectedBrew.icon} size={20} color={selectedBrew.accentColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brewTitle}>{selectedBrew.title}</Text>
                <Text style={styles.brewTagline}>{selectedBrew.tagline}</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/categories',
                    params: { category: selectedBrew.categorySlug },
                  })
                }
                style={styles.shopBlendBtn}
              >
                <Text style={styles.shopBlendText}>Explore</Text>
                <Icon name="chevron-right" size={12} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>

            {/* 3 Brewing Metric Pills */}
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>LEAF DOSE</Text>
                <Text style={styles.metricValue}>{selectedBrew.leafQty}</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>LIQUID RATIO</Text>
                <Text style={styles.metricValue}>{selectedBrew.liquidRatio}</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>BOIL TIME</Text>
                <Text style={styles.metricValue}>{selectedBrew.simmerTime}</Text>
              </View>
            </View>

            {/* Tasting Notes */}
            <View style={styles.notesRow}>
              {selectedBrew.tastingNotes.map((note) => (
                <View key={note} style={styles.noteChip}>
                  <Icon name="sparkles" size={10} color="#B45309" />
                  <Text style={styles.noteChipText}>{note}</Text>
                </View>
              ))}
            </View>

            {/* Sommelier Secret Note */}
            <View style={styles.sommelierNoteBox}>
              <Text style={styles.sommelierNoteLabel}>SOMMELIER RITUAL</Text>
              <Text style={styles.sommelierNoteText}>{selectedBrew.sommelierTip}</Text>
            </View>
          </View>

          {/* 4. DIRECT ESTATE PURITY SEAL */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>DIRECT ESTATE PURITY GUARANTEE</Text>
            <Text style={styles.sectionMeta}>Verified Origin</Text>
          </View>

          <View style={styles.purityCard}>
            <LinearGradient
              colors={['#FFFBEB', '#FEF3C7']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.purityBanner}
            >
              <View style={styles.puritySealIcon}>
                <Icon name="badge-check" size={20} color="#B45309" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.purityBannerTitle}>100% Pure Garden-Direct Harvest</Text>
                <Text style={styles.purityBannerSub}>
                  Vardhamrit Tea Estates Pvt Ltd • Siliguri & Upper Assam
                </Text>
              </View>
            </LinearGradient>

            <View style={styles.pillarsContainer}>
              {PURITY_PILLARS.map((pillar, index) => (
                <View
                  key={pillar.title}
                  style={[styles.pillarRow, index > 0 && styles.pillarDivider]}
                >
                  <View style={styles.pillarIconWrap}>
                    <Icon name={pillar.icon} size={16} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pillarTitle}>{pillar.title}</Text>
                    <Text style={styles.pillarDesc}>{pillar.desc}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.gstFooterBar}>
              <Icon name="shield-check" size={13} color="#059669" />
              <Text style={styles.gstFooterText}>
                GSTIN: 19AAACV1234F1Z5 • Vacuum Sealed in Siliguri, West Bengal
              </Text>
            </View>
          </View>

          {/* 5. INTERACTIVE FAQs */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>QUICK ANSWERS & HELP</Text>
            <Text style={styles.sectionMeta}>{FAQ_ITEMS.length} Topics</Text>
          </View>

          <View style={styles.faqCardList}>
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = expandedFaq === idx;
              return (
                <TouchableOpacity
                  key={faq.q}
                  activeOpacity={0.82}
                  onPress={() => {
                    triggerHaptic();
                    setExpandedFaq(isOpen ? null : idx);
                  }}
                  style={[styles.faqItem, idx > 0 && styles.faqDivider]}
                >
                  <View style={styles.faqHeader}>
                    <View style={styles.faqIconCircle}>
                      <Icon name={faq.icon} size={13} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.faqQ}>{faq.q}</Text>
                    <Icon
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={isOpen ? theme.colors.primary : '#9CA3AF'}
                    />
                  </View>
                  {isOpen && <Text style={styles.faqA}>{faq.a}</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 6. LEGAL & POLICIES STRIP */}
          <View style={styles.legalStripCard}>
            <Text style={styles.legalStripHeading}>POLICIES & TRANSPARENCY</Text>
            <View style={styles.legalButtonsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/legal', params: { tab: 'privacy' } })}
                style={styles.legalChipBtn}
              >
                <Icon name="lock" size={12} color={theme.colors.primary} />
                <Text style={styles.legalChipText}>Privacy Policy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/legal', params: { tab: 'terms' } })}
                style={styles.legalChipBtn}
              >
                <Icon name="file-text" size={12} color={theme.colors.primary} />
                <Text style={styles.legalChipText}>Terms</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/legal', params: { tab: 'refund' } })}
                style={styles.legalChipBtn}
              >
                <Icon name="refresh" size={12} color={theme.colors.primary} />
                <Text style={styles.legalChipText}>Refunds</Text>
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
  ordersPillBtn: {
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
  ordersPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  scrollBody: {
    padding: 16,
    paddingBottom: 44,
    gap: 12,
  },

  // Hero Card
  heroCard: {
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#062316',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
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
  heroOrbBottom: {
    position: 'absolute',
    bottom: -44,
    left: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
  },
  heroTopRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  liveStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#4ADE80',
  },
  liveStatusText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 0.7,
  },
  heroContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 24,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 17.5,
  },
  heroCrestCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderContextBar: {
    marginTop: 14,
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  orderContextLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  orderContextText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  orderContextLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  orderContextLinkText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#062316',
  },

  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.textSecondary,
    letterSpacing: 0.85,
  },
  sectionMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
  },

  // WhatsApp Featured Card
  whatsappFeaturedWrapper: {
    borderRadius: 18,
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  whatsappFeaturedCard: {
    borderRadius: 18,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  whatsappIconDisc: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsappTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  whatsappTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  fastestPill: {
    backgroundColor: '#FDE68A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  fastestPillText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#062316',
    letterSpacing: 0.5,
  },
  whatsappSub: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 3,
    lineHeight: 16,
  },
  whatsappArrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quick 2-column Grid
  quickGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#0F2E1B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  quickCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  quickIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  miniPillText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quickCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  quickCardSub: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },

  // Interactive Brew Lab
  brewTabsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  brewTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  brewTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  brewDetailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 12,
    shadowColor: '#0F2E1B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  brewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  brewIconDisc: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brewTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  brewTagline: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
    fontWeight: '600',
  },
  shopBlendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  shopBlendText: {
    fontSize: 11,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#F8FAF8',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  metricLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: theme.colors.textHint,
    letterSpacing: 0.6,
  },
  metricValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: theme.colors.textPrimary,
    marginTop: 3,
  },
  notesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  noteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  noteChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#92400E',
  },
  sommelierNoteBox: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  sommelierNoteLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  sommelierNoteText: {
    fontSize: 12,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },

  // Direct Estate Purity Card
  purityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#FDE68A',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  purityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  puritySealIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  purityBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#78350F',
  },
  purityBannerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
    marginTop: 2,
  },
  pillarsContainer: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  pillarRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 11,
  },
  pillarDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  pillarIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  pillarTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.colors.textPrimary,
  },
  pillarDesc: {
    fontSize: 11.5,
    color: '#4B5563',
    marginTop: 2,
    lineHeight: 16.5,
  },
  gstFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAF8',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  gstFooterText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },

  // FAQs
  faqCardList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
  },
  faqItem: {
    paddingVertical: 13,
  },
  faqDivider: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  faqIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqQ: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  faqA: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 8,
    marginLeft: 36,
    lineHeight: 18,
  },

  // Legal Strip
  legalStripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: 10,
    marginTop: 2,
  },
  legalStripHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: theme.colors.textSecondary,
    letterSpacing: 0.7,
  },
  legalButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  legalChipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: theme.colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 9,
    borderRadius: 10,
  },
  legalChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: theme.colors.primary,
  },
});
