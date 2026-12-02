import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, Pressable, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
  Alert, Platform, Image, TextInput, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import ModeToggle from '../../src/components/ModeToggle';

const colors = {
  primary: '#FF6A00',
  primaryLight: '#FFF3EB',
  background: '#F7F7F7',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  green: '#22C55E',
  greenLight: '#DCFCE7',
  blue: '#3B82F6',
  blueLight: '#DBEAFE',
  gray: '#6B7280',
  grayLight: '#F3F4F6',
  border: '#E5E7EB',
  red: '#EF4444',
  redLight: '#FEE2E2',
};

type TabType = 'pending' | 'confirmed' | 'archived';

export default function MessagesScreen() {
  const router = useRouter();
  const { user, isClientMode, isContractorMode, switchMode } = useAuth();
  const [conversations, setConversations] = useState<any[]>([]);
  const [search,setSearch]=useState('');
  const [demo,setDemo]=useState(false);
  const [preview,setPreview]=useState<any>(null);
  const localDemo=__DEV__ && Platform.OS==='web' && typeof window!=='undefined' && ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('pending');

  useEffect(() => { 
    if (user) {
      fetchConversations(); 
    }
  }, [user?.id]);

  // Re-fetch when mode changes
  useEffect(() => { 
    if (user?.role === 'contractor') {
      fetchConversations(); 
    }
  }, [isClientMode, isContractorMode]);

  // Re-fetch when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (user) {
        fetchConversations();
      }
    }, [user?.id])
  );

  const fetchConversations = async () => {
    try {
      const res = await api.get('/conversations');
      setConversations(res.conversations || []);
    } catch (e) { console.error('[Messages] Error fetching:', e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  const onRefresh = useCallback(() => { setRefreshing(true); fetchConversations(); }, []);

  const getOtherName = (conv: any) => {
    return conv.participant_1 === user?.id ? conv.participant_2_name : conv.participant_1_name;
  };

  const getTimestamp = (conv: any) => {
    if (!conv.last_message_at) return '';
    const d = new Date(conv.last_message_at);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    return `${Math.floor(diffHr / 24)}d`;
  };

  // Filter conversations based on current mode
  const filterByMode = (convList: any[]) => {
    if (!user) return convList;
    if (user.role === 'client') {
      return convList; // Pure clients see all their conversations
    }
    
    return convList.filter(conv => {
      const isParticipant1 = conv.participant_1 === user.id;
      const otherRole = isParticipant1 ? conv.participant_2_role : conv.participant_1_role;
      
      // If role is missing, check if the other participant looks like a contractor
      // (they would have contractor-specific fields or the role field)
      if (!otherRole) {
        // If we can't determine the role, show in both modes for safety
        return true;
      }
      
      if (isClientMode && otherRole === 'contractor') return true;
      if (isContractorMode && (otherRole === 'client' || otherRole === '')) return true;
      return false;
    });
  };

  // Split conversations into 3 categories
  const modeFilteredConversations = filterByMode(conversations);
  
  const pendingConversations = modeFilteredConversations.filter(c => 
    c.job_status !== 'confirmed' && c.job_status !== 'archived'
  );
  const confirmedConversations = modeFilteredConversations.filter(c => c.job_status === 'confirmed');
  const archivedConversations = modeFilteredConversations.filter(c => c.job_status === 'archived');

  const getConversationsForTab = () => {
    switch (activeTab) {
      case 'confirmed': return confirmedConversations;
      case 'archived': return archivedConversations;
      default: return pendingConversations;
    }
  };

  const getAvatarStyle = (status: string) => {
    if (status === 'confirmed') return s.confirmedAvatar;
    if (status === 'archived') return s.archivedAvatar;
    return {};
  };

  const getStatusBadge = (conv: any) => {
    const isConfirmed = conv.job_status === 'confirmed';
    const isArchived = conv.job_status === 'archived';
    const isPendingConfirmation = conv.confirmed_by?.length > 0 && !isConfirmed && !isArchived;

    if (isArchived) {
      return (
        <View style={s.archivedBadge}>
          <Ionicons name="archive" size={12} color={colors.blue} />
          <Text style={s.archivedBadgeText}>Completed</Text>
        </View>
      );
    }
    if (isConfirmed) {
      return (
        <View style={s.confirmedBadge}>
          <Ionicons name="checkmark-circle" size={12} color={colors.green} />
          <Text style={s.confirmedBadgeText}>In Progress</Text>
        </View>
      );
    }
    if (isPendingConfirmation) {
      return (
        <View style={s.pendingBadge}>
          <Ionicons name="hourglass-outline" size={12} color={colors.primary} />
          <Text style={s.pendingBadgeText}>Awaiting Confirmation</Text>
        </View>
      );
    }
    return null;
  };

  // Handle removing a pending conversation
  const handleRemoveConversation = async (conv: any) => {
    const doRemove = async () => {
      try {
        await api.delete(`/conversations/${conv.id}`);
        // Refresh conversations
        const res = await api.get('/conversations');
        setConversations(res.conversations || []);
        if (Platform.OS === 'web') {
          window.alert('Conversation removed.');
        }
      } catch (e: any) {
        const errorMsg = e.message || 'Could not remove conversation';
        if (Platform.OS === 'web') {
          window.alert('Error: ' + errorMsg);
        } else {
          Alert.alert('Error', errorMsg);
        }
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to remove this conversation? This will end the discussion with this contractor.');
      if (confirmed) {
        await doRemove();
      }
    } else {
      Alert.alert(
        'Remove Conversation',
        'Are you sure you want to remove this conversation?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: doRemove }
        ]
      );
    }
  };

  const renderConversation = ({ item }: { item: any }) => {
    const otherName = getOtherName(item);
    const initials = otherName.split(' ').map((n: string) => n[0]).join('').slice(0, 2);
    const isArchived = item.job_status === 'archived';
    const isConfirmed = item.job_status === 'confirmed';
    const isPending = !item.job_status || item.job_status === 'pending' || item.job_status === 'pending_confirmation';
    
    // Determine if the other party is a contractor or client for proper button text
    const isParticipant1 = item.participant_1 === user?.id;
    const otherRole = isParticipant1 ? item.participant_2_role : item.participant_1_role;
    const removeButtonText = otherRole === 'contractor' ? 'Remove Contractor' : 'Remove Client';
    
    return (
      <View style={[s.convCard, isArchived && s.archivedCard]}>
        <TouchableOpacity 
          testID={`conversation-${item.id}`} 
          style={s.convTouchable}
          onPress={() => router.push(`/chat/${item.id}`)}
        >
          <View style={[s.convAvatar, getAvatarStyle(item.job_status)]}>
            <Text style={s.convAvatarText}>{initials}</Text>
          </View>
          <View style={s.convInfo}>
            <View style={s.convTopRow}>
              <Text style={[s.convName, isArchived && s.archivedText]} numberOfLines={1}>{otherName}</Text>
              <Text style={s.convTime}>{getTimestamp(item)}</Text>
            </View>
            <Text style={s.convMessage} numberOfLines={1}>
              {item.last_message || 'Start a conversation...'}
            </Text>
            <View style={s.statusRow}>
              {getStatusBadge(item)}
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
        
        {/* Remove button for all conversations */}
        <Pressable 
          style={({ pressed }) => [s.removeBtn, pressed && { opacity: 0.7 }]}
          onPress={() => {
            console.log('[Messages] Remove button pressed for:', item.id);
            handleRemoveConversation(item);
          }}
        >
          <Ionicons name="close-circle" size={16} color={colors.red} />
          <Text style={s.removeBtnText}>{removeButtonText}</Text>
        </Pressable>
      </View>
    );
  };

  const getEmptyContent = () => {
    switch (activeTab) {
      case 'confirmed':
        return {
          icon: "briefcase-outline" as const,
          title: 'No active jobs',
          text: 'Jobs will appear here once both parties confirm'
        };
      case 'archived':
        return {
          icon: "archive-outline" as const,
          title: 'No completed jobs',
          text: 'Completed jobs will be archived here'
        };
      default:
        return {
          icon: "chatbubbles-outline" as const,
          title: 'No pending conversations',
          text: 'Start by finding a contractor'
        };
    }
  };

  const emptyContent = getEmptyContent();
  if (isContractorMode) {
    const samples=[
      ['Emma R.','Interior Painting','Hi! Are you available this week for the painting?','pending',2],
      ['Michael T.','Plumbing Repair','Can you send me a quote for the leak repair?','pending',1],
      ['Sophie L.','Electrical Installation','Sounds good! Let’s go ahead and book it.','pending',0],
      ['Olivia M.','Bathroom Renovation','The materials arrived. Can you confirm the start time tomorrow?','confirmed',0],
      ['James P.','Plumbing Repair','Great, the leak is fixed. What’s the next step?','confirmed',0],
      ['Daniel K.','Handyman Work','Thank you for the great work!','archived',0],
      ['Emma R.','Interior Painting','Looks great! Thanks again!','archived',0],
    ].map((a,i)=>({id:'demo-msg-'+i,participant_1:user?.id,participant_2_name:a[0],job_title:a[1],last_message:a[2],job_status:a[3],unread_count:a[4],last_message_at:new Date(Date.now()-i*86400000).toISOString()}));
    const all=demo?samples:modeFilteredConversations;
    const tabs=[{id:'pending',label:'Pending',icon:'time-outline'},{id:'confirmed',label:'In Progress',icon:'construct-outline'},{id:'archived',label:'Completed',icon:'checkmark'}] as const;
    const status=(c:any)=>c.job_status==='confirmed'?'confirmed':c.job_status==='archived'?'archived':'pending';
    const title=(c:any)=>c.job_title||c.service_type||c.category||'';
    const icon=(v:string):any=>/paint/i.test(v)?'color-fill':/plumb|leak/i.test(v)?'water':/electric/i.test(v)?'flash':/renovat/i.test(v)?'home-outline':'hammer';
    const shown=all.filter(c=>status(c)===activeTab&&[getOtherName(c),title(c),c.last_message].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
    return <SafeAreaView style={ms.page} edges={['top']}>
      <LinearGradient colors={['#F45C08','#FF8A36']} style={ms.header}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><ExpoImage source={{uri:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 430 150\" preserveAspectRatio=\"none\"><defs><linearGradient id=\"a\" x2=\"1\" y2=\"1\"><stop stop-color=\"#E94A05\"/><stop offset=\".65\" stop-color=\"#FF690D\"/><stop offset=\"1\" stop-color=\"#FF9A36\"/></linearGradient><linearGradient id=\"b\" x2=\"1\" y2=\"1\"><stop stop-color=\"#FFB044\"/><stop offset=\"1\" stop-color=\"#FF620B\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M0 0H430V150H0Z\"/><path fill=\"url(#b)\" d=\"M0 120C78 75 115 141 190 112S324 5 430 8V150H0Z\"/><path fill=\"#FAF6F2\" d=\"M0 137C100 91 153 149 252 148S365 128 430 115V150H0Z\"/></svg>")}} contentFit="fill" style={StyleSheet.absoluteFill}/></View>
        <View style={ms.row}><Ionicons name="home-outline" size={36} color="white"/><View style={{flex:1}}><Text style={ms.brand}>MiPropertyGuru</Text><Text style={ms.tag}>Your home, our expertms.</Text></View>
        <TouchableOpacity onPress={()=>router.push("/(tabs)/home")} accessibilityLabel="Notifications"><Ionicons name={'notifications-outline'} size={25} color="white"/></TouchableOpacity>
        <TouchableOpacity onPress={()=>router.push('/(tabs)/profile')} style={ms.avatar}>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={ms.avatar}/>:<Ionicons name="person" size={22} color="#FF6A00"/>}</TouchableOpacity></View>
        <View style={ms.mode}><TouchableOpacity style={ms.modeItem} onPress={()=>switchMode('client')}><Text style={ms.modeText}>Client</Text></TouchableOpacity><View style={[ms.modeItem,{backgroundColor:'white',paddingHorizontal:16}]}><Text style={{color:orange,fontWeight:'700'}}>Contractor</Text></View></View>
      </LinearGradient>
      <View style={{paddingHorizontal:16,paddingTop:10}}>
        <Text style={ms.heading}>Messages</Text><Text style={ms.sub}>Manage conversations with your clients.</Text>
        <View style={ms.search}><Ionicons name="search-outline" size={23} color="#555"/><TextInput style={{flex:1,color:'#171717',fontSize:14}} placeholder="Search messages, clients, or jobs..." placeholderTextColor="#777" value={search} onChangeText={setSearch}/></View>
        <View style={ms.tabs}>{tabs.map(t=><TouchableOpacity key={t.id} onPress={()=>setActiveTab(t.id)} style={[ms.tab,activeTab===t.id&&{backgroundColor:orange}]}><Ionicons name={t.icon} size={16} color={activeTab===t.id?'white':'#171717'}/><Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:12,fontWeight:'700',color:activeTab===t.id?'white':'#171717'}}>{t.label} ({all.filter(c=>status(c)===t.id).length})</Text></TouchableOpacity>)}</View>
        {localDemo&&<TouchableOpacity onPress={()=>{setDemo(!demo);setSearch('');}}><Text style={{color:orange,fontWeight:'700',marginBottom:8}}>{demo?'Exit demo preview':'Preview demo messages (local only)'}</Text></TouchableOpacity>}
      </View>
      {loading&&!demo?<ActivityIndicator color={orange}/>:<FlatList data={shown} keyExtractor={c=>c.id} contentContainerStyle={{padding:16,paddingTop:8}} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh}/>} ListEmptyComponent={<Text style={{textAlign:'center',color:'#666',marginTop:40}}>No matching conversations yet.</Text>} renderItem={({item})=>{
        const name=getOtherName(item)||'Client';const first=item.participant_1===user?.id;const photo=first?item.participant_2_profile_photo:item.participant_1_profile_photo;
        const unread=typeof item.unread_count==='number'?item.unread_count:0;
        const date=new Date(item.last_message_at);const now=new Date();const yesterday=new Date();yesterday.setDate(now.getDate()-1);const time=!Number.isFinite(date.getTime())?'':date.toDateString()===now.toDateString()?date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):date.toDateString()===yesterday.toDateString()?'Yesterday':date.toLocaleDateString('en-US',{month:'short',day:'numeric'});
        return <TouchableOpacity style={ms.card} onPress={()=>demo?setPreview(item):router.push('/chat/'+item.id)} onLongPress={()=>{if(!demo)void handleRemoveConversation(item);}}>
          {photo?<Image source={{uri:photo}} style={ms.person}/>:<View style={[ms.person,{backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'}]}><Text style={{fontSize:19,fontWeight:'800',color:orange}}>{name.split(' ').map((n:string)=>n[0]).join('').slice(0,2)}</Text></View>}
          <View style={{flex:1,minWidth:0,gap:5}}><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Text numberOfLines={1} style={{flex:1,fontSize:18,fontWeight:'800',color:'#171717'}}>{name}</Text><Text style={{fontSize:11,color:'#666'}}>{time}</Text>{unread>0&&<View style={ms.unread}><Text style={{color:'white',fontWeight:'700',fontSize:11}}>{unread}</Text></View>}</View>
          {!!title(item)&&<View style={{flexDirection:'row',alignItems:'center',gap:6}}><Ionicons name={icon(title(item))} size={21} color={orange}/><Text numberOfLines={1} style={{flex:1,fontSize:13,color:'#171717'}}>{title(item)}</Text></View>}
          <Text numberOfLines={2} style={{fontSize:14,color:'#333',lineHeight:19}}>{item.last_message||'Start a conversation...'}</Text></View><Ionicons name="chevron-forward" size={19} color="#171717"/>
        </TouchableOpacity>;
      }}/>}
      <Modal visible={!!preview} transparent onRequestClose={()=>setPreview(null)}><View style={{flex:1,backgroundColor:'#0006',justifyContent:'center',padding:24}}><View style={{backgroundColor:'white',padding:20,borderRadius:18}}><Text style={ms.heading}>{preview?getOtherName(preview):''}</Text><Text style={ms.sub}>{preview?.last_message}</Text><TouchableOpacity onPress={()=>setPreview(null)}><Text style={{color:orange,fontWeight:'700',marginTop:16}}>Close demo</Text></TouchableOpacity></View></View></Modal>
    </SafeAreaView>;
  }



  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <Text style={s.title}>Messages</Text>
        <ModeToggle />
      </View>

      {/* 3 Tabs: Pending, Confirmed, Archived */}
      <View style={s.tabContainer}>
        {/* Pending Tab - Orange */}
        <TouchableOpacity 
          style={[s.tab, activeTab === 'pending' && s.pendingTabActive]}
          onPress={() => setActiveTab('pending')}
        >
          <Ionicons 
            name="time-outline" 
            size={14} 
            color={activeTab === 'pending' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'pending' && s.pendingTabText]}>
            Pending
          </Text>
          {pendingConversations.length > 0 && (
            <View style={[s.tabBadge, s.orangeBadge]}>
              <Text style={s.tabBadgeText}>{pendingConversations.length}</Text>
            </View>
          )}
        </TouchableOpacity>
        
        {/* Confirmed Tab - Green */}
        <TouchableOpacity 
          style={[s.tab, activeTab === 'confirmed' && s.confirmedTabActive]}
          onPress={() => setActiveTab('confirmed')}
        >
          <Ionicons 
            name="checkmark-circle-outline" 
            size={14} 
            color={activeTab === 'confirmed' ? colors.green : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'confirmed' && s.confirmedTabText]}>
            In Progress
          </Text>
          {confirmedConversations.length > 0 && (
            <View style={[s.tabBadge, s.greenBadge]}>
              <Text style={s.tabBadgeText}>{confirmedConversations.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Archived Tab - Blue/Gray */}
        <TouchableOpacity 
          style={[s.tab, activeTab === 'archived' && s.archivedTabActive]}
          onPress={() => setActiveTab('archived')}
        >
          <Ionicons 
            name="checkmark-done-outline" 
            size={14} 
            color={activeTab === 'archived' ? colors.blue : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'archived' && s.archivedTabText]}>
            Completed
          </Text>
          {archivedConversations.length > 0 && (
            <View style={[s.tabBadge, s.blueBadge]}>
              <Text style={s.tabBadgeText}>{archivedConversations.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={getConversationsForTab()}
          renderItem={renderConversation}
          keyExtractor={item => item.id}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <View style={s.emptyContainer}>
              <Ionicons name={emptyContent.icon} size={64} color={colors.textSecondary} />
              <Text style={s.emptyTitle}>{emptyContent.title}</Text>
              <Text style={s.emptyText}>{emptyContent.text}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: colors.background,
  },
  header: { 
    paddingHorizontal: 16, 
    paddingVertical: 16, 
    backgroundColor: colors.paper, 
    borderBottomWidth: 1, 
    borderBottomColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 64,
  },
  title: { 
    fontSize: 28, 
    fontWeight: '700', 
    color: colors.text,
  },
  modeBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.paper,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    gap: 4,
  },
  // Pending tab styles (Orange)
  pendingTabActive: {
    backgroundColor: colors.primaryLight,
  },
  pendingTabText: {
    color: colors.primary,
  },
  // Confirmed tab styles (Green)
  confirmedTabActive: {
    backgroundColor: colors.greenLight,
  },
  confirmedTabText: {
    color: colors.green,
  },
  // Archived tab styles (Blue)
  archivedTabActive: {
    backgroundColor: colors.blueLight,
  },
  archivedTabText: {
    color: colors.blue,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabBadge: {
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 18,
    alignItems: 'center',
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.paper,
  },
  greenBadge: {
    backgroundColor: colors.green,
  },
  blueBadge: {
    backgroundColor: colors.blue,
  },
  orangeBadge: {
    backgroundColor: colors.primary,
  },
  listContent: { 
    padding: 16,
    paddingBottom: 100,
  },
  convCard: {
    backgroundColor: colors.paper, 
    borderRadius: 14, 
    padding: 14, 
    marginBottom: 10,
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 1 }, 
    shadowOpacity: 0.05, 
    shadowRadius: 2, 
    elevation: 1,
  },
  convTouchable: {
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 12,
  },
  archivedCard: {
    opacity: 0.85,
  },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.redLight,
    borderRadius: 8,
    marginTop: 10,
    alignSelf: 'flex-start',
    marginLeft: 62,
  },
  removeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.red,
  },
  convAvatar: {
    width: 50, 
    height: 50, 
    borderRadius: 25, 
    backgroundColor: colors.primary,
    justifyContent: 'center', 
    alignItems: 'center',
  },
  confirmedAvatar: {
    backgroundColor: colors.green,
  },
  archivedAvatar: {
    backgroundColor: colors.blue,
  },
  convAvatarText: { 
    fontSize: 16, 
    fontWeight: '700', 
    color: colors.paper,
  },
  convInfo: { 
    flex: 1,
  },
  convTopRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
  },
  convName: { 
    fontSize: 16, 
    fontWeight: '600', 
    color: colors.text, 
    flex: 1, 
    marginRight: 8,
  },
  archivedText: {
    color: colors.textSecondary,
  },
  convTime: { 
    fontSize: 12, 
    color: colors.textSecondary,
  },
  convMessage: { 
    fontSize: 14, 
    color: colors.textSecondary, 
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 8,
  },
  confirmedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  confirmedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
  },
  archivedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  archivedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.blue,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  pendingBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  center: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center',
  },
  emptyContainer: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    paddingTop: 100,
  },
  emptyTitle: { 
    fontSize: 20, 
    fontWeight: '600', 
    color: colors.text, 
    marginTop: 16,
  },
  emptyText: { 
    fontSize: 15, 
    color: colors.textSecondary, 
    marginTop: 8,
    textAlign: 'center',
  },
});

