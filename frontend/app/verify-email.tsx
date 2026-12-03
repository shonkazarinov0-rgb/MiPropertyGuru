import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  Keyboard,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../src/api';
import { useAuth } from '../src/auth-context';

const colors = {
  primary: '#FF6A00',
  primaryLight: '#FFF3EB',
  background: '#FAF6F2',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  green: '#22C55E',
  greenLight: '#DCFCE7',
  border: '#E5E7EB',
  red: '#EF4444',
};

export default function VerifyEmailScreen() {
  const router = useRouter();
  const rawParams = useLocalSearchParams<{ email: string; phone?: string; fromReview?: string }>();

  const [email,setEmail] = useState(rawParams.email && rawParams.email !== 'undefined' ? rawParams.email.trim() : '');
  const [phone,setPhone] = useState(rawParams.phone && rawParams.phone !== 'undefined' ? rawParams.phone.trim() : '');

  const { completeRegistration, refreshUser } = useAuth();
  const inputRef = useRef<TextInput>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [currentStep, setCurrentStep] = useState<'email' | 'phone'>('email');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const sessionTokenRef = useRef<string | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    if (!email) {
      setErrorMessage('Session expired. Please register again.');
      const timeout = setTimeout(() => {
        if (isMounted.current) router.replace('/');
      }, 2000);
      return () => clearTimeout(timeout);
    }
  }, [email]);

  useFocusEffect(
      useCallback(() => {
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => { if(router.canGoBack()) router.back(); else router.replace('/'); return true; });
        return () => subscription.remove();
      }, [])
  );

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => {
      if (isMounted.current) setCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const verifyTarget = currentStep === 'email' ? email : phone;

  const transitionToPhone = () => {
    setTimeout(() => {
      if (!isMounted.current) return;
      setCode('');
      setCountdown(0);
      setErrorMessage('');
      setSuccessMessage('');
      setCurrentStep('phone');
    }, 500);
  };

  const navigateHome = () => {
    setTimeout(() => {
      if (isMounted.current) router.replace('/(tabs)/home');
    }, 100);
  };

  // Finish registration using the token already obtained from verify call
  const finishRegistration = async (token: string) => {
    try {
      await completeRegistration(email, token);
      if (isMounted.current) {
        setLoading(false);
        navigateHome();
      }
    } catch (e: any) {
      if (isMounted.current) {
        setLoading(false);
        setErrorMessage(e?.message || 'Registration failed. Please try again.');
      }
    }
  };

  const handleVerify = async () => {
    Keyboard.dismiss();
    setErrorMessage('');
    setSuccessMessage('');

    if (code.length !== 6) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }

    if (!verifyTarget) {
      setErrorMessage('Missing contact info. Please register again.');
      setTimeout(() => { if (isMounted.current) router.replace('/'); }, 1500);
      return;
    }

    setLoading(true);

    try {
      if (currentStep === 'email') {
        // Verify email then immediately complete registration with same code
        await api.post('/auth/verify-email-only', { email, code });
        if (!phone.length) await completeRegistration(email, code);

        if (!isMounted.current) return;

        if (phone.length > 0) {
          try {
            await api.post('/auth/send-registration-phone-code', { phone, email, registration_token: await AsyncStorage.getItem('pending_registration_token') });
            if (!isMounted.current) return;
            setLoading(false);
            setSuccessMessage('Email verified! Now verify your phone.');
            transitionToPhone();
          } catch {
            // SMS failed — already authenticated, just go home
            if (isMounted.current) {
              setLoading(false);
              setErrorMessage('Unable to send SMS. Please try again.');
            }
          }
        } else {
          setLoading(false);
          navigateHome();
        }
      } else {
        // Phone step — just verify, user is already logged in
        await api.post('/auth/verify-registration-phone', { phone, code, email, registration_token: await AsyncStorage.getItem('pending_registration_token') });
        await completeRegistration(email, 'phone-verified');
        if (isMounted.current) {
          setLoading(false);
          navigateHome();
        }
      }
    } catch (e: any) {
      if (isMounted.current) {
        setLoading(false);
        setErrorMessage(e?.message || 'Invalid or expired code. Please try again.');
      }
    }};

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      if (currentStep === 'email') {
        await api.post('/auth/resend-verification', { email, type: 'email' });
      } else {
        await api.post('/auth/send-registration-phone-code', { phone, email, registration_token: await AsyncStorage.getItem('pending_registration_token') });
      }
      if (isMounted.current) {
        setCountdown(60);
        setSuccessMessage('Code sent!');
        setTimeout(() => { if (isMounted.current) setSuccessMessage(''); }, 3000);
      }
    } catch {
      if (isMounted.current) setErrorMessage('Failed to resend code. Try again.');
    } finally {
      if (isMounted.current) setResending(false);
    }
  };

  const isPhone = currentStep === 'phone';
  const [editing,setEditing]=useState(false);
  const [draft,setDraft]=useState('');
  const [editError,setEditError]=useState('');
  const [editBusy,setEditBusy]=useState(false);
  const goBack=()=>{if(loading||editBusy)return;if(router.canGoBack()){router.back();}else{router.replace(rawParams.fromReview==='1'?'/contractor-register':'/');}};
  const openEdit=()=>{setDraft(verifyTarget);setEditError('');setEditing(true);};
  const saveEdit=async()=>{if(editBusy)return;setEditBusy(true);setEditError('');try{
    if(isPhone){const res=await api.post('/auth/edit-registration-phone',{phone:draft.trim(),email,registration_token:await AsyncStorage.getItem('pending_registration_token')});setPhone(res.phone);}
    else{const registration_token=await AsyncStorage.getItem('pending_registration_token');if(!registration_token)throw new Error('Registration session expired. Please register again.');const res=await api.post('/auth/edit-registration-email',{email,new_email:draft.trim(),registration_token});setEmail(res.email);}
    setCode('');setCountdown(60);setErrorMessage('');setSuccessMessage('New code sent!');setEditing(false);
  }catch(e:any){setEditError(e.message||'Unable to change contact details.');}finally{setEditBusy(false);}};


  return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.header}>
            <TouchableOpacity style={styles.spacer} onPress={goBack} accessibilityLabel="Go back"><Ionicons name="arrow-back" size={24} color={colors.text}/></TouchableOpacity>
            <Text style={styles.headerTitle}>
              Verify {isPhone ? 'Phone' : 'Email'}
            </Text>
            <View style={styles.spacer} />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.iconContainer}>
              <View style={styles.iconBg}>
                <LinearGradient colors={['#FFB66F','#F45C08']} style={styles.illustration}>
                  <Ionicons name={isPhone?'phone-portrait':'mail'} size={66} color="white"/>
                </LinearGradient>
                <View style={styles.check}><Ionicons name="checkmark" size={22} color="white"/></View>
              </View>
            </View>

            <Text style={styles.title}>
              Verify Your {isPhone ? 'Phone' : 'Email'}
            </Text>
            <Text style={styles.subtitle}>
              We sent a 6-digit code to{'\n'}
              <Text style={styles.highlight}>{verifyTarget}</Text>
            </Text>

            <TouchableOpacity onPress={openEdit} disabled={loading||resending} style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:-16,marginBottom:24}}><Ionicons name="pencil-outline" size={15} color={colors.primary}/><Text style={{color:colors.primary,fontWeight:'700'}}>Edit {isPhone?'phone number':'email'}</Text></TouchableOpacity>
            <Modal visible={editing} transparent animationType="fade" onRequestClose={()=>{if(!editBusy)setEditing(false);}}>
              <View style={{flex:1,backgroundColor:'#0006',justifyContent:'center',padding:24}}>
                <View style={{backgroundColor:'#FFFCFA',borderRadius:24,padding:24,gap:14}}>
                  <Text style={{fontSize:23,fontWeight:'800',color:colors.text}}>Edit {isPhone?'phone number':'email'}</Text>
                  <Text style={{color:colors.textSecondary}}>We'll send a new verification code to your corrected contact details.</Text>
                  <TextInput value={draft} onChangeText={setDraft} autoCapitalize="none" keyboardType={isPhone?'phone-pad':'email-address'} style={styles.editInput} placeholder={isPhone?'Phone number':'Email address'}/>

                  {!!editError&&<Text style={styles.errorText}>{editError}</Text>}
                  <TouchableOpacity disabled={editBusy||!draft.trim()} onPress={saveEdit} style={{backgroundColor:colors.primary,borderRadius:14,padding:16,alignItems:'center',opacity:editBusy?0.6:1}}>{editBusy?<ActivityIndicator color="white"/>:<Text style={styles.verifyBtnText}>Send new code</Text>}</TouchableOpacity>
                  <TouchableOpacity disabled={editBusy} onPress={()=>setEditing(false)} style={{alignItems:'center',padding:8}}><Text style={{color:colors.textSecondary,fontWeight:'700'}}>Cancel</Text></TouchableOpacity>
                </View>
              </View>
            </Modal>
            {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
            ) : null}

            {successMessage ? (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{successMessage}</Text>
                </View>
            ) : null}

            <View style={styles.codeContainer}>
              <TouchableOpacity activeOpacity={1} onPress={()=>inputRef.current?.focus()} style={styles.digits}>
                {Array.from({length:6},(_,i)=><View key={i} style={[styles.digit,i===code.length&&styles.activeDigit]}><Text style={[styles.digitText,!code[i]&&{color:'#B7AAA3'}]}>{code[i]||'0'}</Text></View>)}
              </TouchableOpacity>
              <TextInput ref={inputRef} style={styles.hiddenInput} accessibilityLabel="Six digit verification code" value={code} onChangeText={text=>setCode(text.replace(/[^0-9]/g,'').slice(0,6))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} caretHidden/>
            </View>
            <TouchableOpacity style={[styles.verifyBtn,(loading||code.length!==6)&&styles.btnDisabled]} onPress={handleVerify} disabled={loading||code.length!==6} activeOpacity={0.8}>
              <LinearGradient colors={['#FF9138','#F45C08']} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.gradientButton}>
                {loading?<ActivityIndicator color="white"/>:<><Text style={styles.verifyBtnText}>Verify {isPhone?'Phone':'Email'}</Text><Ionicons name="arrow-forward" size={23} color="white"/></>}
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.resendContainer}>
              <Text style={styles.resendText}>Didn't receive the code? </Text>
              <TouchableOpacity
                  onPress={handleResend}
                  disabled={countdown > 0 || resending}
              >
                <Text
                    style={[
                      styles.resendLink,
                      (countdown > 0 || resending) && styles.resendDisabled,
                    ]}
                >
                  {resending
                      ? 'Sending...'
                      : countdown > 0
                          ? `Resend in ${countdown}s`
                          : 'Resend Code'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.infoBox}>
              <Ionicons name={isPhone?'call-outline':'paper-plane-outline'} size={30} color={colors.primary}/>
              <View style={styles.infoCopy}><Text style={styles.infoTitle}>{isPhone?'Keep your phone nearby':'Check your spam folder'}</Text><Text style={styles.infoText}>{isPhone?'Enter the code sent by SMS. Your code expires in 10 minutes.':"If you don't see the email, check your spam folder. Your code expires in 10 minutes."}</Text></View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  editInput:{borderWidth:1,borderColor:'#E4D8D0',borderRadius:12,padding:14,fontSize:16,color:colors.text,backgroundColor:'white'},
  flex: { flex: 1 },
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
  spacer: { width: 40 },
  headerTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  content: { flexGrow: 1, padding: 24, alignItems: 'center', paddingBottom: 48 },
  illustration:{width:108,height:108,borderRadius:28,alignItems:'center',justifyContent:'center',transform:[{rotate:'-8deg'}],shadowColor:'#F45C08',shadowOpacity:0.25,shadowRadius:12,shadowOffset:{width:0,height:8},elevation:5},
  check:{position:'absolute',right:8,bottom:8,width:36,height:36,borderRadius:18,backgroundColor:'#FF6A00',borderWidth:3,borderColor:'#FFF3EB',alignItems:'center',justifyContent:'center'},
  digits:{flexDirection:'row',gap:8,width:'100%'},
  digit:{flex:1,height:62,borderRadius:14,borderWidth:1.5,borderColor:'#E4D8D0',backgroundColor:'#FFFCFA',alignItems:'center',justifyContent:'center'},
  activeDigit:{borderColor:'#FF6A00',borderWidth:2},
  digitText:{fontSize:27,fontWeight:'700',color:'#171717'},
  hiddenInput:{position:'absolute',opacity:0,width:'100%',height:62,top:0,left:0},
  gradientButton:{width:'100%',paddingVertical:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12},
  infoCopy:{flex:1,borderLeftWidth:1,borderLeftColor:'#FFD4B8',paddingLeft:14},
  infoTitle:{fontSize:15,fontWeight:'800',color:'#171717',marginBottom:5},
  iconContainer: { marginTop: 20, marginBottom: 24 },
  iconBg: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  highlight: { fontWeight: '600', color: colors.text },
  errorBox: {
    width: '100%',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorText: { color: colors.red, fontSize: 14, textAlign: 'center' },
  successBox: {
    width: '100%',
    backgroundColor: colors.greenLight,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  successText: {
    color: colors.green,
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },
  codeContainer: { width: '100%', marginBottom: 24 },
  codeInput: {
    backgroundColor: colors.paper,
    borderRadius: 16,
    padding: 20,
    fontSize: 32,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: 12,
    borderWidth: 2,
    borderColor: colors.border,
  },
  verifyBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    marginBottom: 22,
  },
  verifyBtnText: { fontSize: 17, fontWeight: '600', color: colors.paper },
  btnDisabled: { opacity: 0.65 },
  resendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },
  resendText: { fontSize: 14, color: colors.textSecondary },
  resendLink: { fontSize: 14, color: colors.primary, fontWeight: '600' },
  resendDisabled: { color: colors.textSecondary },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#FCEDE2',
    width: '100%',
    alignItems: 'center',
    borderRadius: 18,
    padding: 18,
    gap: 12,
  },
  infoText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 18 },
});
