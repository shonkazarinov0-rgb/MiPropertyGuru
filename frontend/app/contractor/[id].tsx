import PortfolioProjects from '../../src/components/PortfolioProjects';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator, Linking, Alert, Image, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth-context';
import { colors, spacing, radius } from '../../src/theme';

export default function ContractorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [contractor, setContractor] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [messaging, setMessaging] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [contactPrompt,setContactPrompt] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setContractor(null);
    setReviews([]);
    setPortfolio([]);
    const load = async () => {
      try {
        const res = await api.get(`/contractors/${id}`);
        if (!active) return;
        setContractor(res.contractor);
        setReviews(res.reviews || []);
        setPortfolio(res.portfolio || []);
      } catch (e: any) {
        if (active) Alert.alert('Error', e.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [id]);

  const handleMessage = async () => {
    // Check if user is logged in - redirect to registration if not
    if (!user) { setContactPrompt(true); return; }
    
    if (!contractor) return;
    setMessaging(true);
    try {
      const conv = await api.post('/conversations', { participant_id: contractor.id });
      router.push(`/chat/${conv.id}`);
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setMessaging(false); }
  };

  const handleCall = () => {
    // Check if user is logged in
    if (!user) { setContactPrompt(true); return; }
    if (contractor?.phone) Linking.openURL(`tel:${contractor.phone}`);
  };

  const handleEmail = () => {
    // Check if user is logged in
    if (!user) { setContactPrompt(true); return; }
    if (contractor?.email) Linking.openURL(`mailto:${contractor.email}`);
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Ionicons key={i} name={i < Math.round(rating) ? 'star' : 'star-outline'}
        size={16} color="#FFB700" />
    ));
  };

  if (loading) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      </SafeAreaView>
    );
  }

  if (!contractor) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}><Text style={s.errorText}>Contractor not found</Text></View>
      </SafeAreaView>
    );
  }

  const initials = (contractor.name || '').trim().split(/\s+/).map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
  const languages = contractor.languages || ['English'];

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <LinearGradient colors={['#F45C08','#FF8A36']} style={s.topBar}>
        <TouchableOpacity testID="back-btn" style={s.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.paper} />
        </TouchableOpacity>
        <Text style={s.topTitle}>Contractor Profile</Text>
        <View style={{ width: 44 }} />
      </LinearGradient>

      <ScrollView style={{flex:1}} contentContainerStyle={s.scrollContent}>
        <View style={s.profileSection}>
          <View style={s.avatarLg}>{(contractor.profile_picture || contractor.profile_image || contractor.avatar_url) ? <Image source={{uri:contractor.profile_picture || contractor.profile_image || contractor.avatar_url}} style={{width:94,height:94,borderRadius:47}}/> : <Text style={s.avatarText}>{initials}</Text>}</View>
          <Text style={s.name}>{contractor.name}</Text>
          
          {/* Business Name */}
          {contractor.business_name && (
            <Text style={s.businessName}>{contractor.business_name}</Text>
          )}
          
          {/* All Trades Badges */}
          <View style={s.tradesBadgeRow}>
            {(contractor.trades && contractor.trades.length > 0 
              ? contractor.trades 
              : [contractor.contractor_type]
            ).filter(Boolean).map((trade: string, index: number) => (
              <View key={index} style={s.typeBadge}>
                <Text style={s.typeText}>{trade}</Text>
              </View>
            ))}
          </View>
          
          {/* License Badge */}
          {contractor.has_license && (
            <View style={s.licenseBadge}>
              <Text style={s.licenseBadgeText}>License on file</Text>
            </View>
          )}
          
          <TouchableOpacity accessibilityRole="button" onPress={()=>setShowReviews(true)} style={s.ratingRow}>
            {renderStars(contractor.rating || 0)}
            <Text style={s.ratingNum}>{contractor.rating || 0}</Text>
            <Text style={s.reviewCount}>({contractor.review_count || 0} reviews)</Text><Ionicons name="chevron-forward" size={17} color="#F45C08"/>
          </TouchableOpacity>
          
          {/* Languages Badge */}
          <View style={s.infoRow}><View style={s.languagesBadge}>
            <Ionicons name="globe-outline" size={16} color={colors.textSecondary} />
            <Text style={s.languagesText}>
              {languages.join(', ')}
            </Text>
          </View>
          
          <View style={s.locationInfo}>
            <Ionicons name="location" size={16} color={contractor.live_location_enabled ? colors.success : colors.primary} />
            <Text style={s.locationText}>
              {contractor.live_location_enabled ? 'Live Location Active' : 'Recent Location'}
            </Text>
          </View>
          
          {/* Experience */}
          {contractor.experience_years > 0 && (
            <View style={s.experienceBadge}>
              <Ionicons name="briefcase-outline" size={16} color={colors.primary} />
              <Text style={s.experienceText}>{contractor.experience_years}+ years experience</Text>
            </View>
          )}</View>
        </View>

        <View style={s.contactSection}>
          {/* Only show Call button if phone_visible is true AND phone is verified AND phone exists */}
          {contractor?.phone_visible !== false && contractor?.phone_verified && contractor?.phone && (
            <TouchableOpacity testID="call-btn" style={s.contactBtn} onPress={handleCall}>
              <View style={[s.contactIcon, { backgroundColor: 'transparent' }]}>
                <Ionicons name="call-outline" size={22} color="white" />
              </View>
              <Text style={s.contactLabel}>Call</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity testID="email-btn" style={s.contactBtn} onPress={handleEmail}>
            <View style={[s.contactIcon, { backgroundColor: 'transparent' }]}>
              <Ionicons name="mail-outline" size={22} color="white" />
            </View>
            <Text style={s.contactLabel}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="message-btn" style={s.contactBtn} onPress={handleMessage} disabled={messaging}>
            <View style={[s.contactIcon, { backgroundColor: 'transparent' }]}>
              {messaging ? <ActivityIndicator size="small" color="white" /> :
                <Ionicons name="chatbubble-ellipses-outline" size={22} color="white" />}
            </View>
            <Text style={s.contactLabel}>Message</Text>
          </TouchableOpacity>
        </View>
        
        {contractor.bio ? (
          <View style={s.section}>
            <View style={s.sectionHeading}><Ionicons name="document-text-outline" size={25} color="#F45C08"/><Text style={s.sectionTitle}>About</Text></View>
            <Text style={s.bioText}>{contractor.bio}</Text>
          </View>
        ) : null}
        
        {/* Trades/Services */}
        {contractor.trades && contractor.trades.length > 0 && (
          <View style={s.section}>
            <View style={s.sectionHeading}><Ionicons name="construct-outline" size={25} color="#F45C08"/><Text style={s.sectionTitle}>Services Offered</Text></View>
            <View style={s.tradesContainer}>
              {contractor.trades.map((trade: string, index: number) => (
                <View key={index} style={s.tradeChip}>
                  <Text style={s.tradeChipText}>{trade}</Text>
                </View>
              ))}
            </View>
          </View>
        )}


        <TouchableOpacity style={[s.section,{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#FFF0E5'}]} onPress={()=>setShowReviews(true)}><Ionicons name="star-outline" size={26} color="#F45C08"/><View style={{flex:1}}><Text style={[s.sectionTitle,{marginBottom:3}]}>Reviews</Text><Text style={s.reviewCount}>{contractor.review_count || reviews.length} reviews · Read customer feedback</Text></View><Ionicons name="chevron-forward" size={22} color="#F45C08"/></TouchableOpacity>
        <View style={s.section}><PortfolioProjects projects={portfolio} /></View>
      </ScrollView>
      <Modal visible={contactPrompt} transparent animationType="fade" onRequestClose={()=>setContactPrompt(false)}><View style={s.modalShade}><View style={s.modalCard}><TouchableOpacity accessibilityLabel="Close" onPress={()=>setContactPrompt(false)} style={{alignSelf:"flex-end"}}><Ionicons name="close" size={24} color="#615B56"/></TouchableOpacity><View style={s.promptIcon}><Ionicons name="chatbubbles-outline" size={32} color="#F45C08"/></View><Text style={s.promptTitle}>Connect with this contractor</Text><Text style={s.promptText}>Sign up or log in to call, email or message contractors.</Text><TouchableOpacity style={s.promptPrimary} onPress={()=>{setContactPrompt(false);router.push("/?mode=register");}}><Text style={s.contactLabel}>Sign up</Text></TouchableOpacity><TouchableOpacity style={s.promptSecondary} onPress={()=>{setContactPrompt(false);router.push("/?mode=login");}}><Text style={{color:"#F45C08",fontWeight:"800",fontSize:16}}>Log in</Text></TouchableOpacity><TouchableOpacity onPress={()=>setContactPrompt(false)} style={{padding:12}}><Text style={{color:"#615B56"}}>Not now</Text></TouchableOpacity></View></View></Modal>
      <Modal visible={showReviews} animationType="slide" onRequestClose={()=>setShowReviews(false)}><SafeAreaView style={s.container}><LinearGradient colors={['#F45C08','#FF8A36']} style={s.topBar}><TouchableOpacity style={s.backBtn} onPress={()=>setShowReviews(false)}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity><Text style={s.topTitle}>Customer reviews</Text><View style={{width:44}}/></LinearGradient><ScrollView contentContainerStyle={s.scrollContent}>        <View style={s.section}>
          <Text style={s.sectionTitle}>Reviews ({reviews.length})</Text>
          {reviews.length === 0 ? (
            <Text style={s.emptyText}>No reviews yet</Text>
          ) : (
            reviews.map(review => (
              <View key={review.id} style={s.reviewCard}>
                <View style={s.reviewHeader}>
                  <Text style={s.reviewerName}>{review.client_name}</Text>
                  <View style={s.reviewStars}>{renderStars(review.rating)}</View>
                </View>
                <Text style={s.reviewComment}>{review.comment}</Text>
              </View>
            ))
          )}
        </View>
</ScrollView></SafeAreaView></Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  infoRow:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:8,marginTop:8},
  sectionHeading:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:8},
  modalShade:{flex:1,backgroundColor:'#0007',justifyContent:'center',padding:24},
  modalCard:{backgroundColor:'#FFFCFA',borderRadius:26,padding:22,alignItems:'center',gap:12},
  promptIcon:{width:64,height:64,borderRadius:32,backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'},
  promptTitle:{fontSize:23,fontWeight:'800',color:'#171717',textAlign:'center'},
  promptText:{fontSize:15,color:'#615B56',textAlign:'center',lineHeight:22},
  promptPrimary:{backgroundColor:'#F45C08',borderRadius:14,padding:16,alignItems:'center',alignSelf:'stretch'},
  promptSecondary:{borderWidth:1,borderColor:'#F45C08',borderRadius:14,padding:14,alignItems:'center',alignSelf:'stretch'},
  container: { flex: 1, backgroundColor: '#FAF6F2' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { fontSize: 16, color: colors.error },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12, borderBottomLeftRadius: 28, borderBottomRightRadius: 28,
  },
  backBtn: { width: 44, height: 44, borderRadius:14, backgroundColor:'#FFFFFF26', justifyContent: 'center', alignItems: 'center' },
  topTitle: { fontSize: 19, fontWeight: '800', color: colors.paper },
  scrollContent: { padding: 16, paddingTop:24, gap: 14, paddingBottom: 48 },
  profileSection: {
    backgroundColor: 'transparent', paddingVertical: 8, alignItems: 'center', gap:6,
  },
  avatarLg: {
    width: 102, height: 102, borderRadius: 51, backgroundColor: '#FF6A00', borderWidth: 4, borderColor:'#FFE0CA',
    justifyContent: 'center', alignItems: 'center', marginBottom: spacing.m,
  },
  avatarText: { fontSize: 34, fontWeight: '800', color: 'white' },
  name: { fontSize: 27, fontWeight: '800', color: colors.secondary },
  businessName: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  tradesBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.xs,
  },
  typeBadge: {
    backgroundColor: '#FFF0E5', paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: radius.round,
  },
  typeText: { fontSize: 14, fontWeight: '600', color: colors.primaryDark },
  licenseBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.round,
    marginTop: spacing.s,
  },
  licenseBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#166534',
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.s, gap: 4 },
  ratingNum: { fontSize: 16, fontWeight: '700', color: colors.secondary, marginLeft: 4 },
  reviewCount: { fontSize: 14, color: colors.textSecondary },
  languagesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.s,
    backgroundColor: '#FAF6F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.round,
  },
  languagesText: {
    flexShrink:1, fontSize: 13,
    color: colors.textSecondary,
  },
  experienceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.s,
  },
  experienceText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  rate: { fontSize: 20, fontWeight: '700', color: colors.primary, marginTop: spacing.s },
  locationInfo: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.s,
    backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.round,
  },
  locationText: { fontSize: 13, color: colors.textSecondary },
  section: { padding: 18, backgroundColor:'white', borderRadius:22, borderWidth:1,borderColor:'#EDE3DB' },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: colors.secondary, marginBottom: 12 },
  bioText: { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },
  tradesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tradeChip: {
    backgroundColor: '#FFF0E5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.round,
  },
  tradeChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primaryDark,
  },
  contactSection: {
    flexDirection: 'row', gap: 8,
  },
  contactBtn: { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', backgroundColor:'#F45C08', borderRadius:16, paddingVertical:12, gap:2 },
  contactIcon: {
    width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center',
  },
  contactLabel: { fontSize: 13, fontWeight: '800', color: 'white' },
  signInPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0E5',
    marginHorizontal: spacing.m,
    marginTop: spacing.m,
    padding: spacing.m,
    borderRadius: radius.m,
    gap: 8,
    flexWrap: 'wrap',
  },
  signInPromptText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
  },
  signInBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.s,
  },
  signInBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.paper,
  },
  // New sign-in banner style (matching the image)
  signInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF0E5',
    borderRadius: radius.m,
    padding: spacing.m,
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
    gap: spacing.s,
  },
  signInBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
  },
  signInBannerText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
    marginLeft: spacing.s,
  },
  signInLink: {
    color: colors.primary,
    fontWeight: '700',
  },
  signInBannerBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  signInBannerBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.paper,
  },
  portfolioCard: {
    backgroundColor: colors.paper,
    borderRadius: radius.s, 
    padding: spacing.m, 
    marginBottom: spacing.s,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1,
  },
  portfolioImagesScroll: {
    marginBottom: spacing.s,
  },
  portfolioImage: {
    width: 140,
    height: 100,
    borderRadius: radius.s,
    marginRight: spacing.s,
  },
  portfolioInfo: { flex: 1 },
  portfolioTitle: { fontSize: 15, fontWeight: '600', color: colors.secondary },
  portfolioDesc: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  reviewCard: {
    backgroundColor: '#FAF6F2', borderRadius: 16, padding: spacing.m,
    marginBottom: spacing.s,
  },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  reviewerName: { fontSize: 15, fontWeight: '600', color: colors.secondary },
  reviewStars: { flexDirection: 'row', gap: 1 },
  reviewComment: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  emptyText: { fontSize: 14, color: colors.textDisabled, textAlign: 'center' },
});