const orange='#F46B18';
const ms=StyleSheet.create({page:{flex:1,backgroundColor:'#FAF6F2'},header:{padding:16,paddingBottom:30,overflow:'hidden',minHeight:145},wave:{position:'absolute',width:500,height:180,borderRadius:250,backgroundColor:'rgba(255,255,255,0.10)',right:-180,top:-105},row:{flexDirection:'row',alignItems:'center',gap:8},brand:{fontSize:22,fontWeight:'800',color:'white'},tag:{fontSize:12,color:'white'},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'white',alignItems:'center',justifyContent:'center'},mode:{alignSelf:'flex-end',flexDirection:'row',borderRadius:20,borderWidth:1,borderColor:'#FFFFFF88',marginTop:10},modeItem:{padding:7,borderRadius:20},modeText:{color:'white'},heading:{fontSize:27,fontWeight:'800',color:'#171717'},sub:{fontSize:13,color:'#666',marginTop:5,lineHeight:19},search:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'white',borderRadius:24,paddingHorizontal:15,minHeight:46,marginVertical:16,borderWidth:1,borderColor:'#F0ECE8'},tabs:{flexDirection:'row',gap:5,marginBottom:12},tab:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:4,paddingVertical:12,borderRadius:24,backgroundColor:'#F0ECE8'},card:{flexDirection:'row',alignItems:'center',gap:10,padding:12,backgroundColor:'white',borderRadius:18,marginBottom:10,shadowColor:'#332211',shadowOpacity:0.07,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2},person:{width:54,height:54,borderRadius:27},unread:{backgroundColor:orange,borderRadius:12,minWidth:22,height:22,alignItems:'center',justifyContent:'center'}});
