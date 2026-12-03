import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/api';
import { useAuth } from '../src/auth-context';
import { TRADES, getTradeIcon } from '../src/constants/trades';

const colors = {
  primary: '#FF6A00',
  primaryLight: '#FFF3EB',
  background: '#FAF6F2',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  green: '#22C55E',
  border: '#E5E7EB',
  red: '#EF4444',
};

export default function PostJobScreen() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTrades, setSelectedTrades] = useState<string[]>([]);
  const [location, setLocation] = useState('');
  const [budget, setBudget] = useState('');
  const [budgetNegotiable, setBudgetNegotiable] = useState<boolean | null>(null);
  const [showTradePicker, setShowTradePicker] = useState(false);

  const [photos,setPhotos]=useState<string[]>([]);
  const [flexible,setFlexible]=useState(true);
  const [date,setDate]=useState('');
  const [time,setTime]=useState('Any time');
  const [timePicker,setTimePicker]=useState(false);
  const [hour,setHour]=useState(9);
  const [minute,setMinute]=useState(0);
  const [period,setPeriod]=useState('AM');
  const openTimePicker=()=>{
    const match=time.match(/^(\d{1,2}):(\d{2}) (AM|PM)$/);
    setHour(match?Number(match[1]):9);
    setMinute(match?Number(match[2]):0);
    setPeriod(match?match[3]:'AM');
    setCalendar(false);
    setTimePicker(true);
  };
  const [calendar,setCalendar]=useState(false);
  const [month,setMonth]=useState(new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const dateKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const addPhotos=async()=>{
    try {
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:10-photos.length,quality:0.45,base64:true});
      if(!result.canceled) setPhotos(old=>[...old,...result.assets.filter(a=>a.base64).map(a=>'data:image/jpeg;base64,'+a.base64)].slice(0,10));
    } catch { Alert.alert('Photos','Unable to select photos.'); }
  };
  const useLocation=async()=>{
    try {
      const permission=await Location.requestForegroundPermissionsAsync();
      if(permission.status!=='granted') return Alert.alert('Location','Please allow location access or enter your address.');
      const pos=await Location.getCurrentPositionAsync({});
      const [a]=await Location.reverseGeocodeAsync(pos.coords);
      if(a) setLocation([a.streetNumber,a.street,a.city,a.region,a.postalCode].filter(Boolean).join(' '));
      else Alert.alert('Location','Please enter your address manually.');
    } catch { Alert.alert('Location','Please enter your address manually.'); }
  };
  const toggleTrade = (tradeName: string) => {
    if (selectedTrades.includes(tradeName)) {
      setSelectedTrades(selectedTrades.filter(t => t !== tradeName));
    } else if (selectedTrades.length < 5) {
      setSelectedTrades([...selectedTrades, tradeName]);
    } else {
      Alert.alert('Limit Reached', 'You can select up to 5 trades per job.');
    }
  };

  const handlePost = async () => {
    // Check if guest
    if (isGuest || !user) {
      Alert.alert(
        'Sign In Required',
        'You need to create an account to post a job.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign Up', onPress: () => router.push('/') },
        ]
      );
      return;
    }

    // Validation
    if (!title.trim()) {
      Alert.alert('Error', 'Please enter a job title');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Error', 'Please describe the job');
      return;
    }
    if (selectedTrades.length === 0) {
      Alert.alert('Error', 'Please select at least one trade/service');
      return;
    }

    if(!location.trim()) return Alert.alert('Location','Please enter the job location.');
    if(!flexible && (!date || date<dateKey(new Date()))) return Alert.alert('Preferred date','Please select today or a future date.');
    setLoading(true);
    try {
      await api.post('/jobs/post', {
        title: title.trim(),
        description: description.trim(),
        trade_required: selectedTrades.join(', '),  // Store as comma-separated
        trades_required: selectedTrades,  // Also store as array
        location: location.trim() || null,
        budget: budget.trim() || null,
        budget_negotiable: budgetNegotiable,
        urgency: 'normal',
        photos,
        schedule_flexible: flexible,
        preferred_date: flexible ? null : date,
        preferred_time: flexible ? null : time,
      });

      // Redirect directly to My Jobs (Pending tab)
      router.replace('/(tabs)/posted-jobs');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to post job. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <LinearGradient colors={['#F45C08','#FF8A36']} style={{padding:16,paddingBottom:16,borderBottomLeftRadius:32,borderBottomRightRadius:32}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
            <Ionicons name="home-outline" size={36} color="white"/>
            <View style={{flex:1}}><Text style={{fontSize:22,fontWeight:'800',color:'white'}}>MiPropertyGuru</Text><Text style={{color:'white',fontSize:12}}>Your home, our experts.</Text></View>
            <TouchableOpacity onPress={()=>router.push('/(tabs)/home')}><Ionicons name="notifications-outline" size={25} color="white"/></TouchableOpacity>
            <TouchableOpacity onPress={()=>router.push('/(tabs)/profile')}>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={{width:36,height:36,borderRadius:18}}/>:<Ionicons name="person-circle" size={36} color="white"/>}</TouchableOpacity>
          </View>
        </LinearGradient>
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:5}}><TouchableOpacity onPress={()=>router.back()}><Ionicons name="chevron-back" size={26} color={colors.text}/></TouchableOpacity><Text style={{fontSize:26,fontWeight:'800',color:colors.text}}>Post a Job</Text></View>
          <Text style={{color:colors.textSecondary,marginBottom:14,lineHeight:20}}>Tell us what you need. The more details you provide, the better we can match you with the right contractor.</Text>
          <View style={styles.infoBox}>
            <Ionicons name="megaphone-outline" size={20} color={colors.primary} />
            <Text style={styles.infoText}>
              Post your job and let contractors come to you. They'll see your job in their area and can contact you directly.
            </Text>
          </View>

          {/* Job Title */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Job Title *</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Fix leaking kitchen faucet"
              placeholderTextColor={colors.textSecondary}
              maxLength={100}
            />
          </View>

          {/* Trade Required - Multi-select up to 5 */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Service Required * (Select up to 5)</Text>
            <TouchableOpacity 
              style={styles.selectInput}
              onPress={() => setShowTradePicker(true)}
            >
              {selectedTrades.length > 0 ? (
                <View style={styles.selectedTradesContainer}>
                  {selectedTrades.map((trade, idx) => (
                    <View key={trade} style={styles.selectedTradeChip}>
                      <Text style={styles.tradeChipIcon}>{getTradeIcon(trade)}</Text>
                      <Text style={styles.tradeChipText}>{trade}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.placeholderText}>Select trades/services</Text>
              )}
              <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {selectedTrades.length > 0 && (
              <Text style={styles.tradeCount}>{selectedTrades.length}/5 selected</Text>
            )}
          </View>

          {/* Description */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Job Description *</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe the work needed, any issues, and any important details..."
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={1000}
            />
            <Text style={styles.charCount}>{description.length}/1000</Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Add Photos (Optional)</Text><Text style={{color:colors.textSecondary,marginBottom:8}}>Upload up to 10 photos of the job.</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
              {Array.from({length:10},(_,i)=><TouchableOpacity key={i} onPress={()=>photos[i]?setPhotos(old=>old.filter((_,j)=>j!==i)):addPhotos()} style={{width:'18%',aspectRatio:1,borderWidth:1,borderStyle:'dashed',borderColor:i===photos.length?colors.primary:colors.border,borderRadius:8,alignItems:'center',justifyContent:'center',overflow:'hidden',backgroundColor:i===photos.length?colors.primaryLight:'white'}}>
                {photos[i]?<><Image source={{uri:photos[i]}} style={StyleSheet.absoluteFill}/><Ionicons name="close-circle" size={18} color="white" style={{position:'absolute',right:2,top:2}}/></>:<><Ionicons name={i===photos.length?'camera-outline':'image-outline'} size={22} color={i===photos.length?colors.primary:'#B8B8B8'}/>{i===photos.length&&<Text style={{fontSize:9,color:colors.primary}}>Add Photos</Text>}</>}
              </TouchableOpacity>)}
            </View>
          </View>
          {/* Location */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Job Location *</Text>
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={setLocation}
              placeholder="e.g., Downtown Toronto, ON"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <TouchableOpacity onPress={useLocation} style={{flexDirection:'row',gap:6,alignItems:'center',alignSelf:'flex-start',marginTop:-10,marginBottom:18}}><Ionicons name="locate" size={20} color={colors.primary}/><Text style={{color:colors.primary,fontWeight:'700'}}>Use My Location</Text></TouchableOpacity>
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Preferred Date &amp; Time</Text>
            <View style={styles.negotiableRow}>
              {[false,true].map(f=><TouchableOpacity key={String(f)} onPress={()=>setFlexible(f)} style={[styles.negotiableOption,flexible===f&&styles.negotiableOptionActive]}><Ionicons name={f?'time-outline':'calendar-outline'} size={20} color={flexible===f?colors.primary:colors.textSecondary}/><Text style={[styles.negotiableText,flexible===f&&styles.negotiableTextActive]}>{f?"I'm Flexible":"Specific Date"}</Text></TouchableOpacity>)}
            </View>
            {flexible?<Text style={{color:colors.textSecondary,marginTop:10}}>Contractors can suggest a date and time that works for you both.</Text>:<>
              <TouchableOpacity style={[styles.selectInput,{marginTop:10}]} onPress={()=>setCalendar(!calendar)}><Ionicons name="calendar-outline" size={22} color={colors.primary}/><Text style={{flex:1,marginLeft:10,color:colors.text}}>{date||'Select preferred date'}</Text><Ionicons name="chevron-down" size={18} color={colors.textSecondary}/></TouchableOpacity>
              {calendar&&<View style={{backgroundColor:'white',padding:10,borderRadius:12,marginTop:8}}>
                <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><TouchableOpacity onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><Ionicons name="chevron-back" size={24} color={colors.primary}/></TouchableOpacity><Text style={{fontWeight:'700'}}>{month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</Text><TouchableOpacity onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><Ionicons name="chevron-forward" size={24} color={colors.primary}/></TouchableOpacity></View>
                <View style={{flexDirection:'row',flexWrap:'wrap'}}>{['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><Text key={d} style={{width:'14.28%',textAlign:'center',paddingVertical:8,color:colors.textSecondary}}>{d}</Text>)}
                {Array.from({length:month.getDay()+new Date(month.getFullYear(),month.getMonth()+1,0).getDate()},(_,i)=>{const day=i-month.getDay()+1;const key=dateKey(new Date(month.getFullYear(),month.getMonth(),day));return <TouchableOpacity key={i} disabled={day<1||key<dateKey(new Date())} onPress={()=>{setDate(key);setCalendar(false);}} style={{width:'14.28%',paddingVertical:9,backgroundColor:key===date&&day>0?colors.primary:'transparent',borderRadius:8}}><Text style={{textAlign:'center',color:key===date?'white':key<dateKey(new Date())?'#BBB':colors.text}}>{day>0?day:''}</Text></TouchableOpacity>})}</View>
              </View>}
              <Text style={[styles.inputLabel,{marginTop:12}]}>Preferred time</Text>
              <TouchableOpacity style={styles.selectInput} onPress={openTimePicker}><Ionicons name="time-outline" size={22} color={colors.primary}/><Text style={{flex:1,marginLeft:10,color:colors.text}}>{time==='Any time'?'Any time':time}</Text><Ionicons name="chevron-down" size={18} color={colors.textSecondary}/></TouchableOpacity>
            </>}
          </View>
          {/* Budget */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Budget (Optional)</Text>
            <TextInput
              style={styles.input}
              value={budget}
              onChangeText={setBudget}
              placeholder="e.g., $100-200"
              placeholderTextColor={colors.textSecondary}
              keyboardType="default"
            />
            {/* Negotiable Toggle - Optional */}
            <View style={styles.negotiableRow}>
              <TouchableOpacity 
                style={[
                  styles.negotiableOption,
                  budgetNegotiable === true && styles.negotiableOptionActive
                ]}
                onPress={() => setBudgetNegotiable(budgetNegotiable === true ? null : true)}
              >
                <View style={[styles.radioCircle, budgetNegotiable === true && styles.radioCircleActive]}>
                  {budgetNegotiable === true && <View style={styles.radioInner} />}
                </View>
                <Text style={[styles.negotiableText, budgetNegotiable === true && styles.negotiableTextActive]}>
                  Negotiable
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.negotiableOption,
                  budgetNegotiable === false && styles.negotiableOptionActive
                ]}
                onPress={() => setBudgetNegotiable(budgetNegotiable === false ? null : false)}
              >
                <View style={[styles.radioCircle, budgetNegotiable === false && styles.radioCircleActive]}>
                  {budgetNegotiable === false && <View style={styles.radioInner} />}
                </View>
                <Text style={[styles.negotiableText, budgetNegotiable === false && styles.negotiableTextActive]}>
                  Fixed Price
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.noteBox}>
            <Ionicons name="shield-checkmark" size={18} color={colors.textSecondary} />
            <Text style={styles.noteText}>
              Your contact info will be shared with contractors who respond to your job.
            </Text>
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.postBtn, loading && styles.postBtnDisabled]}
            onPress={handlePost}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.paper} />
            ) : (
              <>
                <Ionicons name="paper-plane" size={20} color={colors.paper} />
                <Text style={styles.postBtnText}>Post Job</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={{flexDirection:'row',backgroundColor:'white',paddingVertical:8,borderTopWidth:1,borderColor:colors.border}}>
          {([{label:'Explore',icon:'search-outline',path:'/(tabs)/home'},{label:'My Jobs',icon:'briefcase-outline',path:'/(tabs)/posted-jobs'},{label:'Post a Job',icon:'add-circle',path:''},{label:'Messages',icon:'chatbubble-outline',path:'/(tabs)/messages'},{label:'Profile',icon:'person-outline',path:'/(tabs)/profile'}] as const).map(t=><TouchableOpacity key={t.label} onPress={()=>{if(t.path)router.replace(t.path);}} style={{flex:1,alignItems:'center',gap:3}}><Ionicons name={t.icon} size={t.path?24:32} color={t.path?colors.textSecondary:colors.primary}/><Text style={{fontSize:10,color:t.path?colors.textSecondary:colors.primary}}>{t.label}</Text></TouchableOpacity>)}
        </View>
        <Modal visible={timePicker} transparent animationType="fade" onRequestClose={()=>setTimePicker(false)}>
          <View style={{flex:1,backgroundColor:'#00000055',justifyContent:'center',padding:24}}>
            <View style={{backgroundColor:colors.paper,borderRadius:18,padding:20}}>
              <Text style={{fontSize:18,fontWeight:'700',color:colors.text,textAlign:'center'}}>Select preferred time</Text>
              <View style={{flexDirection:'row',justifyContent:'center',gap:12,marginVertical:20}}>
                {[
                  {label:'Hour',value:String(hour),up:()=>setHour(h=>h%12+1),down:()=>setHour(h=>(h+10)%12+1)},
                  {label:'Minute',value:String(minute).padStart(2,'0'),up:()=>setMinute(m=>(m+1)%60),down:()=>setMinute(m=>(m+59)%60)},
                  {label:'AM/PM',value:period,up:()=>setPeriod(p=>p==='AM'?'PM':'AM'),down:()=>setPeriod(p=>p==='AM'?'PM':'AM')},
                ].map(col=><View key={col.label} style={{flex:1,alignItems:'center',gap:6}}>
                  <Text style={{fontSize:12,color:colors.textSecondary}}>{col.label}</Text>
                  <TouchableOpacity accessibilityLabel={'Increase '+col.label} onPress={col.up} style={{padding:10}}><Ionicons name="chevron-up" size={22} color={colors.primary}/></TouchableOpacity>
                  <View style={{backgroundColor:colors.primaryLight,borderRadius:10,width:'100%',paddingVertical:12,alignItems:'center'}}><Text style={{fontSize:26,fontWeight:'600',color:colors.text}}>{col.value}</Text></View>
                  <TouchableOpacity accessibilityLabel={'Decrease '+col.label} onPress={col.down} style={{padding:10}}><Ionicons name="chevron-down" size={22} color={colors.primary}/></TouchableOpacity>
                </View>)}
              </View>
              <TouchableOpacity style={styles.postBtn} onPress={()=>{setTime(String(hour)+':'+String(minute).padStart(2,'0')+' '+period);setTimePicker(false);}}><Text style={styles.postBtnText}>Done</Text></TouchableOpacity>
              <TouchableOpacity style={{padding:14,alignItems:'center'}} onPress={()=>{setTime('Any time');setTimePicker(false);}}><Text style={{color:colors.primary,fontWeight:'600'}}>Any time</Text></TouchableOpacity>
              <TouchableOpacity style={{padding:8,alignItems:'center'}} onPress={()=>setTimePicker(false)}><Text style={{color:colors.textSecondary}}>Cancel</Text></TouchableOpacity>
            </View>
          </View>
        </Modal>
        {/* Trade Picker Modal - Multi-select */}
        <Modal
          visible={showTradePicker}
          animationType="slide"
          presentationStyle="pageSheet"
        >
          <SafeAreaView style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Services (Max 5)</Text>
              <TouchableOpacity onPress={() => setShowTradePicker(false)}>
                <Text style={styles.modalDoneBtn}>Done</Text>
              </TouchableOpacity>
            </View>
            {selectedTrades.length > 0 && (
              <View style={styles.selectedTradesHeader}>
                <Text style={styles.selectedTradesLabel}>Selected: {selectedTrades.length}/5</Text>
                <TouchableOpacity onPress={() => setSelectedTrades([])}>
                  <Text style={styles.clearAllBtn}>Clear All</Text>
                </TouchableOpacity>
              </View>
            )}
            <ScrollView style={styles.modalContent}>
              {TRADES.map((trade) => {
                const isSelected = selectedTrades.includes(trade.name);
                const isDisabled = !isSelected && selectedTrades.length >= 5;
                return (
                  <TouchableOpacity
                    key={trade.name}
                    style={[
                      styles.tradeOption,
                      isSelected && styles.tradeOptionActive,
                      isDisabled && styles.tradeOptionDisabled
                    ]}
                    onPress={() => toggleTrade(trade.name)}
                    disabled={isDisabled}
                  >
                    <Text style={styles.tradeOptionIcon}>{trade.icon}</Text>
                    <Text style={[
                      styles.tradeOptionText,
                      isSelected && styles.tradeOptionTextActive,
                      isDisabled && styles.tradeOptionTextDisabled
                    ]}>{trade.name}</Text>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </SafeAreaView>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: colors.primaryLight,
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginBottom: 14,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.paper,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectInput: {
    backgroundColor: colors.paper,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectedTrade: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tradeIcon: {
    fontSize: 20,
  },
  selectedTradeText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  placeholderText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  textArea: {
    backgroundColor: colors.paper,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 95,
  },
  charCount: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: 6,
  },
  noteBox: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 10,
    padding: 12,
    gap: 10,
    marginBottom: 20,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  footer: {
    padding: 16,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  postBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  postBtnDisabled: {
    opacity: 0.6,
  },
  postBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.paper,
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  tradeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    gap: 12,
  },
  tradeOptionActive: {
    backgroundColor: colors.primaryLight,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  tradeOptionDisabled: {
    opacity: 0.4,
  },
  tradeOptionIcon: {
    fontSize: 24,
  },
  tradeOptionText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
  },
  tradeOptionTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  tradeOptionTextDisabled: {
    color: colors.textSecondary,
  },
  // Multi-select trade chips
  selectedTradesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  selectedTradeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  tradeChipIcon: {
    fontSize: 14,
  },
  tradeChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primary,
  },
  tradeCount: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
  },
  modalDoneBtn: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  selectedTradesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.primaryLight,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  selectedTradesLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  clearAllBtn: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.red,
  },
  // Negotiable toggle styles
  negotiableRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  negotiableOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.paper,
  },
  negotiableOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioCircleActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  negotiableText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  negotiableTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
});
