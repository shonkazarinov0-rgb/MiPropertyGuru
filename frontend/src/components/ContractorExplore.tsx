import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Image, Switch, Alert, Modal, RefreshControl, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import Slider from '@react-native-community/slider';
import * as Location from 'expo-location';
import { api } from '../api';
import { useAuth } from '../auth-context';

const orange = '#F46B18';
const demoPeople = ['James Miller · Electrician', 'Michael Wilson · Handyman / Plumber', 'Sarah Johnson · Client'];
function tradeNames(job:any):string[] {
  const values=Array.isArray(job.trades_required)&&job.trades_required.length?job.trades_required:[job.trade_required];
  return values.flatMap((v:any)=>typeof v==='string'?v.split(',').map(t=>t.trim()).filter(Boolean):[]);
}
function TradeSymbol({trade,size=17}:{trade:string;size?:number}) {
  const t=trade.toLowerCase();
  const name=t.includes('paint')?'format-paint':t.includes('plumb')?'faucet':t.includes('electr')?'lightning-bolt':t.includes('drywall')?'wall':t.includes('roof')?'home-roof':t.includes('hvac')||t.includes('heating')?'hvac':t.includes('landscap')?'leaf':t.includes('floor')||t.includes('tile')?'floor-plan':t.includes('clean')?'broom':t.includes('carpent')?'hammer':t.includes('renov')?'tools':'hammer';
  return <MaterialCommunityIcons name={name} size={size} color="#FF6A00"/>;
}
const demoJobs = [
  ['Bathroom Renovation','Liberty Village',1.2,'construct-outline'],
  ['Interior Painting – 2 Rooms','King West',2.4,'color-palette-outline'],
  ['Kitchen Plumbing Repair','Queen West',3.1,'water-outline'],
  ['Electrical Outlet Installation','Downtown Toronto',4.5,'flash-outline'],
  ['Drywall Repair','Parkdale',5.8,'hammer-outline'],
].map((j,i)=>({id:'demo-'+i,title:j[0],location:j[1],distance_km:j[2],icon:j[3],trade_required:['Renovation','Painting','Plumbing','Electrical','Drywall'][i],created_at:new Date(Date.now()-(i+1)*3600000).toISOString(),posted_by_name:'Sarah Johnson',description:'Sample job for local design testing only.'}));
const localDemo = __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname);
function distance(a:any,b:any) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(a.lng) || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return null;
  const rad=Math.PI/180, x=(b.lat-a.lat)*rad, y=(b.lng-a.lng)*rad;
  const h=Math.sin(x/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(y/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
function age(value:string) {
  const m=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000));
  if (!Number.isFinite(m)) return 'Recently posted';
  return m<60 ? (m<1?'Posted just now':'Posted '+m+' min ago') : m<1440 ? 'Posted '+Math.floor(m/60)+(Math.floor(m/60)===1?' hr ago':' hrs ago') : 'Posted '+Math.floor(m/1440)+(Math.floor(m/1440)===1?' day ago':' days ago');
}
export default function ContractorExplore({locationName,userLoc,onNotification,notificationsEnabled}:{locationName:string;userLoc:any;onNotification:()=>void;notificationsEnabled:boolean}) {
  const router=useRouter();
  const {user,refreshUser,switchMode}=useAuth();
  const [jobs,setJobs]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  const [sort,setSort]=useState<'nearby'|'newest'>('nearby');
  const [radius,setRadius]=useState(10);
  const [menu,setMenu]=useState(false);
  const [demo,setDemo]=useState(false);
  const [preview,setPreview]=useState<any>(null);
  const [sending,setSending]=useState(false);
  const [interestError,setInterestError]=useState('');
  const [sent,setSent]=useState<string[]>([]);
  const [demoSent,setDemoSent]=useState<string[]>([]);
  useFocusEffect(useCallback(()=>{if(localDemo){try{setDemoSent(JSON.parse(window.localStorage.getItem('mpg-demo-interests')||'[]').map((j:any)=>j.id));}catch{setDemoSent([]);}}},[]));
  const interested=!!preview&&((demo?demoSent:sent).includes(preview.id)||(!demo&&preview.responses?.some((r:any)=>r.contractor_id===user?.id)));
  const sendInterest=async()=>{if(!preview||sending||interested)return;const id=preview.id;setSending(true);setInterestError('');try{if(demo){const rows=JSON.parse(window.localStorage.getItem('mpg-demo-interests')||'[]');if(!rows.some((j:any)=>j.id===id))window.localStorage.setItem('mpg-demo-interests',JSON.stringify([...rows,{...preview,applied_at:new Date().toISOString()}]));setDemoSent(old=>old.includes(id)?old:[...old,id]);}else{await api.post('/jobs/'+id+'/respond',{});setSent(old=>old.includes(id)?old:[...old,id]);}}catch(e:any){setInterestError(e?.message||'Could not send interest. Try again.');}finally{setSending(false);}};
  const [demoOnline,setDemoOnline]=useState(true);
  const [demoPerson,setDemoPerson]=useState(0);
  const [gps,setGps]=useState<any>(null);
  const [gpsName,setGpsName]=useState('');
  const load=useCallback(async()=>{setLoading(true);setError(false);try{const res=await api.get('/jobs/available');setJobs(res.jobs||[]);}catch{setError(true);}finally{setLoading(false);}},[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));
  const locate=async()=>{try{const p=await Location.requestForegroundPermissionsAsync();if(p.status!=='granted')throw Error();const l=await Location.getCurrentPositionAsync({});const c={lat:l.coords.latitude,lng:l.coords.longitude};setGps(c);setGpsName('Current location');try{const [a]=await Location.reverseGeocodeAsync(l.coords);if(a)setGpsName([a.district,a.city,a.region].filter(Boolean).join(', ')||'Current location');}catch{}return c;}catch{Alert.alert('Location unavailable','Enable location permission and try again.');return null;}};
  const toggle=async(next:boolean)=>{if(demo){setDemoOnline(next);return;}if(busy)return;setBusy(true);try{const c=next?await locate():null;if(next&&!c)return;await api.put('/contractors/online-status',{is_online:next,current_lat:c?.lat,current_lng:c?.lng});await refreshUser();}catch{Alert.alert('Could not update status','Please try again.');}finally{setBusy(false);}};
  const origin=gps || (locationName==='New York'?null:userLoc) || user?.current_location;
  const maxRadius=200;
  const effectiveRadius=Math.min(radius,maxRadius);
  const visible=(demo?demoJobs:jobs).filter((j:any)=>demo?!demoSent.includes(j.id):!sent.includes(j.id)&&!j.responses?.some((r:any)=>r.contractor_id===user?.id)).map((j:any)=>({...j,km:demo?j.distance_km:distance(origin,j.location) ?? (typeof j.distance_km==='number'?j.distance_km:null)})).filter(j=>j.km===null||j.km<=effectiveRadius).sort((a,b)=>sort==='newest'?Date.parse(b.created_at)-Date.parse(a.created_at):(a.km??Infinity)-(b.km??Infinity));
  const online=demo?demoOnline:!!user?.is_online;
  const locationText=demo?'Liberty Village, Toronto, ON':gpsName || (locationName==='New York'?'Set your location':locationName);
  return <SafeAreaView style={s.page} edges={['top']}>
    <ScrollView refreshControl={<RefreshControl refreshing={loading&&!demo} onRefresh={load} tintColor={orange}/>} contentContainerStyle={{paddingBottom:24}}>
      <LinearGradient colors={['#F45C08','#FF8A36']} style={s.header}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><ExpoImage source={{uri:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 430 150\" preserveAspectRatio=\"none\"><defs><linearGradient id=\"a\" x2=\"1\" y2=\"1\"><stop stop-color=\"#E94A05\"/><stop offset=\".65\" stop-color=\"#FF690D\"/><stop offset=\"1\" stop-color=\"#FF9A36\"/></linearGradient><linearGradient id=\"b\" x2=\"1\" y2=\"1\"><stop stop-color=\"#FFB044\"/><stop offset=\"1\" stop-color=\"#FF620B\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M0 0H430V150H0Z\"/><path fill=\"url(#b)\" d=\"M0 120C78 75 115 141 190 112S324 5 430 8V150H0Z\"/><path fill=\"#FAF6F2\" d=\"M0 137C100 91 153 149 252 148S365 128 430 115V150H0Z\"/></svg>")}} contentFit="fill" style={StyleSheet.absoluteFill}/></View>
        <View style={s.row}><Ionicons name="home-outline" size={36} color="white"/><View style={{flex:1}}><Text style={s.brand}>MiPropertyGuru</Text><Text style={s.tag}>Your home, our experts.</Text></View>
        <TouchableOpacity onPress={onNotification} accessibilityLabel="Notifications"><Ionicons name={notificationsEnabled?'notifications':'notifications-outline'} size={25} color="white"/></TouchableOpacity>
        <TouchableOpacity onPress={()=>router.push('/(tabs)/profile')} style={s.avatar}>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={s.avatar}/>:<Text style={{fontWeight:'800',color:'#FF6A00'}}>{(user?.name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'?'}</Text>}</TouchableOpacity></View>
        <View style={s.mode}><TouchableOpacity style={s.modeItem} onPress={()=>switchMode('client')}><Text style={s.modeText}>Client</Text></TouchableOpacity><View style={[s.modeItem,{backgroundColor:'white'}]}><Text style={{color:orange,fontWeight:'700'}}>Contractor</Text></View></View>
      </LinearGradient>
      <View style={s.body}>
        <Text style={[s.heading,{fontSize:28,fontWeight:'900',color:'#171717'}]}>Explore Jobs</Text><Text style={s.sub}>Find job requests that match your skills in your area.</Text>
        <View style={s.locationRow}><TouchableOpacity style={s.location} onPress={()=>{if(!demo)void locate();}}><Ionicons name="location-outline" size={19} color={orange}/><Text numberOfLines={1} style={{flex:1,fontSize:13,fontWeight:'600'}}>{locationText}</Text><Ionicons name="chevron-down" size={14} color="#777"/></TouchableOpacity><View style={s.online}><View style={[s.dot,{backgroundColor:online?'#22C55E':'#999'}]}/><Text style={{fontSize:12,fontWeight:'600'}}>{online?'Online':'Offline'}</Text><Switch value={online} disabled={busy} onValueChange={toggle} trackColor={{false:'#D1D5DB',true:orange}} thumbColor="white" style={{transform:[{scale:0.8}]}}/></View></View>
        <View style={s.filters}>{(['nearby','newest'] as const).map(v=><TouchableOpacity key={v} onPress={()=>setSort(v)} style={[s.filter,sort===v&&s.selected]}><Text style={{fontWeight:'600',color:sort===v?'white':'#333'}}>{v==='nearby'?'Nearby':'Newest'}</Text></TouchableOpacity>)}<TouchableOpacity style={[s.filter,{flex:1}]} onPress={()=>setMenu(true)}><Text style={{fontWeight:'600',fontSize:12}}>Within {effectiveRadius} km</Text><Ionicons name="chevron-down" size={13} color="#777"/></TouchableOpacity></View>
        {localDemo&&<View style={s.demo}><TouchableOpacity onPress={()=>setDemo(!demo)}><Text style={{color:orange,fontWeight:'700'}}>{demo?'Exit demo preview':'Preview demo jobs (local only)'}</Text></TouchableOpacity>{demo&&<TouchableOpacity onPress={()=>setDemoPerson((demoPerson+1)%demoPeople.length)}><Text style={s.sub}>{demoPeople[demoPerson]} · tap to cycle sample personas</Text></TouchableOpacity>}</View>}
        {!demo&&error?<TouchableOpacity style={s.empty} onPress={load}><Text>Could not load jobs. Tap to retry.</Text></TouchableOpacity>:!demo&&loading&&!jobs.length?<ActivityIndicator color={orange}/>:visible.length===0?<View style={s.empty}><Ionicons name="briefcase-outline" size={36} color={orange}/><Text style={{fontWeight:'700',marginTop:8}}>No matching jobs yet</Text><Text style={s.sub}>Pull to refresh or adjust your search radius.</Text></View>:visible.map(j=><View key={j.id} style={s.card}>
          {j.photos?.[0]?<Image source={{uri:j.photos[0]}} style={s.photo}/>:<View style={[s.photo,s.placeholder]}><TradeSymbol trade={tradeNames(j)[0]||'Service'} size={32}/></View>}
          <View style={{flex:1,minWidth:0}}><Text style={s.jobTitle} numberOfLines={2}>{j.title}</Text>{tradeNames(j).map(t=><View key={t} style={s.meta}><TradeSymbol trade={t}/><Text style={{fontSize:12,fontWeight:'600',color:'#171717',flexShrink:1}}>{t}</Text></View>)}<View style={s.meta}><Ionicons name="location" size={14} color="#555"/><Text style={s.metaText} numberOfLines={1}>{typeof j.location==='string'?j.location:j.location?.city||'Location provided in details'}{j.km!==null?' · '+j.km.toFixed(1)+' km':''}</Text></View><View style={s.meta}><Ionicons name="time-outline" size={14} color="#777"/><Text style={s.metaText}>{age(j.created_at)}</Text></View><TouchableOpacity style={s.viewJob} onPress={()=>{setInterestError('');setPreview(j);}}><Text style={{color:'white',fontWeight:'700',fontSize:12}}>View Job</Text></TouchableOpacity></View>
        </View>)}
        {!demo&&visible.some(j=>j.km===null)&&<Text style={s.note}>Distance unavailable for some jobs; their radius cannot be verified.</Text>}
      </View>
    </ScrollView>
    <Modal visible={menu} transparent animationType="fade" onRequestClose={()=>{setMenu(false);setPreview(null);}}><View style={s.overlay}><View style={s.sheet}>{menu?<><Text style={s.jobTitle}>Search radius</Text><Text style={{color:orange,fontSize:20,fontWeight:'800',marginTop:12}}>{effectiveRadius} km</Text>{maxRadius>Math.min(5,maxRadius)&&<Slider style={{width:'100%',height:44}} minimumValue={Math.min(5,maxRadius)} maximumValue={maxRadius} step={1} value={effectiveRadius} onValueChange={setRadius} minimumTrackTintColor={orange} maximumTrackTintColor="#E5E0DB" thumbTintColor={orange} accessibilityLabel="Job search radius in kilometers"/>}<View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:12}}><Text style={s.sub}>{Math.min(5,maxRadius)} km</Text><Text style={s.sub}>{maxRadius} km</Text></View><Text style={s.sub}>Choose how far away to search for jobs.</Text></>:preview?<><Text style={s.jobTitle}>{preview.title}</Text><Text style={s.sub}>{preview.description}</Text><Text style={s.sub}>Posted by {preview.posted_by_name} · Demo only</Text></>:null}<TouchableOpacity style={s.viewJob} onPress={()=>{setMenu(false);setPreview(null);}}><Text style={{color:'white',fontWeight:'700'}}>{menu?'Show jobs within '+effectiveRadius+' km':'Close'}</Text></TouchableOpacity></View></View></Modal>
    <Modal visible={!!preview} transparent animationType="slide" onRequestClose={()=>{if(!sending)setPreview(null);}}>
      <View style={s.jobOverlay}>
        <TouchableOpacity style={{flex:1}} accessibilityLabel="Close job details" onPress={()=>{if(!sending)setPreview(null);}}/>
        <View style={s.jobSheet}>
          <View style={s.handle}/>
          <View style={s.sheetHeader}><Text style={s.sheetHeading}>Job details</Text><TouchableOpacity accessibilityLabel="Close" disabled={sending} onPress={()=>setPreview(null)} style={s.close}><Ionicons name="close" size={23} color="#333"/></TouchableOpacity></View>
          {preview&&<><ScrollView style={{flex:1}} contentContainerStyle={{padding:20,paddingTop:4,gap:16}}>
            {preview.photos?.length?<ScrollView horizontal showsHorizontalScrollIndicator={false}>{preview.photos.map((p:string,i:number)=><Image key={i} source={{uri:p}} style={s.heroPhoto} resizeMode="cover"/>)}</ScrollView>:<View style={s.hero}><TradeSymbol trade={tradeNames(preview)[0]||'Service'} size={44}/><Text style={s.sub}>No job photos attached</Text></View>}
            <View><Text style={s.detailTitle}>{preview.title||preview.trade_required||'Job request'}</Text><View style={s.meta}><Ionicons name="location" size={17} color="#555"/><Text style={s.metaText}>{demo?preview.location:preview.location?.city||'Location shared by customer'}{typeof preview.km==='number'?' · '+preview.km.toFixed(1)+' km away':''}</Text></View><View style={s.meta}><Ionicons name="time-outline" size={17} color={orange}/><Text style={s.metaText}>{age(preview.created_at)}</Text></View></View>
            <View style={s.detailCard}><Text style={s.jobTitle}>Job description</Text><Text style={s.detailBody}>{preview.description||'No description provided.'}</Text></View>
            <View style={{flexDirection:'row',gap:10}}><View style={[s.detailCard,{flex:1}]}><Ionicons name="calendar-outline" size={22} color={orange}/><Text style={s.sub}>Preferred date</Text><Text style={s.jobTitle}>{preview.schedule_flexible?'Flexible':preview.preferred_date||'Not specified'}</Text>{!preview.schedule_flexible&&!!preview.preferred_time&&<Text style={s.sub}>{preview.preferred_time}</Text>}</View><View style={[s.detailCard,{flex:1}]}><Ionicons name="wallet-outline" size={22} color={orange}/><Text style={s.sub}>Budget</Text><Text style={s.jobTitle}>{preview.budget|| (preview.budget_negotiable?'Negotiable':'Not specified')}</Text>{!!preview.budget&&preview.budget_negotiable===true&&<Text style={s.sub}>Negotiable</Text>}</View></View>
            {!!(preview.trades_required?.length||preview.trade_required)&&<View style={s.detailCard}><Text style={s.jobTitle}>Professionals needed</Text><Text style={s.detailBody}>{preview.trades_required?.length?preview.trades_required.join(' · '):preview.trade_required}</Text></View>}
            {demo&&<Text style={s.sub}>Demo preview only. No real notification will be sent.</Text>}
          </ScrollView><SafeAreaView edges={['bottom']} style={s.sheetFooter}>{!!interestError&&<Text style={{color:'#B42318',marginBottom:8}}>{interestError}</Text>}<TouchableOpacity disabled={sending||interested} onPress={sendInterest} style={{opacity:sending?0.6:1}}><LinearGradient colors={interested?['#E7F5EB','#E7F5EB']:['#FF8735','#F45C08']} style={s.interestButton}>{sending?<ActivityIndicator color="white"/>:<><Ionicons name={interested?'checkmark-circle-outline':'hand-left-outline'} size={22} color={interested?'#237A42':'white'}/><Text style={{fontSize:16,fontWeight:'800',color:interested?'#237A42':'white'}}>{interested?'Interest sent':"I'm interested"}</Text></>}</LinearGradient></TouchableOpacity><Text style={[s.sub,{textAlign:'center'}]}>{demo?(interested?'Added to Dashboard → Pending · Awaiting client':'Demo only · no notification sent'):interested?'Your interest is recorded. The customer can review your response.':'The customer will be notified if notifications are enabled.'}</Text></SafeAreaView></>}
        </View>
      </View>
    </Modal>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 jobOverlay:{flex:1,backgroundColor:'#20150D77',justifyContent:'flex-end'},jobSheet:{height:'88%',backgroundColor:'#FAF6F2',borderTopLeftRadius:28,borderTopRightRadius:28,overflow:'hidden'},handle:{width:38,height:4,borderRadius:4,backgroundColor:'#D9CEC4',alignSelf:'center',marginTop:10},sheetHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingVertical:12},sheetHeading:{fontSize:20,fontWeight:'800',color:'#171717'},close:{width:38,height:38,borderRadius:19,backgroundColor:'#EFE8E1',alignItems:'center',justifyContent:'center'},hero:{height:126,borderRadius:18,backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'},heroPhoto:{width:280,height:180,borderRadius:16,marginRight:10},detailTitle:{fontSize:25,fontWeight:'900',color:'#171717'},detailCard:{backgroundColor:'white',borderRadius:16,borderWidth:1,borderColor:'#EDE8E3',padding:15},detailBody:{fontSize:15,lineHeight:23,color:'#454545',marginTop:8},sheetFooter:{backgroundColor:'white',padding:16,borderTopWidth:1,borderColor:'#EDE8E3'},interestButton:{minHeight:54,borderRadius:15,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},
 page:{flex:1,backgroundColor:'#FAF6F2'},header:{padding:16,paddingBottom:30,overflow:'hidden',minHeight:145},wave:{position:'absolute',width:500,height:180,borderRadius:250,backgroundColor:'rgba(255,255,255,0.10)',right:-180,top:-105},row:{flexDirection:'row',alignItems:'center',gap:8},brand:{fontSize:22,fontWeight:'800',color:'white'},tag:{fontSize:12,color:'white'},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'white',alignItems:'center',justifyContent:'center'},mode:{alignSelf:'flex-end',flexDirection:'row',borderRadius:20,borderWidth:1,borderColor:'#FFFFFF88',marginTop:10},modeItem:{paddingVertical:7,width:90,alignItems:'center',justifyContent:'center',borderRadius:20},modeText:{color:'white',fontWeight:'700'},body:{padding:16},heading:{fontSize:27,fontWeight:'800',color:'#171717'},sub:{fontSize:13,color:'#666',marginTop:5,lineHeight:19},locationRow:{flexDirection:'row',alignItems:'center',gap:8,marginTop:18},location:{flex:1,flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'white',borderRadius:12,padding:10,borderWidth:1,borderColor:'#EDE8E3'},online:{flexDirection:'row',alignItems:'center',gap:3},dot:{width:8,height:8,borderRadius:4},filters:{flexDirection:'row',gap:8,marginVertical:16},filter:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:14,paddingVertical:11,borderRadius:12,backgroundColor:'white',borderWidth:1,borderColor:'#EDE8E3'},selected:{backgroundColor:orange,borderColor:orange},card:{flexDirection:'row',gap:12,backgroundColor:'white',borderRadius:16,padding:10,marginBottom:12,borderWidth:1,borderColor:'#F0ECE8',shadowColor:'#332211',shadowOpacity:0.07,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2},photo:{width:100,height:100,borderRadius:12},placeholder:{backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'},jobTitle:{fontSize:15,fontWeight:'800',color:'#171717'},meta:{flexDirection:'row',alignItems:'center',gap:4,marginTop:5},metaText:{fontSize:12,color:'#666',flexShrink:1},viewJob:{backgroundColor:orange,borderRadius:9,paddingHorizontal:15,paddingVertical:8,alignSelf:'flex-end',marginTop:5},empty:{padding:24,alignItems:'center',backgroundColor:'white',borderRadius:16},note:{fontSize:12,color:'#666',marginTop:6},demo:{padding:10,marginBottom:10,backgroundColor:'#FFF0E5',borderRadius:10},overlay:{flex:1,backgroundColor:'#0006',justifyContent:'center',padding:24},sheet:{backgroundColor:'white',borderRadius:18,padding:20}
});
