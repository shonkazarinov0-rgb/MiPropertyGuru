import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator, 
  RefreshControl, Alert, Modal, Platform, Image, ScrollView, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth-context';
import ModeToggle from '../../src/components/ModeToggle';

const colors = {
  primary: '#FF6A00',
  primaryLight: '#FFF3EB',
  background: '#FAF6F2',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  green: '#22C55E',
  greenLight: '#DCFCE7',
  blue: '#3B82F6',
  blueLight: '#DBEAFE',
  red: '#EF4444',
  redLight: '#FEE2E2',
  border: '#E5E7EB',
};

type TabType = 'pending' | 'inProgress' | 'completed';

// Trade icons mapping
const tradeIcons: Record<string, string> = {
  'Electrician': 'flash',
  'Plumber': 'water',
  'Carpenter': 'construct',
  'Painter': 'color-palette',
  'HVAC': 'thermometer',
  'Roofer': 'home',
  'Landscaper': 'leaf',
  'General Contractor': 'build',
  'Handyman': 'hammer',
  'Cleaner': 'sparkles',
  'Fence': 'git-network',
  'Tile/Flooring': 'grid',
};

const SolidTradeIcon = ({trade,size=19}:{trade:string,size?:number}) => {
  const t=trade.toLowerCase();
  const name=t.includes('paint')?'format-paint':t.includes('plumb')?'faucet':t.includes('electr')?'lightning-bolt':t.includes('clean')?'broom':t.includes('carpent')?'hammer':t.includes('hvac')?'fan':'tools';
  return <MaterialCommunityIcons name={name as any} size={size} color="#FF6A00"/>;
};

