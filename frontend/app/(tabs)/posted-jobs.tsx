import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, StyleSheet, ActivityIndicator, 
  RefreshControl, Alert, Modal, Platform, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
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

export default function PostedJobsScreen() {
  const router = useRouter();
  const { user, isClientMode, switchMode } = useAuth();
  const [jobs, setJobs] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('pending');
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

  const renderCompactJob = (item:any, stage:TabType) => {
    const conv = getJobConversation(item);
    const scheduled = !!conv?.scheduled_at && !conv?.started_at;
    const name = getContractorName(item);
    const photo = item.photos?.[0];
    const trade = item.trade_required || item.trades_required?.join(', ') || 'Service';
    const location = typeof item.location === 'string' ? item.location : item.location?.address || item.location?.city || '';
    const date = stage==='completed' ? conv?.archived_at : stage==='inProgress' ? conv?.scheduled_at || conv?.confirmed_at : item.created_at;
    const details = () => stage==='pending' && !item.direct_request ? router.push('/job/'+item.id as any) : handleOpenChat(item);
    const button = (label:string, action:()=>void, outline=false) => <TouchableOpacity onPress={action} style={{backgroundColor:outline?'#FFF3EB':'#FF6A00',borderRadius:18,paddingHorizontal:10,paddingVertical:7,alignItems:'center'}}><Text style={{fontSize:11,fontWeight:'700',color:outline?'#FF6A00':'white'}}>{label}</Text></TouchableOpacity>;
    return <View style={{backgroundColor:'white',borderRadius:14,padding:10,marginBottom:10,flexDirection:'row',gap:10,shadowColor:'#000',shadowOpacity:.06,shadowRadius:5,elevation:2}}>
      {typeof photo==='string' && photo ? <Image source={{uri:photo}} style={{width:72,height:76,borderRadius:9,backgroundColor:'#F3E9DF'}}/> : <View style={{width:72,height:76,borderRadius:9,backgroundColor:'#FFF0E4',alignItems:'center',justifyContent:'center'}}><Ionicons name={(tradeIcons[trade]||'build') as any} size={28} color="#FF6A00"/></View>}
      <View style={{flex:1,gap:4}}>
        <TouchableOpacity onPress={details}><Text style={{fontSize:15,fontWeight:'800',color:'#171717'}}>{item.title}</Text></TouchableOpacity>
        {!!name && <Text style={{fontSize:12,fontWeight:'600',color:'#333'}}>{name}</Text>}
        <Text style={{fontSize:11,color:'#D95B10'}}>{trade}</Text>
        {!!location && <Text style={{fontSize:11,color:'#555'}}><Ionicons name="location-outline" size={12}/> {location}</Text>}
        {!!date && <Text style={{fontSize:11,color:'#555'}}><Ionicons name="calendar-outline" size={12}/> {stage==='pending'?'Requested: ':stage==='completed'?'Completed: ':''}{stage==='inProgress'&&scheduled?new Date(date).toLocaleString():new Date(date).toLocaleDateString()}</Text>}
        <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:6,marginTop:3}}>
          <Text style={{fontSize:11,fontWeight:'700',color:stage==='inProgress'?(scheduled?'#7544B8':'#258B50'):stage==='pending'?'#D95B10':'#258B50',backgroundColor:stage==='inProgress'?(scheduled?'#F0E8FF':'#E5F5EA'):stage==='pending'?'#FFF0E4':'#E5F5EA',borderRadius:9,padding:5}}>{stage==='pending'?(item.responses?.length?item.responses.length+' Contractors Interested':'Awaiting Response'):stage==='inProgress'?(scheduled?'Scheduled':'In Progress'):'Completed'}</Text>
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
  const demoRows = (stage:string) => [
    {id:'preview-'+stage+'-1',title:'Bathroom renovation',trade:'Plumbing',person:'Michael Chen',source:'direct',location:'Toronto, ON',icon:'water-outline',scheduled:false},
    {id:'preview-'+stage+'-2',title:'Living room painting',trade:'Painting',person:'Daniel Wilson',source:'explore',location:'Liberty Village, Toronto',icon:'color-palette-outline',scheduled:stage==='inProgress'},
    {id:'preview-'+stage+'-3',title:'Kitchen lighting installation',trade:'Electrical',person:'Alex Morgan',source:'direct',location:'Toronto, ON',icon:'flash-outline',scheduled:stage==='inProgress'}
  ];
  const previewCard = (item:any,stage:string) => {
    const action = (label:string) => Alert.alert('Demo job',label+' is a preview only. Real jobs use the live workflow.');
    const btn=(label:string,filled=false)=><TouchableOpacity onPress={()=>action(label)} style={{flex:1,borderWidth:1,borderColor:'#FF6A00',backgroundColor:filled?'#FF6A00':'white',borderRadius:9,paddingVertical:9,alignItems:'center'}}><Text style={{fontSize:12,fontWeight:'700',color:filled?'white':'#FF6A00'}}>{label}</Text></TouchableOpacity>;
    return <View key={item.id} style={{backgroundColor:'white',borderRadius:16,padding:12,marginBottom:10,borderWidth:1,borderColor:'#EEE8E2'}}>
      <View style={{flexDirection:'row',gap:12}}>
        <View style={{width:76,height:84,borderRadius:12,backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'}}><Ionicons name={item.icon as any} size={34} color="#FF6A00"/></View>
        <View style={{flex:1,gap:4}}><Text style={{fontSize:16,fontWeight:'800',color:'#202020'}}>{item.title}</Text>
        <Text style={{fontSize:12,color:'#444'}}>●  {item.person}</Text><Text style={{fontSize:12,color:'#FF6A00',fontWeight:'600'}}>{item.trade}</Text><Text style={{fontSize:12,color:'#6B7280'}}>⌖ {item.location}</Text>
        <Text style={{fontSize:12,color:'#6B7280'}}>{stage==='completed'?'Completed Nov 30, 2026':item.scheduled?'Dec 5, 2026 · 10:00 AM':'Requested today'}</Text></View>
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginVertical:10}}><Text style={{fontSize:11,fontWeight:'700',padding:5,borderRadius:6,backgroundColor:item.source==='direct'?'#F0E8FF':'#E5F5EA',color:item.source==='direct'?'#7544B8':'#258B50'}}>{item.source==='direct'?'Direct Request':'Posted Job'}</Text><Text style={{fontSize:11,fontWeight:'700',padding:5,borderRadius:6,backgroundColor:item.scheduled?'#F0E8FF':'#E5F5EA',color:item.scheduled?'#7544B8':'#258B50'}}>{stage==='completed'?'Completed':stage==='inProgress'?(item.scheduled?'Scheduled':'In Progress'):item.source==='direct'?'Awaiting Response':'3 Contractors Interested'}</Text></View>
      <View style={{flexDirection:'row',gap:8}}>{stage==='pending'?btn('View Details',true):stage==='inProgress'?btn('View Details',true):<>{btn('Invoice')}{btn('Leave a Review',true)}</>}</View>
    </View>;
  };
  const previewList = (stage:string) => __DEV__ && previewEnabled ? <View><Text style={{fontSize:11,color:'#777',marginBottom:8}}>DEMO PREVIEW · Sample jobs only</Text>{demoRows(stage).filter(j=>sourceFilter==='all'||j.source===sourceFilter).map((j,index)=><View key={j.id}>{stage==='inProgress'&&(index===0||j.scheduled&&!demoRows(stage).filter(x=>sourceFilter==='all'||x.source===sourceFilter)[index-1]?.scheduled)&&<Text style={{fontWeight:'800',fontSize:16,marginVertical:8}}>{j.scheduled?'Scheduled Jobs':'Active Jobs'}</Text>}{previewCard(j,stage)}</View>)}</View> : null;
  const matchesSource = (j:any) => sourceFilter==='all' || sourceFilter===(j.direct_request || j.source==='direct' || j.directConversation ? 'direct' : 'explore');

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
      <LinearGradient colors={['#F45C08','#FF8A36']} style={{padding:16,paddingBottom:24,borderBottomLeftRadius:38,borderBottomRightRadius:18}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:14}}>
          <Ionicons name="home-outline" size={34} color="white"/>
          <View style={{flex:1}}><Text style={{color:'white',fontSize:22,fontWeight:'800'}}>MiPropertyGuru</Text><Text style={{color:'white',fontSize:12}}>Your home, our experts.</Text></View>
          <TouchableOpacity accessibilityLabel="Profile" onPress={()=>router.push('/profile')}><Ionicons name="person-circle-outline" size={34} color="white"/></TouchableOpacity>
        </View><View style={{alignItems:'center'}}><ModeToggle /></View>
      </LinearGradient>
      <View style={{paddingHorizontal:16,paddingTop:14,paddingBottom:4}}>
        <Text style={s.title}>My Jobs</Text>
        <Text style={{color:'#6B7280',fontSize:13,marginTop:4}}>Track and manage your service requests.</Text>
      </View>

      {/* Tab Navigation */}
      <View style={s.tabContainer}>
        <TouchableOpacity
          style={[s.tab, activeTab === 'pending' && s.tabActiveOrange]}
          onPress={() => setActiveTab('pending')}
        >
          <Ionicons 
            name="time-outline" 
            size={14} 
            color={activeTab === 'pending' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'pending' && s.tabTextActiveOrange]}>
            Pending
          </Text>
          {pendingJobs.length > 0 && (
            <View style={[s.tabBadge, s.tabBadgeOrange]}>
              <Text style={s.tabBadgeText}>{pendingJobs.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.tab, activeTab === 'inProgress' && s.tabActiveGreen]}
          onPress={() => setActiveTab('inProgress')}
        >
          <Ionicons 
            name="checkmark-circle-outline" 
            size={14} 
            color={activeTab === 'inProgress' ? colors.green : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'inProgress' && s.tabTextActiveGreen]}>
            In Progress
          </Text>
          {inProgressJobs.length > 0 && (
            <View style={[s.tabBadge, s.tabBadgeGreen]}>
              <Text style={s.tabBadgeText}>{inProgressJobs.length}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.tab, activeTab === 'completed' && s.tabActiveBlue]}
          onPress={() => setActiveTab('completed')}
        >
          <Ionicons 
            name="checkmark-done-outline" 
            size={14} 
            color={activeTab === 'completed' ? colors.blue : colors.textSecondary} 
          />
          <Text style={[s.tabText, activeTab === 'completed' && s.tabTextActiveBlue]}>
            Completed
          </Text>
          {completedJobs.length > 0 && (
            <View style={[s.tabBadge, s.tabBadgeBlue]}>
              <Text style={s.tabBadgeText}>{completedJobs.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {__DEV__ && <TouchableOpacity onPress={()=>setPreviewEnabled(!previewEnabled)} style={{alignSelf:'flex-end',marginRight:16,marginTop:5}}><Text style={{fontSize:11,color:'#FF6A00',fontWeight:'700'}}>{previewEnabled?'Hide demo jobs':'Show demo jobs'}</Text></TouchableOpacity>}
      <View style={{flexDirection:'row',gap:7,paddingHorizontal:16,paddingTop:12}}>
        {['all','direct','explore'].map((source)=><TouchableOpacity key={source} onPress={()=>setSourceFilter(source)} style={{flex:1,paddingVertical:9,borderRadius:20,alignItems:'center',backgroundColor:sourceFilter===source?'#FF6A00':source==='direct'?'#F0E8FF':source==='explore'?'#E5F5EA':'#FFFFFF'}}><Text style={{fontSize:11,fontWeight:'700',color:sourceFilter===source?'white':source==='direct'?'#7544B8':source==='explore'?'#258B50':'#333'}}>{source==='all'?'All':source==='direct'?'Direct Requests':'Posted Jobs'}</Text></TouchableOpacity>)}
      </View>
      <View style={{paddingHorizontal:16,paddingVertical:12,gap:5}}>
        <Text style={{fontSize:17,fontWeight:'700',color:'#1A1A1A'}}>{activeTab === 'pending' ? 'Pending Jobs' : activeTab === 'inProgress' ? 'Active & Scheduled Jobs' : 'Completed Jobs'}</Text>
        <Text style={{fontSize:12,color:'#6B7280'}}>{activeTab === 'pending' ? 'Requests waiting for confirmation.' : activeTab === 'inProgress' ? 'Manage confirmed jobs and upcoming appointments.' : 'Review your completed work.'}</Text>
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
          renderItem={({item,index}) => <View>{(index===0 || isScheduledJob(item)!==isScheduledJob(orderedProgress[index-1])) && <Text style={{fontSize:16,fontWeight:'700',marginBottom:10,marginTop:8,color:'#1A1A1A'}}>{isScheduledJob(item)?'Scheduled Jobs':'Active Jobs'} ({orderedProgress.filter(j=>isScheduledJob(j)===isScheduledJob(item)).length})</Text>}{renderInProgressJob({item})}</View>}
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

      <View style={{marginHorizontal:16,marginBottom:10,padding:12,backgroundColor:'#FFFFFF',borderRadius:12}}>
        <Text style={{fontWeight:'700',fontSize:13,marginBottom:5}}>Where do jobs come from?</Text>
        <Text style={{fontSize:12,color:'#7544B8',marginBottom:4}}>Direct Requests — You contact a contractor directly.</Text>
        <Text style={{fontSize:12,color:'#258B50'}}>Posted Jobs — Contractors respond to a job you post.</Text>
      </View>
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
