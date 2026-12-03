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
      <ScrollView style={{flex:1}} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#F45C08','#FF923E']} style={s.hero}>
          <View pointerEvents="none" style={s.waveOne}/><View pointerEvents="none" style={s.waveTwo}/>
          <View style={s.heroNav}><TouchableOpacity testID="back-btn" accessibilityLabel="Go back" style={s.backBtn} onPress={()=>router.back()}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity><Text style={s.topTitle}>Contractor Profile</Text><View style={{width:44}}/></View>
        </LinearGradient>
        <View style={s.body}>
          <View style={s.identity}>
            <View style={s.avatarLg}>{(contractor.profile_picture || contractor.profile_image || contractor.avatar_url) ? <Image source={{uri:contractor.profile_picture || contractor.profile_image || contractor.avatar_url}} style={s.avatarPhoto}/> : <Text style={s.avatarText}>{initials}</Text>}</View>
            <Text style={s.name}>{contractor.name}</Text>
            {!!contractor.business_name && <Text style={s.businessName}>{contractor.business_name}</Text>}
            <Text style={s.specialty}>{(contractor.trades?.length ? contractor.trades : [contractor.contractor_type]).filter(Boolean).join(' · ')}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={()=>setShowReviews(true)} style={s.ratingRow}>{renderStars(contractor.rating || 0)}<Text style={s.ratingNum}>{contractor.rating || 0}</Text><Text style={s.reviewCount}>({contractor.review_count || reviews.length} reviews)</Text><Ionicons name="chevron-forward" size={16} color="#F45C08"/></TouchableOpacity>
            {!!contractor.has_license && <View style={s.licenseBadge}><Text style={s.licenseBadgeText}>License on file</Text></View>}
            <View style={s.metrics}>
              <View style={s.metric}><Ionicons name="briefcase-outline" size={23} color="#F45C08"/><Text style={s.metricValue}>{contractor.experience_years > 0 ? contractor.experience_years+'+ years' : 'Not listed'}</Text><Text style={s.metricLabel}>Experience</Text></View>
              <View style={s.metricLine}/>
              <View style={s.metric}><Ionicons name="location-outline" size={23} color="#F45C08"/><Text style={s.metricValue}>{contractor.live_location_enabled ? 'Live' : 'Recent'}</Text><Text style={s.metricLabel}>Location</Text></View>
              <View style={s.metricLine}/>
              <View style={s.metric}><Ionicons name="globe-outline" size={23} color="#F45C08"/><Text style={s.metricValue}>{languages.length}</Text><Text style={s.metricLabel}>Languages</Text></View>
            </View>
            <View style={s.contactSection}>
              {contractor.phone_visible !== false && contractor.phone_verified && contractor.phone && <TouchableOpacity testID="call-btn" style={s.action} onPress={handleCall}><Ionicons name="call-outline" size={23} color="#F45C08"/><Text style={s.actionText}>Call</Text></TouchableOpacity>}
              <TouchableOpacity testID="email-btn" style={s.action} onPress={handleEmail}><Ionicons name="mail-outline" size={23} color="#F45C08"/><Text style={s.actionText}>Email</Text></TouchableOpacity>
              <TouchableOpacity testID="message-btn" style={s.actionPrimary} onPress={handleMessage} disabled={messaging}>{messaging?<ActivityIndicator color="white"/>:<Ionicons name="chatbubble-ellipses-outline" size={23} color="white"/>}<Text style={s.contactLabel}>Message</Text></TouchableOpacity>
            </View>
          </View>
          <View style={s.section}>
            <Text style={s.sectionTitle}>About me</Text>
            <Text style={s.bioText}>{contractor.bio || 'No description added yet.'}</Text>
            <View style={s.rule}/><View style={s.languageRow}><Ionicons name="globe-outline" size={21} color="#F45C08"/><View style={{flex:1}}><Text style={s.smallHeading}>Languages spoken</Text><Text style={s.bioText}>{languages.join(', ')}</Text></View></View>
          </View>
          <View style={s.section}><Text style={s.sectionTitle}>Services offered</Text><View style={s.tradesContainer}>{(contractor.trades?.length ? contractor.trades : [contractor.contractor_type]).filter(Boolean).map((trade:string,index:number)=><View key={index} style={s.serviceTile}><Ionicons name="construct-outline" size={20} color="#F45C08"/><Text style={s.tradeChipText}>{trade}</Text></View>)}</View></View>
          <View style={s.section}><PortfolioProjects projects={portfolio}/></View>
          <TouchableOpacity accessibilityRole="button" style={s.section} onPress={()=>setShowReviews(true)}><View style={s.reviewHeader}><Text style={s.sectionTitle}>Customer reviews</Text><Ionicons name="chevron-forward" size={23} color="#F45C08"/></View><View style={s.ratingRow}>{renderStars(contractor.rating || 0)}<Text style={s.reviewCount}>{contractor.review_count || reviews.length} reviews</Text></View><Text style={s.bioText}>{reviews.length ? 'Read what customers say about their experience.' : 'No reviews yet.'}</Text></TouchableOpacity>
        </View>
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
  page:{paddingBottom:36},hero:{height:176,overflow:'hidden',borderBottomLeftRadius:38,borderBottomRightRadius:38},heroNav:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingTop:12},waveOne:{position:'absolute',width:'140%',height:170,borderRadius:100,backgroundColor:'#FFFFFF19',right:-110,top:65,transform:[{rotate:'-18deg'}]},waveTwo:{position:'absolute',width:'130%',height:130,borderRadius:90,backgroundColor:'#FFFFFF14',left:-90,top:112,transform:[{rotate:'12deg'}]},body:{paddingHorizontal:16,gap:14,marginTop:-70},identity:{backgroundColor:'white',borderRadius:26,padding:18,paddingTop:0,alignItems:'center',borderWidth:1,borderColor:'#EFE4DA'},avatarPhoto:{width:92,height:92,borderRadius:46},specialty:{fontSize:15,color:'#E85B0A',fontWeight:'600',textAlign:'center',marginTop:5},metrics:{flexDirection:'row',alignItems:'center',alignSelf:'stretch',backgroundColor:'#FAF6F2',borderRadius:18,paddingVertical:14,marginTop:18},metric:{flex:1,alignItems:'center',gap:4},metricLine:{width:1,height:40,backgroundColor:'#E9DED5'},metricValue:{fontSize:14,fontWeight:'800',color:'#222'},metricLabel:{fontSize:12,color:'#756B64'},action:{flex:1,alignItems:'center',justifyContent:'center',gap:5,borderRadius:15,borderWidth:1,borderColor:'#FFD5B8',backgroundColor:'#FFF4EA',paddingVertical:12},actionPrimary:{flex:1,alignItems:'center',justifyContent:'center',gap:5,borderRadius:15,backgroundColor:'#F45C08',paddingVertical:12},actionText:{fontSize:13,fontWeight:'800',color:'#E85B0A'},rule:{height:1,backgroundColor:'#EFE4DA',marginVertical:14},languageRow:{flexDirection:'row',gap:10,alignItems:'center'},smallHeading:{fontSize:13,fontWeight:'700',color:'#222',marginBottom:3},serviceTile:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#FFF4EA',borderRadius:12,padding:12},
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
    justifyContent: 'center', alignItems: 'center', marginBottom: 10, marginTop:-38, borderColor:'white',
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
    flexDirection: 'row', gap: 8, alignSelf:'stretch', marginTop:16,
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