export default function PostedJobsScreen() {
  const router = useRouter();
  const { user, isClientMode, switchMode } = useAuth();
  const [reviewRating,setReviewRating]=useState(0);
  const [reviewComment,setReviewComment]=useState('');
  const [reviewBusy,setReviewBusy]=useState(false);
  const [demoReviewed,setDemoReviewed]=useState<string[]>([]);
  const [sheet,setSheet] = useState<any>(null);
  const [applicants,setApplicants] = useState<any[]>([]);
  const [applicantLoading,setApplicantLoading] = useState(false);
  const [chatBusy,setChatBusy] = useState(false);
  const [jobs, setJobs] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { jobTab } = useLocalSearchParams<{jobTab?: string}>();
  const requestedTab = jobTab === 'inProgress' || jobTab === 'completed' ? jobTab : 'pending';
  const [activeTab, setActiveTab] = useState<TabType>(requestedTab);
  useEffect(() => { if (jobTab) setActiveTab(requestedTab); }, [jobTab, requestedTab]);
  const [sourceFilter,setSourceFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => { 
    fetchData(); 
  }, []);

  // Auto-refresh when screen comes into focus (e.g., after editing a job)
  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const fetchData = async () => {
    try {
      const [jobsRes, convsRes] = await Promise.all([
        api.get('/jobs/my-posted'),
        api.get('/conversations'),
      ]);
      setJobs(jobsRes.jobs || []);
      setConversations(convsRes.conversations || []);
    } catch (e) { 
      console.error('Error fetching data:', e); 
    } finally { 
      setLoading(false); 
      setRefreshing(false); 
    }
  };

  const onRefresh = useCallback(() => { 
    setRefreshing(true); 
    fetchData(); 
  }, []);

  // Get the conversation associated with a job (if any)
  const getJobConversation = (job: any) => {
    // First try to find by job_id in conversation
    const byJobId = conversations.find(conv => conv.job_id === job.id);
    if (byJobId) return byJobId;
    
    // Second: try by job_title matching
    const byJobTitle = conversations.find(conv => 
      conv.job_title && conv.job_title.toLowerCase() === job.title?.toLowerCase()
    );
    if (byJobTitle) return byJobTitle;
    
    // Third: find by matching client posting and contractor responding
    const byResponses = conversations.find(conv => {
      // The client (job poster) should be one participant
      const clientIsP1 = conv.participant_1 === job.posted_by;
      const clientIsP2 = conv.participant_2 === job.posted_by;
      
      if (!clientIsP1 && !clientIsP2) return false;
      
      // Check if the contractor (other participant) responded to this job
      const contractorId = clientIsP1 ? conv.participant_2 : conv.participant_1;
      const respondedContractorIds = job.responses?.map((r: any) => r.contractor_id) || [];
      
      return respondedContractorIds.includes(contractorId);
    });
    
    return byResponses;
  };

  // Determine job status based on conversation state
  const getJobStatus = (job: any) => {
    const conv = getJobConversation(job);
    if (!conv) {
      // No conversation yet - job is pending
      return 'pending';
    }
    if (conv.job_status === 'archived') {
      return 'completed';
    }
    if (conv.job_status === 'confirmed') {
      return 'inProgress';
    }
    // Has conversation but not confirmed - still pending (negotiating)
    return 'pending';
  };

  // Filter jobs by status
  const pendingJobs = jobs.filter(j => getJobStatus(j) === 'pending');
  const inProgressJobs = jobs.filter(j => getJobStatus(j) === 'inProgress');
  const completedJobs = jobs.filter(j => getJobStatus(j) === 'completed');

  const getJobsForTab = () => {
    switch (activeTab) {
      case 'inProgress': return inProgressJobs;
      case 'completed': return completedJobs;
      default: return pendingJobs;
    }
  };

  const getTimestamp = (dateStr: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const getContractorName = (job: any) => {
    const conv = getJobConversation(job);
    if (!conv) return null;
    // Get the other participant (not the client)
    if (conv.participant_1 === user?.id) {
      return conv.participant_2_name;
    }
    return conv.participant_1_name;
  };

  // Handle moving job back to Pending (reopen for contractors)
  const handleMoveToPending = async (job: any) => {
    const conv = getJobConversation(job);
    if (!conv) {
      console.log('[PostedJobs] No conversation found for job:', job.id);
      return;
    }

    const doReopen = async () => {
      setActionLoading(job.id);
      try {
        await api.post(`/conversations/${conv.id}/reset-to-pending`);
        await fetchData();
        if (Platform.OS === 'web') {
          window.alert('Job reopened! Contractors can now see and respond to this job again.');
        } else {
          Alert.alert('Job Reopened', 'Contractors can now see and respond to this job again.');
        }
      } catch (e: any) {
        const errorMsg = e.message || 'Could not reopen job';
        if (Platform.OS === 'web') {
          window.alert('Error: ' + errorMsg);
        } else {
          Alert.alert('Error', errorMsg);
        }
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('This will cancel the current arrangement and reopen the job for all contractors. Are you sure?')) {
        doReopen();
      }
    } else {
      Alert.alert(
        'Reopen Job',
        'This will cancel the current arrangement and reopen the job for all contractors. Are you sure?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reopen', style: 'destructive', onPress: doReopen }
        ]
      );
    }
  };

  // Handle moving job back to In Progress
  const handleMoveToInProgress = async (job: any) => {
    const conv = getJobConversation(job);
    
    if (!conv) {
      console.log('[PostedJobs] No conversation found for job:', job.id, job.title);
      if (Platform.OS === 'web') {
        window.alert('No conversation found for this job');
      } else {
        Alert.alert('Error', 'No conversation found for this job');
      }
      return;
    }
    
    console.log('[PostedJobs] Reactivating job with conversation:', conv.id);
    
    const doReactivate = async () => {
      setActionLoading(job.id);
      try {
        await api.post(`/conversations/${conv.id}/reset-to-confirmed`);
        await fetchData();
        if (Platform.OS === 'web') {
          window.alert('Job moved back to In Progress!');
        } else {
          Alert.alert('Success', 'Job moved back to In Progress.');
        }
      } catch (e: any) {
        console.error('[PostedJobs] Reactivate error:', e);
        if (Platform.OS === 'web') {
          window.alert('Error: ' + (e.message || 'Could not reactivate job'));
        } else {
          Alert.alert('Error', e.message || 'Could not reactivate job');
        }
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Move this job back to In Progress?')) {
        doReactivate();
      }
    } else {
      Alert.alert(
        'Reactivate Job',
        'Move this job back to In Progress?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reactivate', onPress: doReactivate }
        ]
      );
    }
  };

  // Handle completing a job
  const handleComplete = async (job: any) => {
    const conv = getJobConversation(job);
    if (!conv) {
      console.log('[PostedJobs] No conversation found for job:', job.id);
      return;
    }

    const doComplete = async () => {
      setActionLoading(job.id);
      try {
        await api.post(`/conversations/${conv.id}/archive-job`);
        await fetchData();
        if (Platform.OS === 'web') {
          window.alert('Job marked as completed!');
        } else {
          Alert.alert('Job Completed', 'The job has been marked as completed.');
        }
      } catch (e: any) {
        const errorMsg = e.message || 'Could not complete job';
        if (Platform.OS === 'web') {
          window.alert('Error: ' + errorMsg);
        } else {
          Alert.alert('Error', errorMsg);
        }
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Mark this job as completed?')) {
        doComplete();
      }
    } else {
      Alert.alert(
        'Complete Job',
        'Mark this job as completed?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Complete', onPress: doComplete }
        ]
      );
    }
  };

  // Handle deleting a job
  const handleDelete = async (job: any) => {
    const doDelete = async () => {
      setActionLoading(job.id);
      try {
        await api.delete(`/jobs/${job.id}`);
        setJobs(jobs.filter(j => j.id !== job.id));
        if (Platform.OS === 'web') {
          window.alert('Job has been deleted.');
        } else {
          Alert.alert('Deleted', 'Job has been removed.');
        }
      } catch (e: any) {
        const errorMsg = e.message || 'Could not delete job';
        if (Platform.OS === 'web') {
          window.alert('Error: ' + errorMsg);
        } else {
          Alert.alert('Error', errorMsg);
        }
      } finally {
        setActionLoading(null);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Are you sure you want to delete this job? This cannot be undone.');
      if (confirmed) {
        await doDelete();
      }
    } else {
      Alert.alert(
        'Delete Job',
        'Are you sure you want to delete this job? This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: doDelete }
        ]
      );
    }
  };

  // Open chat with contractor
  const handleOpenChat = (job: any) => {
    const conv = getJobConversation(job);
    if (conv) {
      router.push(`/chat/${conv.id}`);
    }
  };

  const openApplicants = async (job:any, demo=false) => {
    setSheet({job,demo,kind:'applicants'});
    setApplicants([]);
    if(demo){setApplicants(['James Miller','Daniel Martin','Alex Wilson'].map((name,i)=>({id:'demo-'+i,name,contractor_type:job.trade,rating:[4.9,4.8,4.9][i],review_count:[42,28,16][i],experience_years:[8,5,6][i]})));return;}
    setApplicantLoading(true);
    try {
      const rows=await Promise.all((job.responses||[]).map(async (r:any)=>{
        try {const data=await api.get('/contractors/'+r.contractor_id);return {...r,...data.contractor,id:r.contractor_id};}
        catch{return {...r,id:r.contractor_id,name:r.contractor_name};}
      }));
      setApplicants(rows);
    } finally {setApplicantLoading(false);}
  };
  const messageApplicant = async (p:any) => {
    if(sheet?.demo){setSheet({...sheet,kind:'demoProfile',person:p});return;}
    if(chatBusy)return;
    setChatBusy(true);
    try {
      const conv=await api.post('/conversations',{participant_id:p.id,job_id:sheet.job.id});
      if(!conv.id || conv.job_id!==sheet.job.id) throw new Error('A conversation for this job could not be opened.');
      setSheet(null);router.push('/chat/'+conv.id as any);
    } catch(e:any){if(Platform.OS==='web')window.alert(e.message||'Unable to open chat');else Alert.alert('Unable to open chat',e.message);}
    finally{setChatBusy(false);}
  };
  const openReview=(job:any,conv:any,demo=false)=>{
    setReviewRating(0);setReviewComment('');
    setSheet({job,conv,demo,kind:'review'});
  };
  const submitReview=async()=>{
    if(!sheet||!reviewRating||reviewBusy)return;
    if(sheet.demo){setDemoReviewed(prev=>[...prev,sheet.job.id]);setSheet(null);return;}
    const conv=sheet.conv;
    const contractorId=conv?.participant_1===user?.id?conv?.participant_2:conv?.participant_1;
    if(!conv?.id||!contractorId||conv.job_status!=='archived'||conv.hasReview)return;
    setReviewBusy(true);
    try{
      await api.post('/reviews',{contractor_id:contractorId,rating:reviewRating,comment:reviewComment.trim(),conversation_id:conv.id});
      setConversations(prev=>prev.map(x=>x.id===conv.id?{...x,hasReview:true}:x));
      setSheet(null);
      await fetchData();
    }catch(e:any){if(Platform.OS==='web')window.alert(e.message||'Could not submit review');else Alert.alert('Could not submit review',e.message);}
    finally{setReviewBusy(false);}
  };
  const openDemoDetails=(job:any)=>setSheet({job,demo:true,kind:'details'});
  const metadataRow = (icon:React.ReactNode, label:string, kind:'name'|'trade'|'meta'='meta') => <View style={{flexDirection:'row',alignItems:'center',gap:5,minWidth:0}}>
    <View style={{width:23,height:23,alignItems:'center',justifyContent:'center',flexShrink:0}}>{icon}</View>
    <Text numberOfLines={1} style={{flex:1,fontSize:kind==='meta'?11:12,fontWeight:kind==='name'?'700':kind==='trade'?'600':'400',color:kind==='meta'?'#555':'#333'}}>{label}</Text>
  </View>;
  const avatarIcon = (uri?:string) => uri?<Image source={{uri}} style={{width:23,height:23,borderRadius:12}}/>:<Ionicons name="person-circle" size={23} color="#888"/>;
  const jobMetadata = (j:any) => <View style={{gap:1}}>
    {!!j.person&&metadataRow(avatarIcon(j.avatar),j.person,'name')}
    {metadataRow(<SolidTradeIcon trade={j.trade} size={19}/>,j.trade,'trade')}
    {!!j.location&&metadataRow(<Ionicons name="location" size={14} color="#555"/>,j.location)}
    {!!j.date&&metadataRow(<Ionicons name="calendar-outline" size={14} color="#555"/>,j.date)}
  </View>;
  const progressCard = (j:any, action:()=>void) => <View style={{backgroundColor:'white',borderRadius:14,padding:9,marginBottom:9,flexDirection:'row',alignItems:'center',gap:9,shadowColor:'#000',shadowOpacity:.06,shadowRadius:5,elevation:2}}>
    {j.photo?<Image source={{uri:j.photo}} style={{width:68,height:76,borderRadius:9,backgroundColor:'#EEE4DA'}}/>:<View style={{width:68,height:76,borderRadius:9,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><SolidTradeIcon trade={j.trade} size={30}/></View>}
    <View style={{flex:1,minWidth:0,gap:4}}>
      <Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{j.title}</Text>
      {jobMetadata(j)}
    </View>
    <View style={{width:96,gap:4,alignItems:'stretch',alignSelf:'flex-end'}}>
      <View style={{backgroundColor:j.scheduled?'#F1E4FF':'#E5F7DC',borderRadius:15,paddingHorizontal:5,paddingVertical:5,alignItems:'center'}}><Text style={{fontSize:10,fontWeight:'700',color:j.scheduled?'#853AC8':'#218B32'}}>{j.scheduled?'Scheduled':'In Progress'}</Text></View>
      <TouchableOpacity onPress={action} style={{backgroundColor:'#FF6A00',borderRadius:15,paddingVertical:7,alignItems:'center'}}><Text style={{color:'white',fontSize:11,fontWeight:'700'}}>View Details →</Text></TouchableOpacity>
    </View>
  </View>;
  const completedCard = (j:any, details:()=>void, review:()=>void) => <View style={{backgroundColor:'white',borderRadius:15,padding:10,marginBottom:12,flexDirection:'row',alignItems:'center',gap:7,shadowColor:'#000',shadowOpacity:.06,shadowRadius:5,elevation:2}}>
    {j.photo?<Image source={{uri:j.photo}} style={{width:70,height:92,borderRadius:9,backgroundColor:'#EEE4DA'}}/>:<View style={{width:70,height:92,borderRadius:9,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><SolidTradeIcon trade={j.trade} size={30}/></View>}
    <View style={{flex:1,minWidth:0,gap:7}}>
      <Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{j.title}</Text>
      {jobMetadata(j)}
    </View>
    <View style={{width:124,alignItems:'stretch',gap:5,alignSelf:'flex-end'}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4}}><View style={{backgroundColor:j.paid?'#E5F7DC':'#F3F3F3',borderRadius:8,paddingHorizontal:5,paddingVertical:5,justifyContent:'center'}}><Text style={{fontSize:10,fontWeight:'700',color:j.paid?'#218B32':'#666'}}>{j.paid?'✓ Paid':'Payment pending'}</Text></View>
      <TouchableOpacity disabled accessibilityLabel="Invoice — unavailable until payment integration" style={{borderWidth:1,borderColor:'#F5D2BC',borderRadius:8,paddingHorizontal:5,paddingVertical:5,alignItems:'center'}}><Text style={{fontSize:12,fontWeight:'700',color:'#E96A30'}}><Ionicons name="document-text-outline" size={11}/> Invoice</Text></TouchableOpacity>
      </View>
      {!j.reviewed&&<TouchableOpacity onPress={review} style={{backgroundColor:'#FFF1DF',borderRadius:8,paddingHorizontal:4,paddingVertical:7,alignItems:'center'}}><Text numberOfLines={1} adjustsFontSizeToFit style={{fontSize:11,fontWeight:'700',color:'#A34D16'}}><Ionicons name="star" size={12} color="#FF8900"/> Leave a Review</Text></TouchableOpacity>}
    </View>
    <TouchableOpacity onPress={details} accessibilityLabel="View job details"><Ionicons name="chevron-forward" size={15} color="#777"/></TouchableOpacity>
  </View>;
  const renderCompactJob = (item:any, stage:TabType) => {
    const conv = getJobConversation(item);
    const scheduled = !!conv?.scheduled_at && !conv?.started_at;
    const name = getContractorName(item);
    const photo = item.photos?.[0];
    const trade = item.trade_required || item.trades_required?.join(', ') || 'Service';
    const location = typeof item.location === 'string' ? item.location : item.location?.address || item.location?.city || '';
    const date = stage==='completed' ? conv?.archived_at : stage==='inProgress' ? conv?.scheduled_at || conv?.confirmed_at : item.created_at;
    const details = () => stage==='pending' && !item.direct_request ? router.push('/job/'+item.id as any) : conv?.id ? router.push({pathname:'/job-details' as any,params:{cid:conv.id,side:'client',title:item.title,location,trade}}) : handleOpenChat(item);
    if(stage==='completed') return completedCard({title:item.title,trade,person:name,location,photo,date:date?new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'',avatar:conv?.other_participant?.profile_photo,paid:conv?.payment_status==='paid',reviewed:conv?.hasReview},details,()=>openReview({...item,person:name},conv));
    if(stage==='inProgress') return progressCard({title:item.title,trade,person:name,location,photo,scheduled,date:date?new Date(date).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'',avatar:conv?.other_participant?.profile_photo},details);
    const button = (label:string, action:()=>void, outline=false) => <TouchableOpacity onPress={action} style={{backgroundColor:outline?'#FFF3EB':'#FF6A00',borderRadius:18,paddingHorizontal:10,paddingVertical:7,alignItems:'center'}}><Text style={{fontSize:11,fontWeight:'700',color:outline?'#FF6A00':'white'}}>{label}</Text></TouchableOpacity>;
    return <View style={{backgroundColor:'white',borderRadius:14,padding:10,marginBottom:10,flexDirection:'row',gap:10,shadowColor:'#000',shadowOpacity:.06,shadowRadius:5,elevation:2}}>
      {typeof photo==='string' && photo ? <Image source={{uri:photo}} style={{width:72,height:76,borderRadius:9,backgroundColor:'#F3E9DF'}}/> : <View style={{width:72,height:76,borderRadius:9,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><SolidTradeIcon trade={trade} size={30}/></View>}
      <View style={{flex:1,gap:4}}>
        <TouchableOpacity onPress={details}><Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{item.title}</Text></TouchableOpacity>
        {jobMetadata({person:name,avatar:conv?.other_participant?.profile_photo,trade,location,date:date?'Requested: '+new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):''})}
        <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:6,marginTop:3}}>
          <TouchableOpacity disabled={!item.responses?.length} onPress={()=>openApplicants(item)}><Text style={{fontSize:11,fontWeight:'700',color:stage==='inProgress'?(scheduled?'#7544B8':'#258B50'):stage==='pending'?'#D95B10':'#258B50',backgroundColor:stage==='inProgress'?(scheduled?'#F0E8FF':'#E5F5EA'):stage==='pending'?'#FFF0E4':'#E5F5EA',borderRadius:9,padding:5}}>{stage==='pending'?(item.responses?.length?item.responses.length+' Contractors Interested':'Awaiting Response'):stage==='inProgress'?(scheduled?'Scheduled':'In Progress'):'Completed'}</Text></TouchableOpacity>
          {button('View Details ›',details)}
          {stage==='completed' && <View style={{flexDirection:'row',alignItems:'center',gap:6,flexWrap:'wrap'}}>
            <View style={{backgroundColor:'#E5F5EA',borderRadius:9,paddingHorizontal:8,paddingVertical:5}}><Text style={{fontSize:11,fontWeight:'700',color:'#258B50'}}>{conv?.payment_status==='paid'?'✓ Paid':'Payment pending'}</Text></View>
            <TouchableOpacity disabled accessibilityLabel="Invoice — coming soon" style={{borderWidth:1,borderColor:'#FF6A00',borderRadius:12,paddingHorizontal:9,paddingVertical:5}}><Text style={{color:'#FF6A00',fontSize:11,fontWeight:'700'}}>Invoice</Text></TouchableOpacity>
          </View>}
          {stage==='completed' && conv && !conv.hasReview && button('★ Leave a Review',()=>handleOpenChat(item),true)}
        </View>
      </View>
    </View>;
  };
  const renderPendingJob = ({item}:{item:any})=>renderCompactJob(item,'pending');
  const renderInProgressJob = ({item}:{item:any})=>renderCompactJob(item,'inProgress');
  const renderCompletedJob = ({item}:{item:any})=>renderCompactJob(item,'completed');
  const [previewEnabled,setPreviewEnabled] = useState(true);
  const rawDemoRows = (stage:string) => stage==='inProgress' ? [
    {id:'p1',title:'Interior Painting',trade:'Painting',person:'Sarah M.',location:'Toronto, ON',date:'Today, 2:00 PM',scheduled:false,photo:'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop'},
    {id:'p2',title:'Kitchen Plumbing Repair',trade:'Plumbing',person:'David K.',location:'Toronto, ON',date:'Tomorrow, 10:00 AM',scheduled:false,photo:'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop'},
    {id:'p3',title:'Electrical Outlet Installation',trade:'Electrical',person:'Emily R.',location:'Toronto, ON',date:'Dec 5, 11:00 AM',scheduled:true,photo:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop'},
    {id:'p4',title:'Bathroom Renovation',trade:'Renovation',person:'Daniel M.',location:'Toronto, ON',date:'Dec 7, 9:00 AM',scheduled:true,photo:'https://images.unsplash.com/photo-1620626011761-996317b8d101?w=240&h=240&fit=crop'}
  ] : stage==='completed' ? [
    {id:'c1',title:'Interior Painting',trade:'Painting',person:'Louis C.',location:'Toronto, ON',date:'Nov 20, 2026',paid:true,photo:'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop'},
    {id:'c2',title:'Electrical Installation',trade:'Electrical',person:'Daniel M.',location:'Toronto, ON',date:'Nov 15, 2026',paid:true,photo:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop'},
    {id:'c3',title:'Plumbing Repair',trade:'Plumbing',person:'Mark T.',location:'Toronto, ON',date:'Nov 10, 2026',paid:true,photo:'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop'}
  ] : [
    {id:'preview-'+stage+'-1',title:'Interior Painting',trade:'Painting',person:'',source:'explore',location:'Toronto, ON',icon:'color-palette-outline',date:'Nov 28, 2026',scheduled:false,photo:'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=240&h=240&fit=crop'},
    {id:'preview-'+stage+'-2',title:'Electrical Installation',trade:'Electrical',person:'Daniel M.',source:'direct',location:'Toronto, ON',icon:'flash-outline',date:'Nov 27, 2026',scheduled:stage==='inProgress',photo:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=240&h=240&fit=crop'},
    {id:'preview-'+stage+'-3',title:'Plumbing Repair',trade:'Plumbing',person:'',source:'explore',location:'Toronto, ON',icon:'water-outline',date:'Nov 26, 2026',scheduled:stage==='inProgress',photo:'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=240&h=240&fit=crop'}
  ];
  const demoRows=(stage:string):any[]=>{
    const moved=(j:any)=>typeof window!=='undefined'&&window.localStorage?.getItem('mpg-demo-completed:'+j.title)==='1';
    const active=rawDemoRows('inProgress');
    if(stage==='inProgress')return active.filter(j=>!moved(j));
    if(stage==='completed')return [...active.filter(moved).map(j=>({...j,scheduled:false,paid:false})),...rawDemoRows(stage)];
    return rawDemoRows(stage);
  };
  const previewCard = (item:any,stage:string) => {
    const action = () => openDemoDetails(item);
    if(stage==='completed') return completedCard({...item,reviewed:demoReviewed.includes(item.id)},()=>router.push({pathname:'/job-details' as any,params:{demo:'1',side:'client',stage,title:item.title,person:item.person||'',trade:item.trade,location:item.location||'',date:item.date||'',photo:item.photo||'',scheduled:item.scheduled?'1':'0'}}),()=>openReview(item,null,true));
    if(stage==='inProgress') return progressCard(item,()=>router.push({pathname:'/job-details' as any,params:{demo:'1',side:'client',stage,title:item.title,person:item.person||'',trade:item.trade,location:item.location||'',date:item.date||'',photo:item.photo||'',scheduled:item.scheduled?'1':'0'}}));
    const status=stage==='pending'?(item.source==='direct'?'Awaiting Response':'3 Contractors Interested'):stage==='inProgress'?(item.scheduled?'Scheduled':'In Progress'):'Completed';
    return <View key={item.id} style={{backgroundColor:'white',borderRadius:15,padding:10,marginBottom:10,borderWidth:1,borderColor:'#F1EDE9',shadowColor:'#000',shadowOpacity:.05,shadowRadius:5,elevation:2}}>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
        <Image source={{uri:item.photo}} style={{width:88,height:88,borderRadius:9,backgroundColor:'#EDE2D5'}}/>
        <View style={{flex:1,gap:5}}><Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{item.title}</Text>
          {jobMetadata({...item,date:'Requested: '+item.date})}
        </View><TouchableOpacity onPress={action}><Ionicons name="chevron-forward" size={22} color="#222"/></TouchableOpacity>
      </View>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,marginTop:8,marginLeft:stage==='pending'?96:0}}>
        <TouchableOpacity disabled={item.source==='direct'} onPress={()=>openApplicants(item,true)}><Text style={{fontSize:10,fontWeight:'700',paddingHorizontal:7,paddingVertical:6,borderRadius:15,backgroundColor:stage==='pending'?'#FFF0DF':item.scheduled?'#F0E8FF':'#E5F5EA',color:stage==='pending'?'#9A4D20':item.scheduled?'#7544B8':'#258B50'}}><Ionicons name={item.source==='direct'?'time-outline':'people'} size={13} color="#FF6A00"/> {status}</Text></TouchableOpacity>
        <TouchableOpacity onPress={action} style={{backgroundColor:'#FF6A00',borderRadius:18,paddingHorizontal:11,paddingVertical:8}}><Text style={{fontSize:11,fontWeight:'700',color:'white'}}>{stage==='completed'?'Leave a Review':'View Details'}</Text></TouchableOpacity>
      </View>
    </View>;
  };
  const previewList = (stage:string) => __DEV__ && previewEnabled ? <View><Text style={{fontSize:11,color:'#777',marginBottom:8}}>DEMO PREVIEW · Sample jobs only</Text>{demoRows(stage).map((j,index)=><View key={j.id}>{stage==='inProgress'&&(index===0||j.scheduled&&!demoRows(stage)[index-1]?.scheduled)&&<Text style={{fontWeight:'800',fontSize:18,marginVertical:9}}>{(j.scheduled?'Scheduled Jobs':'In Progress Jobs')+' ('+demoRows(stage).filter(x=>!!x.scheduled===!!j.scheduled).length+')'}</Text>}{previewCard(j,stage)}</View>)}</View> : null;
  const matchesSource = (j:any) => true || sourceFilter===(j.direct_request || j.source==='direct' || j.directConversation ? 'direct' : 'explore');

  const isScheduledJob = (j:any)=>{const a=getJobConversation(j);return !!a?.scheduled_at&&!a?.started_at;};
  const orderedProgress = [...inProgressJobs.filter(j=>!isScheduledJob(j)), ...inProgressJobs.filter(isScheduledJob)].filter(matchesSource);
  if (loading) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <LinearGradient colors={['#F45C08','#FF8A36']} style={{padding:16,paddingBottom:30,minHeight:145,overflow:'hidden'}}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><ExpoImage source={{uri:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 430 150\" preserveAspectRatio=\"none\"><defs><linearGradient id=\"a\" x2=\"1\" y2=\"1\"><stop stop-color=\"#E94A05\"/><stop offset=\".65\" stop-color=\"#FF690D\"/><stop offset=\"1\" stop-color=\"#FF9A36\"/></linearGradient><linearGradient id=\"b\" x2=\"1\" y2=\"1\"><stop stop-color=\"#FFB044\"/><stop offset=\"1\" stop-color=\"#FF620B\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M0 0H430V150H0Z\"/><path fill=\"url(#b)\" d=\"M0 120C78 75 115 141 190 112S324 5 430 8V150H0Z\"/><path fill=\"#FAF6F2\" d=\"M0 137C100 91 153 149 252 148S365 128 430 115V150H0Z\"/></svg>")}} contentFit="fill" style={StyleSheet.absoluteFill}/></View>
        
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Ionicons name="home-outline" size={36} color="white"/>
          <View style={{flex:1}}><Text style={{color:'white',fontSize:22,fontWeight:'800'}}>MiPropertyGuru</Text><Text style={{color:'white',fontSize:12}}>Your home, our experts.</Text></View>
          <TouchableOpacity onPress={()=>router.push('/(tabs)/home')} accessibilityLabel="Notifications"><Ionicons name="notifications-outline" size={25} color="white"/></TouchableOpacity>
          <TouchableOpacity accessibilityLabel="Profile" onPress={()=>router.push('/(tabs)/profile')} style={{width:38,height:38,borderRadius:19,backgroundColor:'white',overflow:'hidden',alignItems:'center',justifyContent:'center'}}>{user?.profile_photo?<ExpoImage source={{uri:user.profile_photo}} contentFit="cover" style={{width:38,height:38,borderRadius:19}}/>:<Text style={{fontWeight:'800',color:'#FF6A00'}}>{(user?.name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'?'}</Text>}</TouchableOpacity>
        </View>
        <View style={{flexDirection:'row',alignSelf:'flex-end',borderRadius:20,borderWidth:1,borderColor:'#FFFFFF88',marginTop:10}}>
          {(['client','contractor'] as const).map(mode=><TouchableOpacity key={mode} onPress={async()=>{if(mode==='contractor'&&user?.role==='client'){router.push('/contractor-register');return;} await switchMode(mode); if(mode==='contractor') router.replace({pathname:'/(tabs)/dashboard',params:{jobTab:activeTab==='pending'?'incoming':activeTab}});}} style={{width:90,paddingVertical:7,alignItems:'center',justifyContent:'center',borderRadius:20,backgroundColor:(mode==='client'?isClientMode:!isClientMode)?'white':'transparent'}}><Text style={{fontWeight:'700',color:(mode==='client'?isClientMode:!isClientMode)?'#F45C08':'white'}}>{mode==='client'?'Client':'Contractor'}</Text></TouchableOpacity>)}
        </View>
      </LinearGradient>
      <View style={{paddingHorizontal:16,paddingTop:16,paddingBottom:4}}>
        <Text style={[s.title,{fontSize:28,fontWeight:'900',color:'#171717'}]}>My Jobs</Text>
        <Text style={{color:'#6B7280',fontSize:13,marginTop:4}}>Track and manage your service requests.</Text>
      </View>

      <View style={{flexDirection:'row',gap:5,paddingHorizontal:12,paddingTop:20,paddingBottom:14}}>
        {(['pending','inProgress','completed'] as TabType[]).map((tab,index)=><TouchableOpacity key={tab} onPress={()=>{setActiveTab(tab);router.setParams({jobTab:tab});}} style={{flex:1,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:4,borderRadius:22,paddingVertical:12,backgroundColor:activeTab===tab?'#FF6A00':'#F2F2F2'}}><Ionicons name={(['time-outline','construct-outline','checkmark'] as const)[index]} size={15} color={activeTab===tab?'white':'#222'}/><Text style={{fontSize:12,fontWeight:'700',color:activeTab===tab?'white':'#222'}}>{['Pending','In Progress','Completed'][index]} ({(__DEV__&&previewEnabled?[3,4,3]:[pendingJobs.length,inProgressJobs.length,completedJobs.length])[index]})</Text></TouchableOpacity>)}
      </View>
      {/* Job Lists */}
      {activeTab === 'pending' && (
        <FlatList
          data={pendingJobs.filter(matchesSource)}
          renderItem={renderPendingJob}
          keyExtractor={item => item.id}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={() => previewList('pending') || (
            <View style={s.emptyState}>
              <Ionicons name="briefcase-outline" size={48} color={colors.textSecondary} />
              <Text style={s.emptyTitle}>No pending jobs</Text>
              <Text style={s.emptySubtitle}>
                Post a job to get started and find contractors
              </Text>
            </View>
          )}
        />
      )}

      {activeTab === 'inProgress' && (
        <FlatList
          data={orderedProgress.filter(matchesSource)}
          renderItem={({item,index}) => <View>{(index===0 || isScheduledJob(item)!==isScheduledJob(orderedProgress[index-1])) && <Text style={{fontSize:18,fontWeight:'800',marginVertical:9,color:'#1A1A1A'}}>{isScheduledJob(item)?'Scheduled Jobs':'In Progress Jobs'} ({orderedProgress.filter(j=>isScheduledJob(j)===isScheduledJob(item)).length})</Text>}{renderInProgressJob({item})}</View>}
          keyExtractor={item => item.id}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />
          }
          ListEmptyComponent={() => previewList('inProgress') || (
            <View style={s.emptyState}>
              <Ionicons name="construct-outline" size={48} color={colors.textSecondary} />
              <Text style={s.emptyTitle}>No jobs in progress</Text>
              <Text style={s.emptySubtitle}>
                Jobs will appear here once you and a contractor both confirm in Messages
              </Text>
            </View>
          )}
        />
      )}

      {activeTab === 'completed' && (
        <FlatList
          data={completedJobs.filter(matchesSource)}
          renderItem={renderCompletedJob}
          keyExtractor={item => item.id}
          contentContainerStyle={s.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} />
          }
          ListEmptyComponent={() => previewList('completed') || (
            <View style={s.emptyState}>
              <Ionicons name="trophy-outline" size={48} color={colors.textSecondary} />
              <Text style={s.emptyTitle}>No completed jobs</Text>
              <Text style={s.emptySubtitle}>
                Completed jobs will appear here
              </Text>
            </View>
          )}
        />
      )}

      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={()=>setSheet(null)}>
        <View style={{flex:1,backgroundColor:'#0007',justifyContent:'flex-end'}}>
          <TouchableOpacity style={{flex:1}} onPress={()=>setSheet(null)} accessibilityLabel="Close"/>
          <View style={{backgroundColor:'#FAF6F2',borderTopLeftRadius:26,borderTopRightRadius:26,padding:18,maxHeight:'88%',minHeight:260}}>
            <View style={{width:38,height:4,borderRadius:3,backgroundColor:'#D8CCC2',alignSelf:'center',marginBottom:15}}/>
            <View style={{flexDirection:'row',alignItems:'center',marginBottom:14}}>
              <View style={{flex:1}}><Text style={{fontSize:21,fontWeight:'800',color:'#171717'}}>{sheet?.kind==='applicants'?'Interested Contractors ('+(sheet.demo?3:sheet.job.responses?.length||0)+')':sheet?.kind==='demoProfile'?sheet.person.name:sheet?.kind==='review'?'Leave a Review':'Your Posted Job'}</Text><Text style={{color:'#777',marginTop:4}}>{sheet?.job.title}{sheet?.demo?' · Demo preview':''}</Text></View>
              <TouchableOpacity onPress={()=>setSheet(null)}><Ionicons name="close-circle" size={29} color="#777"/></TouchableOpacity>
            </View>
            <ScrollView style={{flexGrow:0}} contentContainerStyle={{paddingBottom:24,gap:12}}>
              {sheet?.kind==='applicants'&&(applicantLoading?<ActivityIndicator color="#FF6A00"/>:applicants.map(p=><View key={p.id} style={{backgroundColor:'white',borderRadius:16,padding:14,borderWidth:1,borderColor:'#EEE4DA',gap:12}}>
                <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
                  {p.profile_photo?<Image source={{uri:p.profile_photo}} style={{width:54,height:54,borderRadius:27}}/>:<View style={{width:54,height:54,borderRadius:27,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><Ionicons name="person" size={25} color="#FF6A00"/></View>}
                  <View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'800'}}>{p.name||'Contractor'}</Text><Text style={{color:'#666'}}>{p.contractor_type||'Professional'}</Text><Text style={{color:'#555',marginTop:4}}>{p.rating!=null?'★ '+p.rating+' ('+(p.review_count||0)+' reviews)':'Rating unavailable'}{p.experience_years!=null?' · '+p.experience_years+' years':''}</Text></View>
                </View>
                <View style={{flexDirection:'row',gap:9}}>
                  <TouchableOpacity style={{flex:1,borderWidth:1,borderColor:'#E8D8CA',borderRadius:12,padding:12,alignItems:'center'}} onPress={()=>{if(sheet.demo){setSheet({...sheet,kind:'demoProfile',person:p});return;}setSheet(null);router.push('/contractor/'+p.id as any);}}><Text style={{fontWeight:'700',color:'#333'}}>View Profile</Text></TouchableOpacity>
                  <TouchableOpacity disabled={chatBusy} style={{flex:1,backgroundColor:'#FF6A00',borderRadius:12,padding:12,alignItems:'center'}} onPress={()=>messageApplicant(p)}><Text style={{fontWeight:'700',color:'white'}}>Message</Text></TouchableOpacity>
                </View>
              </View>))}
              {sheet?.kind==='review'&&<View style={{backgroundColor:'white',borderRadius:18,padding:18,gap:16}}>
                <View style={{alignItems:'center',gap:7}}><View style={{width:58,height:58,borderRadius:29,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><Ionicons name="person" size={28} color="#FF6A00"/></View><Text style={{fontSize:19,fontWeight:'800'}}>{sheet.job.person||'Your contractor'}</Text><Text style={{color:'#666'}}>How was your experience?</Text></View>
                <View style={{flexDirection:'row',justifyContent:'center',gap:10}}>{[1,2,3,4,5].map(n=><TouchableOpacity key={n} accessibilityLabel={n+' stars'} onPress={()=>setReviewRating(n)}><Ionicons name={n<=reviewRating?'star':'star-outline'} size={35} color="#FF8900"/></TouchableOpacity>)}</View>
                <Text style={{textAlign:'center',color:'#777'}}>{['Select a rating','Poor','Fair','Good','Very good','Excellent'][reviewRating]}</Text>
                <Text style={{fontWeight:'700'}}>Your review (optional)</Text>
                <TextInput multiline value={reviewComment} onChangeText={setReviewComment} placeholder="Share your experience with this contractor..." placeholderTextColor="#999" maxLength={1000} style={{minHeight:110,textAlignVertical:'top',borderWidth:1,borderColor:'#E8D8CA',borderRadius:12,padding:12,color:'#222'}}/>
                <TouchableOpacity disabled={!reviewRating||reviewBusy} onPress={submitReview} style={{backgroundColor:reviewRating?'#FF6A00':'#D6D0CB',borderRadius:13,padding:15,alignItems:'center'}}><Text style={{color:'white',fontWeight:'800'}}>{reviewBusy?'Submitting...':'Submit Review'}</Text></TouchableOpacity>
                {sheet.demo&&<Text style={{color:'#777',fontSize:12,textAlign:'center'}}>Demo only — no public review will be posted.</Text>}
              </View>}
              {sheet?.kind==='details'&&<View style={{backgroundColor:'white',padding:16,borderRadius:16,gap:12}}><Image source={{uri:sheet.job.photo}} style={{height:180,width:'100%',borderRadius:12}}/><Text style={{fontSize:20,fontWeight:'800'}}>{sheet.job.title}</Text>{jobMetadata(sheet.job)}<Text style={{fontWeight:'700'}}>Job description</Text><Text style={{color:'#666'}}>Sample {sheet.job.trade.toLowerCase()} service request. This is a demonstration job.</Text>{sheet.job.source==='explore'&&<TouchableOpacity onPress={()=>openApplicants(sheet.job,true)} style={{backgroundColor:'#FF6A00',padding:14,borderRadius:12,alignItems:'center'}}><Text style={{color:'white',fontWeight:'700'}}>View 3 Interested Contractors</Text></TouchableOpacity>}</View>}
              {sheet?.kind==='demoProfile'&&<View style={{backgroundColor:'white',padding:18,borderRadius:16,gap:12}}><Text style={{fontSize:18,fontWeight:'800'}}>{sheet.person.name}</Text><Text>{sheet.person.contractor_type} · {sheet.person.experience_years} years of experience</Text><Text>★ {sheet.person.rating} ({sheet.person.review_count} reviews)</Text><Text style={{color:'#777'}}>Sample profile only. Real profiles and messaging require registered contractors.</Text><TouchableOpacity onPress={()=>setSheet({...sheet,kind:'applicants'})}><Text style={{color:'#FF6A00',fontWeight:'700'}}>Back to interested contractors</Text></TouchableOpacity></View>}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {__DEV__ && <TouchableOpacity onPress={()=>setPreviewEnabled(!previewEnabled)} style={{alignSelf:'center',padding:6}}><Text style={{fontSize:10,color:'#999'}}>{previewEnabled?'Hide demo jobs':'Show demo jobs'}</Text></TouchableOpacity>}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    paddingHorizontal: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    gap: 4,
  },
  tabActiveOrange: {
    backgroundColor: '#FF6A00',
  },
  tabActiveGreen: {
    backgroundColor: '#FF6A00',
  },
  tabActiveBlue: {
    backgroundColor: '#FF6A00',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActiveOrange: {
    color: '#FFFFFF',
  },
  tabTextActiveGreen: {
    color: '#FFFFFF',
  },
  tabTextActiveBlue: {
    color: '#FFFFFF',
  },
  tabBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 18,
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
  listContent: {
    padding: 16,
    paddingBottom: 16,
  },
  // Job card
  jobCard: {
    backgroundColor: colors.paper,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  jobHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  tradeIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  jobInfo: {
    flex: 1,
  },
  jobTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  jobTrade: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  contractorName: {
    fontSize: 13,
    color: colors.green,
    fontWeight: '500',
  },
  jobDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  jobMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  locationText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  jobFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  timeText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  responseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  responseText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.green,
  },
  // Badges
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pendingBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  inProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  inProgressBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  completedBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.blue,
  },
  // Action row
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    gap: 6,
  },
  editBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.redLight,
    gap: 6,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.red,
  },
  messageBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.blue,
    gap: 6,
  },
  completeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.paper,
  },
  viewChatBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
    gap: 6,
  },
  viewChatBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  reactivateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.greenLight,
    gap: 6,
  },
  reactivateBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.green,
  },
  reopenLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    gap: 4,
  },
  reopenLinkText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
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
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  // Floating button
  floatingPostBtn: {
    position: 'absolute',
    bottom: 70,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 100,
  },
  // Negotiable badge styles
  negotiableBadge: {
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
  },
  negotiableBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
  },
  fixedBadge: {
    backgroundColor: '#DBEAFE',
  },
  fixedBadgeText: {
    color: '#3B82F6',
  },
});
