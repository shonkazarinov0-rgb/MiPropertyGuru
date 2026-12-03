import { Image as ExpoImage } from 'expo-image';
import { Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl, Switch, Alert, Modal, ScrollView, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth-context';
import ModeToggle from '../../src/components/ModeToggle';
import { getTradeIcon as getTradeEmoji } from '../../src/constants/trades';

const colors = {
  primary: '#FF6A00',
  primaryLight: '#FFF3EB',
  background: '#FAF6F2',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  green: '#22C55E',
  greenLight: '#DCFCE7',
  red: '#EF4444',
  redLight: '#FEE2E2',
  yellow: '#F59E0B',
  border: '#E5E7EB',
  blue: '#3B82F6',
  blueLight: '#DBEAFE',
};

type TabType = 'incoming' | 'inProgress' | 'completed';

// Helper function to get trade-specific icon
const getTradeIcon = (tradeType: string): keyof typeof Ionicons.glyphMap => {
  const trade = (tradeType || '').toLowerCase();
  if (trade.includes('hvac') || trade.includes('heating') || trade.includes('cooling')) return 'snow-outline';
  if (trade.includes('plumb')) return 'water-outline';
  if (trade.includes('electr')) return 'flash-outline';
  if (trade.includes('carpenter') || trade.includes('wood')) return 'hammer-outline';
  if (trade.includes('paint')) return 'color-palette-outline';
  if (trade.includes('roof')) return 'home-outline';
  if (trade.includes('landscap') || trade.includes('garden')) return 'leaf-outline';
  if (trade.includes('clean')) return 'sparkles-outline';
  if (trade.includes('handyman') || trade.includes('general')) return 'construct-outline';
  if (trade.includes('tile') || trade.includes('floor')) return 'grid-outline';
  if (trade.includes('weld')) return 'flame-outline';
  return 'build-outline';
};

export default function ContractorDashboard() {
  const router = useRouter();
  const { user, refreshUser, switchMode, isClientMode, isContractorMode } = useAuth();
  const [isOnline, setIsOnline] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [incomingJobs, setIncomingJobs] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number } | null>(null);
  const { jobTab } = useLocalSearchParams<{jobTab?: string}>();
  const requestedTab = jobTab === 'inProgress' || jobTab === 'completed' ? jobTab : 'incoming';
  const [activeTab, setActiveTab] = useState<TabType>(requestedTab);
  useEffect(() => { if (jobTab) setActiveTab(requestedTab); }, [jobTab, requestedTab]);
  const [completedSearch,setCompletedSearch]=useState('');
  const [completedAll,setCompletedAll]=useState(false);
  const [sourceFilter,setSourceFilter] = useState('all');
  
  // Confirmation modal state
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [jobToRemove, setJobToRemove] = useState<any>(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [jobToComplete, setJobToComplete] = useState<any>(null);

  useEffect(() => {
    if (user) {
      setIsOnline(user.is_online || false);
      fetchData();
    }
  }, [user]);

  useEffect(() => {
    if (isOnline) {
      updateLocation();
      const interval = setInterval(updateLocation, 60000);
      return () => clearInterval(interval);
    }
  }, [isOnline]);

  const updateLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({});
        const coordinates = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        setCurrentLocation(coordinates);
        return coordinates;
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchData = async () => {
    try {
      const [statsRes, jobsRes, convsRes] = await Promise.all([
        api.get('/contractors/stats').catch(() => null),
        api.get('/jobs/available'),
        api.get('/conversations'),
      ]);
      if (statsRes) setStats(statsRes);
      setIncomingJobs(jobsRes.jobs || []);
      setConversations(convsRes.conversations || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, []);

  const toggleOnlineStatus = async (nextOnline: boolean) => {
    if (togglingStatus) return;
    
    setTogglingStatus(true);
    try {
      // Use the GPS result directly: React state updates are asynchronous.
      const location = nextOnline ? await updateLocation() : null;
      
      const res = await api.put('/contractors/online-status', {
        is_online: nextOnline,
        current_lat: location?.lat,
        current_lng: location?.lng,
      });
      
      setIsOnline(res.is_online);
      await refreshUser();
      
      // Removed Alert.alert to prevent iOS crash
      console.log(nextOnline ? 'Now LIVE' : 'Now offline');
    } catch (e: any) {
      console.error('Status toggle error:', e.message);
      Alert.alert('Could not update status', 'Please check your connection and try again.');
    } finally {
      setTogglingStatus(false);
    }
  };

  // Filter conversations by status - only show where the other party is a CLIENT (not another contractor)
  const getInProgressJobs = () => {
    return conversations.filter(conv => {
      const isUserInConv = conv.participant_1 === user?.id || conv.participant_2 === user?.id;
      const isConfirmed = conv.job_status === 'confirmed';
      
      // Check if the OTHER participant is a client
      let otherPartyRole = '';
      if (conv.participant_1 === user?.id) {
        otherPartyRole = conv.participant_2_role || '';
      } else {
        otherPartyRole = conv.participant_1_role || '';
      }
      
      // Only show if other party is a client
      const isOtherPartyClient = otherPartyRole === 'client' || otherPartyRole === '';
      
      return isUserInConv && isConfirmed && isOtherPartyClient;
    });
  };

  const getCompletedJobs = () => {
    return conversations.filter(conv => {
      const isUserInConv = conv.participant_1 === user?.id || conv.participant_2 === user?.id;
      const isArchived = conv.job_status === 'archived';
      
      // Check if the OTHER participant is a client
      let otherPartyRole = '';
      if (conv.participant_1 === user?.id) {
        otherPartyRole = conv.participant_2_role || '';
      } else {
        otherPartyRole = conv.participant_1_role || '';
      }
      
      // Only show if other party is a client
      const isOtherPartyClient = otherPartyRole === 'client' || otherPartyRole === '';
      
      return isUserInConv && isArchived && isOtherPartyClient;
    });
  };

  // Get the client name from conversation
  const getClientName = (conv: any) => {
    if (conv.participant_1 === user?.id) {
      return conv.participant_2_name || 'Client';
    }
    return conv.participant_1_name || 'Client';
  };

  const handleJobResponse = async (jobId: string, action: 'accept' | 'ignore') => {
    if (action === 'ignore') {
      const job = incomingJobs.find(j => j.id === jobId);
      setJobToRemove(job);
      setShowRemoveModal(true);
      return;
    }
    
    const job = incomingJobs.find(j => j.id === jobId);
    if (job && job.posted_by) {
      try {
        // Pass job_id so conversation is linked to the job
        const conv = await api.post('/conversations', { 
          participant_id: job.posted_by,
          job_id: job.id
        });
        router.push(`/chat/${conv.id}`);
      } catch (e: any) {
        console.error('Failed to start conversation:', e.message);
      }
    }
  };

  const confirmRemoveJob = async () => {
    if (!jobToRemove) return;
    
    try {
      await api.post(`/jobs/${jobToRemove.id}/dismiss`);
      setIncomingJobs(incomingJobs.filter(j => j.id !== jobToRemove.id));
      setShowRemoveModal(false);
      setJobToRemove(null);
    } catch (e: any) {
        console.error('Failed to remove job:', e.message);
    }
  };

  const handleCompleteJob = (conv: any) => {
    setJobToComplete(conv);
    setShowCompleteModal(true);
  };

  const confirmCompleteJob = async () => {
    if (!jobToComplete) return;
    
    try {
      await api.post(`/conversations/${jobToComplete.id}/archive-job`);
      // Refresh data
      fetchData();
      setShowCompleteModal(false);
      setJobToComplete(null);
        console.log('Job completed');
    } catch (e: any) {
        console.error('Failed to complete job:', e.message);
    }
  };

  const getTimeAgo = (date: Date | string) => {
    const now = new Date();
    const then = new Date(date);
    const diffMs = now.getTime() - then.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const pendingCard = (j:any, action:(label:string)=>void) => {
    const direct=j.source==='direct';
    const tradeIcon=j.trade.toLowerCase().includes('paint')?'format-paint':j.trade.toLowerCase().includes('plumb')?'faucet':j.trade.toLowerCase().includes('electr')?'lightning-bolt':'hammer';
    return <View style={{backgroundColor:'white',borderRadius:13,padding:8,marginBottom:7,flexDirection:'row',gap:8,alignItems:'center',borderWidth:1,borderColor:'#F1EDE9'}}>
      {j.photo?<ExpoImage source={{uri:j.photo}} contentFit="cover" style={{width:65,height:78,borderRadius:8}}/>:<View style={{width:65,height:78,borderRadius:8,backgroundColor:'#FFF0E4',justifyContent:'center',alignItems:'center'}}><MaterialCommunityIcons name={tradeIcon} size={30} color="#FF6A00"/></View>}
      <View style={{flex:1,minWidth:0,gap:3}}>
        <Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{j.title}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'}}>{j.avatar?<ExpoImage source={{uri:j.avatar}} style={{width:23,height:23,borderRadius:12}}/>:<Ionicons name="person-circle" size={23} color="#888"/>}<Text style={{fontSize:12,fontWeight:'700'}}>{j.person}</Text><View style={{backgroundColor:direct?'#F1E4FF':'#E5F7DC',borderRadius:10,paddingHorizontal:5,paddingVertical:3}}><Text style={{fontSize:10,fontWeight:'700',color:direct?'#853AC8':'#218B32'}}>{direct?'Direct Request':'From Explore'}</Text></View></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><MaterialCommunityIcons name={tradeIcon} size={19} color="#FF6A00"/></View><Text style={{fontSize:12,fontWeight:'600'}}>{j.trade}</Text></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><Ionicons name="location" size={15} color="#555"/></View><Text style={{flex:1,fontSize:11,color:'#555'}}>{j.location}</Text></View>
        {!!j.date&&<View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><Ionicons name="calendar-outline" size={15} color="#555"/></View><Text style={{flex:1,fontSize:11,color:'#555'}}>{j.date}</Text></View>}
      </View>
      <View style={{width:84,gap:4,alignSelf:'stretch'}}><Text style={{fontSize:10,color:'#777',textAlign:'right'}}>{j.time}</Text><View style={{flex:1,minHeight:5}}/><TouchableOpacity onPress={()=>action(direct?'Accept':'Message')} style={{backgroundColor:'#FF6A00',borderRadius:15,paddingVertical:7,alignItems:'center'}}><Text style={{fontSize:11,fontWeight:'700',color:'white'}}>{direct?'Accept':'Message'}</Text></TouchableOpacity>{direct?<TouchableOpacity onPress={()=>action('Decline')} style={{backgroundColor:'#F1F1F1',borderRadius:15,paddingVertical:5,alignItems:'center'}}><Text style={{fontSize:11,fontWeight:'600'}}>Decline</Text></TouchableOpacity>:<Text style={{fontSize:10,color:'#555',textAlign:'center'}}>Awaiting client</Text>}</View>
    </View>;
  };
  const renderIncomingJob = ({item}:{item:any}) => pendingCard({title:item.title,trade:item.trade_required||item.trades_required?.join(', ')||'Service',person:item.posted_by_name||'Client',avatar:item.posted_by_photo,source:item.source==='direct'||item.direct_request?'direct':'explore',location:typeof item.location==='string'?item.location:item.location?.address||'',photo:item.photos?.[0],date:item.scheduled_at?new Date(item.scheduled_at).toLocaleString(): '',time:getTimeAgo(item.created_at)},label=>handleJobResponse(item.id,label==='Decline'?'ignore':'accept'));
  const progressCard = (j:any, action:()=>void) => {
    const direct=!j.scheduled;
    const tradeIcon=j.trade.toLowerCase().includes('paint')?'format-paint':j.trade.toLowerCase().includes('plumb')?'faucet':j.trade.toLowerCase().includes('electr')?'lightning-bolt':'hammer';
    return <View style={{backgroundColor:'white',borderRadius:13,padding:8,marginBottom:7,flexDirection:'row',gap:8,alignItems:'center',borderWidth:1,borderColor:'#F1EDE9'}}>
      {j.photo?<ExpoImage source={{uri:j.photo}} contentFit="cover" style={{width:65,height:78,borderRadius:8}}/>:<View style={{width:65,height:78,borderRadius:8,backgroundColor:'#FFF0E4',justifyContent:'center',alignItems:'center'}}><MaterialCommunityIcons name={tradeIcon} size={30} color="#FF6A00"/></View>}
      <View style={{flex:1,minWidth:0,gap:3}}>
        <Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{j.title}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'}}>{j.avatar?<ExpoImage source={{uri:j.avatar}} style={{width:23,height:23,borderRadius:12}}/>:<Ionicons name="person-circle" size={23} color="#888"/>}<Text style={{fontSize:12,fontWeight:'700'}}>{j.person}</Text></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><MaterialCommunityIcons name={tradeIcon} size={19} color="#FF6A00"/></View><Text style={{fontSize:12,fontWeight:'600'}}>{j.trade}</Text></View>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><Ionicons name="location" size={15} color="#555"/></View><Text style={{flex:1,fontSize:11,color:'#555'}}>{j.location}</Text></View>
        {!!j.date&&<View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><Ionicons name="calendar-outline" size={15} color="#555"/></View><Text style={{flex:1,fontSize:11,color:'#555'}}>{j.date}</Text></View>}
      </View>
      <View style={{width:96,gap:4,alignSelf:'stretch'}}><Text style={{fontSize:10,color:'#777',textAlign:'right'}}>{j.time}</Text><View style={{flex:1,minHeight:5}}/><View style={{backgroundColor:direct?'#E5F7DC':'#F1E4FF',borderRadius:15,paddingHorizontal:5,paddingVertical:5,alignItems:'center'}}><Text style={{fontSize:10,fontWeight:'700',color:direct?'#218B32':'#853AC8'}}>{direct?'In Progress':'Scheduled'}</Text></View><TouchableOpacity onPress={action} style={{backgroundColor:'#FF6A00',borderRadius:15,paddingVertical:7,alignItems:'center'}}><Text style={{fontSize:11,fontWeight:'700',color:'white'}}>View Details →</Text></TouchableOpacity></View>
    </View>;
  };
  const renderInProgressJob = ({item}:{item:any}) => progressCard({title:item.job_title||'Job with '+getClientName(item),person:getClientName(item),trade:item.trade_required||item.job_trade||'Service',avatar:item.participant_1===user?.id?item.participant_2_photo:item.participant_1_photo,photo:item.job_photos?.[0]||item.photos?.[0],location:typeof item.location==='string'?item.location:item.location?.address||'',date:item.scheduled_at?new Date(item.scheduled_at).toLocaleString():item.started_at?new Date(item.started_at).toLocaleString():'',time:getTimeAgo(item.confirmed_at||item.updated_at||item.created_at),scheduled:!!item.scheduled_at&&!item.started_at},()=>router.push({pathname:'/job-details' as any,params:{cid:item.id,side:'contractor'}}));
  const completedCard=(j:any,action:()=>void)=>{
    const tradeIcon=j.trade.toLowerCase().includes('paint')?'format-paint':j.trade.toLowerCase().includes('plumb')?'faucet':j.trade.toLowerCase().includes('electr')?'lightning-bolt':'hammer';
    return <TouchableOpacity onPress={action} style={{backgroundColor:'white',borderRadius:13,padding:8,marginBottom:7,flexDirection:'row',gap:7,alignItems:'center',borderWidth:1,borderColor:'#F1EDE9'}}>
      {j.photo?<ExpoImage source={{uri:j.photo}} contentFit="cover" style={{width:65,height:78,borderRadius:8}}/>:<View style={{width:65,height:78,borderRadius:8,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name={tradeIcon} size={30} color="#FF6A00"/></View>}
      <View style={{flex:1,minWidth:0,gap:3}}><Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{j.title}</Text><View style={{flexDirection:'row',alignItems:'center',gap:5}}>{j.avatar?<ExpoImage source={{uri:j.avatar}} style={{width:23,height:23,borderRadius:12}}/>:<Ionicons name="person-circle" size={23} color="#888"/>}<Text numberOfLines={1} style={{fontSize:12,fontWeight:'700',flex:1}}>{j.person}</Text></View><View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><MaterialCommunityIcons name={tradeIcon} size={19} color="#FF6A00"/></View><Text style={{fontSize:12,fontWeight:'600'}}>{j.trade}</Text></View><View style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:23,alignItems:'center'}}><Ionicons name="calendar-outline" size={15} color="#555"/></View><Text style={{flex:1,fontSize:11,color:'#555'}}>{j.date}</Text></View></View>
      <View style={{alignItems:'center',gap:6}}><Text style={{fontSize:10,fontWeight:'700',color:j.paid?'#218B32':'#777',backgroundColor:j.paid?'#E5F7DC':'#F1F1F1',paddingHorizontal:7,paddingVertical:4,borderRadius:12}}>{j.paid?'✓ Paid':'Completed'}</Text><View style={{borderWidth:1,borderColor:'#FFB58C',borderRadius:12,padding:5}}><Text style={{fontSize:10,fontWeight:'700',color:'#E87935'}}>▤ Invoice</Text></View></View>
      <View style={{width:77,alignItems:'center',gap:4}}>{j.rating!=null?<><Text style={{fontSize:17,fontWeight:'800'}}><Text style={{color:'#FFB000'}}>★ </Text>{Number(j.rating).toFixed(1)}</Text><Text numberOfLines={3} style={{fontSize:10,textAlign:'center',color:'#444'}}>{j.review}</Text></>:<Text style={{fontSize:10,color:'#777',textAlign:'center'}}>No review yet</Text>}</View>
    </TouchableOpacity>;
  };
  const renderCompletedJob=({item}:{item:any})=>completedCard({title:item.job_title||'Job with '+getClientName(item),person:getClientName(item),trade:item.trade_required||item.job_trade||'Service',avatar:item.participant_1===user?.id?item.participant_2_photo:item.participant_1_photo,photo:item.job_photos?.[0]||item.photos?.[0],date:item.archived_at?new Date(item.archived_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'',paid:false},()=>router.push({pathname:'/job-details' as any,params:{cid:item.id,side:'contractor'}}));
  const inProgressJobs = getInProgressJobs();
  const completedJobs = getCompletedJobs();

  const getTabCount = (tab: TabType) => {
    switch (tab) {
      case 'incoming': return incomingJobs.length;
      case 'inProgress': return inProgressJobs.length;
      case 'completed': return completedJobs.length;
    }
  };

  const [previewEnabled,setPreviewEnabled] = useState(true);
  const [demoInterests,setDemoInterests]=useState<any[]>([]);
  useFocusEffect(useCallback(()=>{if(__DEV__&&Platform.OS==='web'&&typeof window!=='undefined'){try{setDemoInterests(JSON.parse(window.localStorage.getItem('mpg-demo-interests')||'[]'));}catch{setDemoInterests([]);}}if(user)void fetchData();},[user]));
  const rawDemoRows = (stage:string) => stage==='pending'?[
    {id:'d1',title:'Interior Painting',trade:'Painting',person:'Emily R.',source:'direct',location:'Toronto, ON',date:'Apr 2, 10:00 AM',time:'2h ago',photo:'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop',scheduled:false},
    {id:'d2',title:'Kitchen Plumbing Repair',trade:'Plumbing',person:'Michael T.',source:'explore',location:'Toronto, ON',date:'Apr 3, 2:00 PM',time:'3h ago',photo:'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop',scheduled:false},
    {id:'d3',title:'Electrical Outlet Installation',trade:'Electrical',person:'Sarah K.',source:'direct',location:'Toronto, ON',date:'Apr 4, 11:00 AM',time:'5h ago',photo:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop',scheduled:false},
    {id:'d4',title:'General Handyman Work',trade:'Handyman',person:'Daniel M.',source:'explore',location:'Toronto, ON',date:'Apr 5, 9:00 AM',time:'6h ago',photo:'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=240&h=240&fit=crop',scheduled:false}
  ]:stage==='inProgress'?[{"id":"p0","title":"Interior Painting","trade":"Painting","person":"Sarah M.","date":"Today, 2:00 PM","time":"2h ago","photo":"https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop","source":"direct","location":"Toronto, ON","scheduled":false},{"id":"p1","title":"Kitchen Plumbing Repair","trade":"Plumbing","person":"David K.","date":"Today, 10:00 AM","time":"3h ago","photo":"https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop","source":"direct","location":"Toronto, ON","scheduled":false},{"id":"p2","title":"Electrical Outlet Installation","trade":"Electrical","person":"Emily R.","date":"Mar 29, 11:00 AM","time":"5h ago","photo":"https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop","source":"direct","location":"Toronto, ON","scheduled":true}]:[{"id":"c0","title":"Interior Painting","trade":"Painting","person":"Emma R.","date":"Nov 28, 2026","rating":5,"review":"Great work! Highly recommend","photo":"https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop","paid":true,"source":"direct","scheduled":false},{"id":"c1","title":"Plumbing Repair","trade":"Plumbing","person":"Michael T.","date":"Nov 25, 2026","rating":5,"review":"Fast and professional","photo":"https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop","paid":true,"source":"direct","scheduled":false},{"id":"c2","title":"Electrical Installation","trade":"Electrical","person":"Sophie L.","date":"Nov 20, 2026","rating":4.9,"review":"Excellent service and communication","photo":"https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop","paid":true,"source":"direct","scheduled":false},{"id":"c3","title":"Handyman Work","trade":"Handyman","person":"Daniel K.","date":"Nov 18, 2026","rating":5,"review":"Reliable, on time and great quality","photo":"https://images.unsplash.com/photo-1504148455328-c376907d081c?w=240&h=240&fit=crop","paid":true,"source":"direct","scheduled":false}];

  const demoRows=(stage:string):any[]=>{
    const moved=(j:any)=>typeof window!=='undefined'&&window.localStorage?.getItem('mpg-demo-completed:'+j.title)==='1';
    const active=rawDemoRows('inProgress');
    if(stage==='inProgress')return active.filter(j=>!moved(j));
    if(stage==='completed')return [...active.filter(moved).map(j=>({...j,scheduled:false,paid:false})),...rawDemoRows(stage)];
    if(stage==='pending')return [...demoInterests.map(j=>({id:j.id,title:j.title,trade:j.trade_required||'Service',person:j.posted_by_name||'Client',source:'explore',location:j.location,date:'',time:getTimeAgo(j.applied_at),photo:j.photos?.[0],scheduled:false})),...rawDemoRows(stage)];
    return rawDemoRows(stage);
  };
  const previewCard = (item:any,stage:string) => {
    const action = (label:string) => { if(Platform.OS==='web') window.alert(label+' — demo preview'); else Alert.alert('Demo job',label+' — demo preview'); };
    if(stage==='pending') return pendingCard(item,action);
    if(stage==='inProgress') return progressCard(item,()=>router.push({pathname:'/job-details' as any,params:{demo:'1',side:'contractor',stage,title:item.title,person:item.person||'',trade:item.trade,location:item.location||'',date:item.date||'',photo:item.photo||'',scheduled:item.scheduled?'1':'0'}}));
    return completedCard(item,()=>router.push({pathname:'/job-details' as any,params:{demo:'1',side:'contractor',stage,title:item.title,person:item.person||'',trade:item.trade,location:item.location||'',date:item.date||'',photo:item.photo||'',scheduled:item.scheduled?'1':'0'}}));
  };
  const sourceFilters = () => <View style={{flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:6,marginBottom:6}}>{['all','direct','explore'].map(source=><TouchableOpacity key={source} onPress={()=>setSourceFilter(source)} style={{backgroundColor:sourceFilter===source?'#FF6A00':'white',borderRadius:14,paddingHorizontal:9,paddingVertical:6,flexDirection:'row',alignItems:'center',gap:4,borderWidth:1,borderColor:sourceFilter===source?'#FF6A00':'#EEEAE5'}}>{source!=='all'&&<Ionicons name={source==='direct'?'person-outline':'search-outline'} size={13} color={sourceFilter===source?'white':source==='direct'?'#853AC8':'#218B32'}/>}<Text style={{fontSize:10,fontWeight:'700',color:sourceFilter===source?'white':source==='direct'?'#853AC8':'#218B32'}}>{source==='all'?'All':source==='direct'?'Direct Requests':'From Explore'}{__DEV__&&previewEnabled&&activeTab==='incoming'?' ('+(demoRows('pending').filter(j=>source==='all'||j.source===source).length)+')':''}</Text></TouchableOpacity>)}</View>;
  const previewList = (stage:string) => __DEV__ && previewEnabled ? <View>{stage==='inProgress'?[false,true].map(s=>{const rows=demoRows(stage).filter(j=>j.scheduled===s);return <View key={String(s)}><Text style={{fontWeight:'800',fontSize:18,marginVertical:9}}>{s?'Scheduled Jobs':'In Progress Jobs'} ({rows.length})</Text>{rows.map(j=><View key={j.id}>{previewCard(j,stage)}</View>)}</View>}):<>{sourceFilters()}{demoRows(stage).filter(j=>sourceFilter==='all'||j.source===sourceFilter).map(j=><View key={j.id}>{previewCard(j,stage)}</View>)}</>}</View> : null;
  const matchesSource = (j:any) => sourceFilter==='all' || sourceFilter===(j.source==='direct' || j.direct_request || (j.participant_1 && !j.job_id) ? 'direct' : 'explore');
  const isScheduledJob = (j:any)=>!!j.scheduled_at&&!j.started_at;
  const orderedProgress = [...inProgressJobs.filter(j=>!isScheduledJob(j)), ...inProgressJobs.filter(isScheduledJob)];
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Dashboard Header with Mode Toggle */}
      <LinearGradient colors={['#F45C08','#FF8A36']} style={{padding:16,paddingBottom:30,minHeight:145,overflow:'hidden'}}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><ExpoImage source={{uri:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 430 150\" preserveAspectRatio=\"none\"><defs><linearGradient id=\"a\" x2=\"1\" y2=\"1\"><stop stop-color=\"#E94A05\"/><stop offset=\".65\" stop-color=\"#FF690D\"/><stop offset=\"1\" stop-color=\"#FF9A36\"/></linearGradient><linearGradient id=\"b\" x2=\"1\" y2=\"1\"><stop stop-color=\"#FFB044\"/><stop offset=\"1\" stop-color=\"#FF620B\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M0 0H430V150H0Z\"/><path fill=\"url(#b)\" d=\"M0 120C78 75 115 141 190 112S324 5 430 8V150H0Z\"/><path fill=\"#FAF6F2\" d=\"M0 137C100 91 153 149 252 148S365 128 430 115V150H0Z\"/></svg>")}} contentFit="fill" style={StyleSheet.absoluteFill}/></View>
        
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Ionicons name="home-outline" size={36} color="white"/>
          <View style={{flex:1}}><Text style={{color:'white',fontSize:22,fontWeight:'800'}}>MiPropertyGuru</Text><Text style={{color:'white',fontSize:12}}>Your home, our experts.</Text></View>
          <TouchableOpacity onPress={()=>router.push('/(tabs)/home')} accessibilityLabel="Notifications"><Ionicons name="notifications-outline" size={25} color="white"/></TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Profile" onPress={()=>router.push('/(tabs)/profile')} style={{width:38,height:38,borderRadius:19,backgroundColor:'white',overflow:'hidden',alignItems:'center',justifyContent:'center'}}>{user?.profile_photo?<ExpoImage source={{uri:user.profile_photo}} contentFit="cover" style={{width:38,height:38,borderRadius:19}}/>:<Text style={{fontWeight:'800',color:'#FF6A00'}}>{(user?.name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'?'}</Text>}</TouchableOpacity>
        </View>
        <View style={{flexDirection:'row',alignSelf:'flex-end',borderRadius:20,borderWidth:1,borderColor:'#FFFFFF88',marginTop:10}}>
          {(['client','contractor'] as const).map(mode=><TouchableOpacity key={mode} onPress={async()=>{if(mode==='contractor'&&user?.role==='client'){router.push('/contractor-register');return;} await switchMode(mode); if(mode==='client') router.replace({pathname:'/(tabs)/posted-jobs',params:{jobTab:activeTab==='incoming'?'pending':activeTab}});}} style={{width:90,paddingVertical:7,alignItems:'center',justifyContent:'center',borderRadius:20,backgroundColor:(mode==='client'?isClientMode:!isClientMode)?'white':'transparent'}}><Text style={{fontWeight:'700',color:(mode==='client'?isClientMode:!isClientMode)?'#F45C08':'white'}}>{mode==='client'?'Client':'Contractor'}</Text></TouchableOpacity>)}
        </View>
      </LinearGradient>
      <View style={{paddingHorizontal:16,paddingTop:16,paddingBottom:4}}>
        <Text style={[styles.dashboardTitle,{fontSize:28,fontWeight:'900',color:'#171717'}]}>Dashboard</Text>
        <Text style={{color:'#6B7280',fontSize:13,marginTop:4}}>{activeTab==='inProgress'?'Manage your active jobs and upcoming appointments.':activeTab==='completed'?'View your finished jobs, earnings, and client reviews.':'Manage your requests and service jobs.'}</Text>
      </View>
      
      <View style={{paddingHorizontal:12,gap:7,paddingVertical:7}}>
        <View style={{flexDirection:'row',gap:7}}>
          <TouchableOpacity onPress={updateLocation} style={{flex:1,backgroundColor:'white',borderRadius:20,padding:10,flexDirection:'row',alignItems:'center',gap:5}}><Ionicons name="location" size={18} color="#FF6A00"/><Text style={{fontSize:12,fontWeight:'700',flex:1}}>{__DEV__&&previewEnabled?'Toronto, ON':currentLocation?'Current location':'Set location'}</Text><Ionicons name="chevron-down" size={15}/></TouchableOpacity>
          <View style={{flex:1,backgroundColor:'white',borderRadius:20,paddingHorizontal:9,flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:9,height:9,borderRadius:5,backgroundColor:isOnline?'#22C55E':'#999'}}/><Text style={{flex:1,fontSize:12,fontWeight:'700'}}>{isOnline?'Online':'Offline'}</Text><Switch value={isOnline} onValueChange={toggleOnlineStatus} trackColor={{false:'#DDD',true:'#FF6A00'}} thumbColor="#FFFFFF" disabled={togglingStatus}/></View>
        </View>
        <View style={{flexDirection:'row',gap:7}}>{[{icon:'star-outline',value:__DEV__&&previewEnabled?'4.9':stats?.rating||'0.0',label:'Your Rating',sub:__DEV__&&previewEnabled?'(127 reviews)': '('+(stats?.review_count||0)+' reviews)'},{icon:'wallet-outline',value:__DEV__&&previewEnabled?'$480':'—',label:'This Week’s Earnings',sub:''}].map(s=><View key={s.label} style={{flex:1,backgroundColor:'#FFF9F2',borderRadius:12,padding:8,flexDirection:'row',alignItems:'center',gap:8}}><Ionicons name={s.icon as any} size={28} color="#FF8A36"/><View style={{flex:1}}><Text style={{fontSize:19,fontWeight:'800'}}>{s.value}</Text><Text style={{fontSize:11,fontWeight:'600'}}>{s.label}</Text>{!!s.sub&&<Text style={{fontSize:11,color:'#555',fontWeight:'400'}}>{s.sub}</Text>}</View></View>)}</View>
      </View>
      <View style={{flexDirection:'row',gap:5,paddingHorizontal:12,paddingVertical:7}}>{(['incoming','inProgress','completed'] as TabType[]).map((tab,i)=><TouchableOpacity key={tab} onPress={()=>{setActiveTab(tab);router.setParams({jobTab:tab});}} style={{flex:1,backgroundColor:activeTab===tab?'#FF6A00':'white',borderRadius:20,paddingVertical:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4}}><Ionicons name={(['time-outline','construct-outline','checkmark'] as const)[i]} size={15} color={activeTab===tab?'white':'#333'}/><Text style={{fontSize:12,fontWeight:'700',color:activeTab===tab?'white':'#333'}}>{['Pending','In Progress','Completed'][i]}</Text></TouchableOpacity>)}</View>
      {activeTab==='incoming'&&<View style={{paddingHorizontal:12,paddingVertical:5}}><Text style={{fontSize:17,fontWeight:'800'}}>{activeTab==='incoming'?'Pending Job Requests ('+(__DEV__&&previewEnabled?demoRows('pending').length:incomingJobs.length)+')':activeTab==='inProgress'?'Active & Scheduled Jobs':'Completed Jobs'}</Text><Text style={{fontSize:11,color:'#555'}}>{activeTab==='incoming'?'New job requests and job applications waiting for your response.':'Manage your service jobs.'}</Text></View>}
      {__DEV__&&<TouchableOpacity onPress={()=>setPreviewEnabled(!previewEnabled)} style={{alignSelf:'flex-end',marginRight:14,marginTop:5}}><Text style={{fontSize:10,color:'#999'}}>{previewEnabled?'Hide demo jobs':'Show demo jobs'}</Text></TouchableOpacity>}
      {activeTab === 'incoming' && (
        <FlatList
          data={isOnline ? incomingJobs.filter(matchesSource) : []}
          ListHeaderComponent={(!__DEV__ || !previewEnabled || (isOnline && incomingJobs.filter(matchesSource).length>0)) ? sourceFilters() : null}
          renderItem={renderIncomingJob}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={() => previewList('pending') || (
            <View style={styles.emptyState}>
              {isOnline ? (
                <>
                  <Ionicons name="hourglass-outline" size={48} color={colors.textSecondary} />
                  <Text style={styles.emptyTitle}>Waiting for jobs...</Text>
                  <Text style={styles.emptySubtitle}>
                    New job alerts will appear here when clients post jobs matching your skills
                  </Text>
                </>
              ) : (
                <>
                  <Ionicons name="cloud-offline-outline" size={48} color={colors.textSecondary} />
                  <Text style={styles.emptyTitle}>You're offline</Text>
                  <Text style={styles.emptySubtitle}>
                    Go online to start receiving job alerts from clients near you
                  </Text>
                </>
              )}
            </View>
          )}
        />
      )}

      {activeTab === 'inProgress' && (
        <FlatList
          data={orderedProgress}
          renderItem={({item,index}) => <View>{(index===0 || isScheduledJob(item)!==isScheduledJob(orderedProgress[index-1])) && <Text style={{fontSize:16,fontWeight:'700',marginBottom:10,marginTop:8,color:'#1A1A1A'}}>{isScheduledJob(item)?'Scheduled Jobs':'In Progress Jobs'} ({orderedProgress.filter(j=>isScheduledJob(j)===isScheduledJob(item)).length})</Text>}{renderInProgressJob({item})}</View>}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />
          }
          ListEmptyComponent={() => previewList('inProgress') || (
            <View style={styles.emptyState}>
              <Ionicons name="construct-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyTitle}>No jobs in progress</Text>
              <Text style={styles.emptySubtitle}>
                Jobs will appear here once both you and the client confirm in Messages
              </Text>
            </View>
          )}
        />
      )}

      {activeTab==='completed'&&(()=>{
        const demo=__DEV__&&previewEnabled&&completedJobs.length===0;
        const all:any[]=demo?demoRows('completed'):completedJobs;
        const filtered=all.filter(j=>[j.title,j.job_title,j.person,j.trade,j.job_trade,j.trade_required,demo?'':getClientName(j)].join(' ').toLowerCase().includes(completedSearch.toLowerCase()));
        return <FlatList data={completedAll?filtered:filtered.slice(0,4)} keyExtractor={j=>j.id} renderItem={({item})=>demo?previewCard(item,'completed'):renderCompletedJob({item})} contentContainerStyle={styles.listContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh}/>} ListHeaderComponent={<View style={{gap:10,marginBottom:10}}><View style={{flexDirection:'row',gap:8}}><View style={{flex:1,flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'white',borderRadius:20,paddingHorizontal:12}}><Ionicons name="search" size={19} color="#555"/><TextInput value={completedSearch} onChangeText={setCompletedSearch} placeholder="Search completed jobs..." style={{flex:1,fontSize:12,paddingVertical:10}}/></View></View><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontSize:18,fontWeight:'800'}}>Completed Jobs ({filtered.length})</Text><TouchableOpacity onPress={()=>setCompletedAll(!completedAll)}><Text style={{color:'#FF6A00',fontWeight:'700'}}>{completedAll?'Show less':'See All →'}</Text></TouchableOpacity></View>{demo&&<Text style={{fontSize:10,color:'#888'}}>DEMO PREVIEW · Sample jobs only</Text>}</View>} ListEmptyComponent={<Text style={{textAlign:'center',padding:20,color:'#777'}}>No matching completed jobs</Text>}/>;
      })()}
      
      {/* Remove Job Confirmation Modal */}
      <Modal
        visible={showRemoveModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowRemoveModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="trash-outline" size={40} color={colors.red} />
            </View>
            <Text style={styles.modalTitle}>Remove This Job?</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to remove this job from your dashboard? You won't see it again.
            </Text>
            {jobToRemove && (
              <View style={styles.modalJobPreview}>
                <Text style={styles.modalJobTitle}>{jobToRemove.title}</Text>
                <View style={styles.modalTradesRow}>
                  {(jobToRemove.trades_required && jobToRemove.trades_required.length > 0 
                    ? jobToRemove.trades_required 
                    : (jobToRemove.trade_required || '').split(',').map((t: string) => t.trim()).filter(Boolean)
                  ).map((trade: string, index: number) => (
                    <Text key={index} style={styles.modalJobTrade}>{getTradeEmoji(trade)} {trade}</Text>
                  ))}
                </View>
              </View>
            )}
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={styles.modalCancelBtn}
                onPress={() => {
                  setShowRemoveModal(false);
                  setJobToRemove(null);
                }}
              >
                <Text style={styles.modalCancelText}>Keep It</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.modalConfirmBtn}
                onPress={confirmRemoveJob}
              >
                <Text style={styles.modalConfirmText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Complete Job Confirmation Modal */}
      <Modal
        visible={showCompleteModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowCompleteModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[styles.modalIconContainer, { backgroundColor: colors.greenLight }]}>
              <Ionicons name="checkmark-circle" size={40} color={colors.green} />
            </View>
            <Text style={styles.modalTitle}>Complete This Job?</Text>
            <Text style={styles.modalMessage}>
              Mark this job as completed? This will move it to your Completed section.
            </Text>
            {jobToComplete && (
              <View style={styles.modalJobPreview}>
                <Text style={styles.modalJobTitle}>{jobToComplete.job_title || 'Job with ' + getClientName(jobToComplete)}</Text>
                <Text style={styles.modalJobTrade}>Client: {getClientName(jobToComplete)}</Text>
              </View>
            )}
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={styles.modalCancelBtn}
                onPress={() => {
                  setShowCompleteModal(false);
                  setJobToComplete(null);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalConfirmBtn, { backgroundColor: colors.green }]}
                onPress={confirmCompleteJob}
              >
                <Text style={styles.modalConfirmText}>Complete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {activeTab==='incoming'&&<View style={{marginHorizontal:12,marginBottom:6,padding:9,backgroundColor:'#FFFFFF',borderRadius:12}}>
        <Text style={{fontWeight:'800',fontSize:13,marginBottom:7}}>Where do requests come from?</Text>
        <View style={{flexDirection:'row',gap:9}}>
          <View style={{flex:1,flexDirection:'row',gap:6}}><Ionicons name="person-outline" size={24} color="#853AC8"/><View style={{flex:1}}><Text style={{fontSize:11,fontWeight:'800',color:'#222'}}>Direct Request</Text><Text style={{fontSize:10,lineHeight:13,color:'#444'}}>A client found you on the map or your profile and sent you a service request directly.</Text></View></View>
          <View style={{width:1,backgroundColor:'#EEEAE5'}}/>
          <View style={{flex:1,flexDirection:'row',gap:6}}><Ionicons name="search-outline" size={24} color="#218B32"/><View style={{flex:1}}><Text style={{fontSize:11,fontWeight:'800',color:'#222'}}>From Explore</Text><Text style={{fontSize:10,lineHeight:13,color:'#444'}}>A job you found in Explore and clicked “Interested” to be considered for.</Text></View></View>
        </View>
      </View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  dashboardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: 64,
  },
  dashboardTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: colors.text,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Tab styles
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
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  tabActiveOrange: {
    backgroundColor: colors.primary,
  },
  tabActiveGreen: {
    backgroundColor: colors.primary,
  },
  tabActiveBlue: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    flexShrink: 0,
  },
  tabTextActiveOrange: {
    color: colors.paper,
  },
  tabTextActiveGreen: {
    color: colors.paper,
  },
  tabTextActiveBlue: {
    color: colors.paper,
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  tabBadgeOrange: {
    backgroundColor: colors.primary,
  },
  tabBadgeGreen: {
    backgroundColor: colors.green,
  },
  tabBadgeBlue: {
    backgroundColor: colors.blue,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.paper,
  },
  tabBadgeTextActive: {
    color: colors.paper,
  },
  listContent: {
    padding: 16,
    paddingBottom: 16,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
  },
  statusOnline: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusOffline: {
    backgroundColor: colors.paper,
    borderWidth: 2,
    borderColor: colors.border,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  dotOnline: {
    backgroundColor: colors.green,
  },
  dotOffline: {
    backgroundColor: colors.textSecondary,
  },
  statusTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  statusSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.paper,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  quickStats: {
    flexDirection: 'row',
    backgroundColor: colors.paper,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    justifyContent: 'space-around',
  },
  quickStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quickStatText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  quickStatLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  jobCard: {
    backgroundColor: colors.paper,
    borderRadius: 18,
    padding: 12,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  jobTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  newIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  newDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22C55E',
  },
  newText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#22C55E',
  },
  jobTime: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  jobTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  tradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  tradeChipOrange: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  tradeChipEmoji: {
    fontSize: 12,
  },
  tradeChipOrangeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  urgentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  urgentChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
  },
  jobDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 13,
    color: '#6B7280',
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  clientAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E0E7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientAvatarText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
  },
  clientName: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
  },
  clientSubtext: {
    fontSize: 12,
    color: colors.green,
    marginTop: 2,
  },
  jobActions: {
    flexDirection: 'row',
    gap: 10,
  },
  declineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  declineBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  respondBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.primary,
    gap: 6,
  },
  respondBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.paper,
  },
  messageBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    gap: 6,
  },
  messageBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  completeBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.green,
    gap: 6,
  },
  completeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.paper,
  },
  viewChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  viewChatBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 20,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: colors.paper,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  modalIconContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.redLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
  },
  modalJobPreview: {
    backgroundColor: colors.background,
    padding: 12,
    borderRadius: 10,
    width: '100%',
    marginBottom: 20,
  },
  modalJobTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  modalTradesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  modalJobTrade: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '500',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.red,
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.paper,
  },
});
