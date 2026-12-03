import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../src/auth-context';
import { api } from '../src/api';
import { colors, spacing, radius } from '../src/theme';

const CONTRACTOR_TYPES = [
  "Electrician", "Plumber", "Handyman", "Carpenter", "Painter",
  "Roofer", "HVAC Technician", "Mason", "Welder", "General Contractor",
  "Tiler", "Landscaper", "Glazier", "Demolition Specialist",
  "Drywall Installer", "Flooring Specialist", "Insulation Installer",
  "Concrete Specialist", "Fence Installer", "Deck Builder",
  "Cabinet Maker", "Window Installer", "Siding Contractor",
  "Solar Panel Installer", "Pool Contractor", "Locksmith",
  "Garage Door Specialist", "Septic System Specialist",
  "Waterproofing Specialist", "Foundation Specialist"
];

function Logo({ size = 'large' }: { size?: 'large' | 'small' }) {
  const isLarge = size === 'large';
  const textColor = isLarge ? colors.paper : colors.secondary;
  const borderColor = isLarge ? colors.paper : colors.primary;
  const iconColor = isLarge ? colors.paper : colors.primary;
  const miColor = isLarge ? colors.logoYellow : colors.primary;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[s.logoHouse, isLarge ? s.logoHouseLg : s.logoHouseSm, { borderColor }]}>
        <Ionicons name="home" size={isLarge ? 32 : 20} color={iconColor} />
        <View style={[s.logoLeaf, isLarge ? s.logoLeafLg : s.logoLeafSm]}>
          <Ionicons name="leaf" size={isLarge ? 14 : 10} color={colors.logoGreen} />
        </View>
      </View>
      <View style={s.logoTextRow}>
        <Text style={[s.logoMi, isLarge && s.logoMiLg, { color: miColor }]}>mi</Text>
        <Text style={[s.logoProperty, isLarge && s.logoPropertyLg, { color: textColor }]}>Property</Text>
      </View>
      <Text style={[s.logoGuru, isLarge && s.logoGuruLg, { color: textColor }]}>GURU.</Text>
    </View>
  );
}

export default function AuthScreen() {
  const { user, loading, login, register, setGuestMode } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'welcome' | 'login' | 'register' | 'choose' | 'signup-role'>('welcome');
  const [role, setRole] = useState<'client' | 'contractor'>('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [contractorType, setContractorType] = useState('');
  const [bio, setBio] = useState('');
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [typeSearch, setTypeSearch] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(true); // Keep me logged in option
  
  // Email/Phone availability tracking
  const [emailExists, setEmailExists] = useState(false);
  const [phoneExists, setPhoneExists] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [checkingPhone, setCheckingPhone] = useState(false);

  // Phone number formatter: (000) 000 0000
  const formatPhoneNumber = (value: string) => {
    // Remove all non-digits
    const digits = value.replace(/\D/g, '');
    
    // Format as (XXX) XXX XXXX
    if (digits.length <= 3) {
      return digits.length > 0 ? `(${digits}` : '';
    } else if (digits.length <= 6) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    } else {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
    }
  };
  
  // Check if phone is valid (10 digits)
  const isValidPhone = (p: string) => {
    const digits = p.replace(/\D/g, '');
    return digits.length === 10;
  };

  const handlePhoneChange = (value: string) => {
    setPhone(formatPhoneNumber(value));
    setPhoneExists(false);
  };
  
  // Check if email exists when user finishes typing
  useEffect(() => {
    if (!email.trim() || !email.includes('@') || mode !== 'register') return;
    
    const timeoutId = setTimeout(async () => {
      setCheckingEmail(true);
      try {
        const res = await api.get(`/auth/check-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
        setEmailExists(res.exists);
      } catch (e) {
        console.error('Email check failed:', e);
      } finally {
        setCheckingEmail(false);
      }
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [email, mode]);

  // Check if phone exists when user finishes typing
  useEffect(() => {
    if (!phone.trim() || !isValidPhone(phone) || mode !== 'register') return;
    
    const timeoutId = setTimeout(async () => {
      setCheckingPhone(true);
      try {
        const res = await api.get(`/auth/check-phone?phone=${encodeURIComponent(phone.trim())}`);
        setPhoneExists(res.exists);
      } catch (e) {
        console.error('Phone check failed:', e);
      } finally {
        setCheckingPhone(false);
      }
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [phone, mode]);

  // Handle direct navigation to login or register
  useEffect(() => {
    if (params.mode === 'login') {
      setMode('login');
    } else if (params.mode === 'register') {
      setMode('signup-role');
      setRole('client');
    }
  }, [params.mode]);

  if (loading) {
    return (
      <View style={s.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  if (user) return <Redirect href="/(tabs)/home" />;

  const handleLogin = async () => {
    if (!email || !password) { setError('Please fill in all fields'); return; }
    setSubmitting(true); setError('');
    try { await login(email, password, keepLoggedIn); }
    catch (e: any) { setError(e.message || 'Login failed'); }
    finally { setSubmitting(false); }
  };

  const handleGuestBrowse = async () => {
    // Set guest mode via context and navigate to home
    await setGuestMode();
    router.replace('/(tabs)/home');
  };

  const validSignupEmail = /^[^\s@]+@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/.test(email.trim());
  const validSignupPhone = !phone.trim() || /^(?:1)?[2-9]\d{2}[2-9]\d{6}$/.test(phone.replace(/\D/g,''));
  const signupReady = name.trim().length >= 2 && password.length >= 6 && validSignupEmail && validSignupPhone && !emailExists && !phoneExists && !checkingEmail && !checkingPhone;
  const handleRegister = async () => {
    if (name.trim().length < 2 || password.length < 6) { setError('Enter your full name and a password of at least 6 characters'); return; }
    if (!validSignupEmail || !validSignupPhone) { setError('Please enter valid contact details'); return; }
    if (!name || !email || !password) { setError('Please fill in all required fields'); return; }
    if (role === 'contractor' && !contractorType) { setError('Please select your trade'); return; }
    if (role === 'contractor' && !acceptedTerms) { setError('You must accept the Terms of Service and Privacy Policy'); return; }
    if (emailExists) { setError('This email is already registered. Please login instead.'); return; }
    if (phoneExists) { setError('This phone number is already registered. Please login instead.'); return; }
    setSubmitting(true); setError('');
    try {
      await register({
        name, email, phone: phone || '', password, role,
        contractor_type: role === 'contractor' ? contractorType : undefined,
        bio,
        accepted_terms: acceptedTerms,
      });
      // After registration, redirect to email verification (phone will be verified after email if provided)
      router.push({ pathname: '/verify-email', params: { email, type: 'email', phone: phone || '' } });
    } catch (e: any) { setError(e.message || 'Registration failed'); }
    finally { setSubmitting(false); }
  };

  const filteredTypes = CONTRACTOR_TYPES.filter(t =>
    t.toLowerCase().includes(typeSearch.toLowerCase())
  );

  // Welcome screen
  if (mode === 'welcome') {
    return (
      <SafeAreaView style={{flex:1,backgroundColor:'#FAF6F2'}} edges={['bottom']}>
        <ScrollView bounces={false} contentContainerStyle={{flexGrow:1}}>
          <LinearGradient colors={['#F45C08','#FF8A36']} style={{borderBottomLeftRadius:36,borderBottomRightRadius:36,overflow:'hidden'}}>
            <SafeAreaView edges={['top']} style={{paddingHorizontal:24,paddingTop:24,paddingBottom:34,alignItems:'center'}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
                <Ionicons name="home-outline" size={40} color="white"/>
                <Text style={{fontSize:25,fontWeight:'800',color:'white'}}>MiPropertyGuru</Text>
              </View>
              <View style={{marginTop:30,width:116,height:116,borderRadius:58,backgroundColor:'#FFFFFF26',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#FFFFFF55'}}>
                <Ionicons name="home-outline" size={58} color="white"/>
                <View style={{position:'absolute',bottom:0,right:0,width:42,height:42,borderRadius:21,backgroundColor:'white',alignItems:'center',justifyContent:'center'}}><Ionicons name="construct-outline" size={23} color="#FF6A00"/></View>
              </View>
              <Text style={{fontSize:32,fontWeight:'800',color:'white',textAlign:'center',marginTop:22,lineHeight:38}}>Your home,{'\n'}our experts.</Text>
              <Text style={{fontSize:15,lineHeight:22,color:'white',textAlign:'center',marginTop:12,maxWidth:310}}>Connecting local professionals with people who need their skills.</Text>
            </SafeAreaView>
          </LinearGradient>
          <View style={{flex:1,padding:24,justifyContent:'center',gap:12}}>
            {([{icon:'home-outline',title:'Find local professionals',detail:'Get help with repairs, renovations and more.'},{icon:'briefcase-outline',title:'Find your next job',detail:'Connect with clients looking for your services.'}] as const).map(item=>
              <View key={item.title} style={{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'white',borderWidth:1,borderColor:'#E5E7EB',borderRadius:16,padding:15}}>
                <View style={{width:46,height:46,borderRadius:13,backgroundColor:'#FFF3EB',alignItems:'center',justifyContent:'center'}}><Ionicons name={item.icon} size={25} color="#FF6A00"/></View>
                <View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'700',color:'#1A1A1A'}}>{item.title}</Text><Text style={{fontSize:13,lineHeight:19,color:'#6B7280',marginTop:3}}>{item.detail}</Text></View>
              </View>
            )}
            <TouchableOpacity testID="get-started-btn" onPress={()=>setMode('choose')} style={{backgroundColor:'#FF6A00',borderRadius:14,paddingVertical:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,marginTop:10}}>
              <Text style={{fontSize:17,fontWeight:'700',color:'white'}}>Get Started</Text><Ionicons name="arrow-forward" size={20} color="white"/>
            </TouchableOpacity>
            <TouchableOpacity testID="go-login-btn" onPress={()=>setMode('login')} style={{paddingVertical:14,alignItems:'center',borderRadius:14,borderWidth:1,borderColor:'#FF6A00',backgroundColor:'white'}}>
              <Text style={{fontSize:16,fontWeight:'700',color:'#FF6A00'}}>Log In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─── LOGIN SCREEN ───
  if (mode === 'login') {
    return (
      <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:'#FAF6F2'}}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,paddingBottom:32}}>
            <LinearGradient colors={['#F45C08','#FF8A36']} style={{borderBottomLeftRadius:36,borderBottomRightRadius:36,overflow:'hidden'}}>
              <SafeAreaView edges={['top']} style={{paddingHorizontal:24,paddingTop:16,paddingBottom:38}}>
                <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
                  <TouchableOpacity testID="back-to-welcome" accessibilityLabel="Go back" onPress={()=>setMode('welcome')} style={{width:44,height:44,borderRadius:14,backgroundColor:'#FFFFFF26',alignItems:'center',justifyContent:'center'}}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity>
                  <Ionicons name="home-outline" size={30} color="white"/>
                  <View style={{flex:1}}><Text style={{fontSize:22,fontWeight:'800',color:'white'}}>MiPropertyGuru</Text><Text style={{fontSize:12,color:'white'}}>Your home, our experts.</Text></View>
                </View>
                <Text style={{fontSize:34,fontWeight:'800',color:'white',marginTop:30}}>Welcome back!</Text>
                <Text style={{fontSize:16,color:'white',marginTop:8}}>Sign in to your account to get started.</Text>
              </SafeAreaView>
            </LinearGradient>
            <View style={{paddingHorizontal:24,paddingTop:24}}>
              <View style={{backgroundColor:'white',borderRadius:24,borderWidth:1,borderColor:'#EDE3DB',padding:20}}>
                {error ? <Text style={s.errorText}>{error}</Text> : null}
                <Text style={s.label}>Email address</Text>
                <View style={s.loginField}><Ionicons name="mail-outline" size={22} color="#F46B18"/><TextInput testID="login-email" style={s.loginInput} placeholder="your@email.com" placeholderTextColor="#9A918B" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email"/></View>
                <Text style={[s.label,{marginTop:18}]}>Password</Text>
                <View style={s.loginField}><Ionicons name="lock-closed-outline" size={22} color="#F46B18"/><TextInput testID="login-password" style={s.loginInput} placeholder="Enter password" placeholderTextColor="#9A918B" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password"/></View>
                <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:8,marginTop:18}}>
                  <TouchableOpacity style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8}} onPress={()=>setKeepLoggedIn(!keepLoggedIn)}><View style={[s.keepLoggedInCheckbox,keepLoggedIn&&s.keepLoggedInCheckboxActive]}>{keepLoggedIn&&<Ionicons name="checkmark" size={14} color="white"/>}</View><Text style={{fontSize:13,color:'#514B47'}}>Keep me logged in</Text></TouchableOpacity>
                  <TouchableOpacity onPress={()=>router.push('/forgot-password')}><Text style={{fontSize:13,fontWeight:'700',color:'#E85B0A'}}>Forgot password?</Text></TouchableOpacity>
                </View>
                <TouchableOpacity testID="login-submit-btn" onPress={handleLogin} disabled={submitting} style={{marginTop:18,borderRadius:16,overflow:'hidden',opacity:submitting?0.7:1}}>
                  <LinearGradient colors={['#FF8A36','#F45C08']} start={{x:0,y:0}} end={{x:1,y:1}} style={{paddingVertical:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10}}>{submitting?<ActivityIndicator color="white"/>:<><Text style={{fontSize:17,fontWeight:'800',color:'white'}}>Sign in</Text><Ionicons name="arrow-forward" size={21} color="white"/></>}</LinearGradient>
                </TouchableOpacity>
              </View>
              <View style={{marginTop:20,padding:18,borderRadius:20,backgroundColor:'#FFF0E5',alignItems:'center',gap:12}}>
                <Text style={{fontSize:15,color:'#514B47'}}>New to MiPropertyGuru?</Text>
                <TouchableOpacity testID="go-register-btn" onPress={()=>{setMode('signup-role');setError('');}} style={{width:'100%',paddingVertical:13,borderRadius:12,borderWidth:1,borderColor:'#F46B18',backgroundColor:'white',alignItems:'center'}}><Text style={{fontSize:15,fontWeight:'800',color:'#E85B0A'}}>Create an account</Text></TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Choose role screen
  if (mode === 'choose') {
    return (
      <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:'#FAF6F2'}}>
        <ScrollView bounces={false} contentContainerStyle={{flexGrow:1}}>
          <LinearGradient colors={['#F45C08','#FF8A36']} style={{borderBottomLeftRadius:36,borderBottomRightRadius:36}}>
            <SafeAreaView edges={['top']} style={{paddingHorizontal:24,paddingTop:20,paddingBottom:34}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
                <TouchableOpacity accessibilityLabel="Go back" onPress={()=>setMode('welcome')} style={{width:44,height:44,borderRadius:14,backgroundColor:'#FFFFFF26',alignItems:'center',justifyContent:'center'}}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity>
                <Ionicons name="home-outline" size={32} color="white"/>
                <Text style={{fontSize:22,fontWeight:'800',color:'white',flex:1}}>MiPropertyGuru</Text>
              </View>
              <Text style={{fontSize:30,fontWeight:'800',color:'white',marginTop:32,lineHeight:36}}>How can we help you?</Text>
              <Text style={{fontSize:15,lineHeight:22,color:'white',marginTop:10}}>Choose how you would like to use MiPropertyGuru.</Text>
            </SafeAreaView>
          </LinearGradient>
          <View style={{padding:24,flex:1,justifyContent:'center',gap:16}}>
            {([{icon:'home-outline',title:'Client',headline:'I need a professional',detail:'Find local experts and get help with your home projects.',action:handleGuestBrowse},{icon:'construct-outline',title:'Contractor',headline:'I offer professional services',detail:'Connect with local clients and find new job opportunities.',action:()=>router.push('/contractor-register')}] as const).map(item=>
              <TouchableOpacity key={item.title} accessibilityRole="button" onPress={item.action} activeOpacity={0.8} style={{backgroundColor:'white',borderRadius:20,borderWidth:1,borderColor:'#E5E7EB',padding:20,gap:12}}>
                <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
                  <View style={{width:54,height:54,borderRadius:16,backgroundColor:'#FFF3EB',alignItems:'center',justifyContent:'center'}}><Ionicons name={item.icon} size={29} color="#FF6A00"/></View>
                  <View style={{width:34,height:34,borderRadius:17,backgroundColor:'#FFF3EB',alignItems:'center',justifyContent:'center'}}><Ionicons name="arrow-forward" size={19} color="#FF6A00"/></View>
                </View>
                <View><Text style={{fontSize:22,fontWeight:'800',color:'#1A1A1A'}}>{item.title}</Text><Text style={{fontSize:15,fontWeight:'600',color:'#1A1A1A',marginTop:4}}>{item.headline}</Text><Text style={{fontSize:14,lineHeight:20,color:'#6B7280',marginTop:5}}>{item.detail}</Text></View>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={()=>setMode('login')} style={{paddingVertical:16,alignItems:'center',marginTop:8}}>
              <Text style={{fontSize:15,color:'#6B7280'}}>Already have an account? <Text style={{fontWeight:'700',color:'#FF6A00'}}>Log In</Text></Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

    if (mode === 'signup-role') {
    return <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:'#FAF6F2'}}>
      <ScrollView contentContainerStyle={{flexGrow:1,paddingBottom:32}}>
        <LinearGradient colors={['#F45C08','#FF8A36']} style={{borderBottomLeftRadius:36,borderBottomRightRadius:36}}>
          <SafeAreaView edges={['top']} style={{paddingHorizontal:24,paddingTop:16,paddingBottom:32}}>
            <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
              <TouchableOpacity accessibilityLabel="Go back" onPress={()=>setMode('welcome')} style={{width:44,height:44,borderRadius:14,backgroundColor:'#FFFFFF26',alignItems:'center',justifyContent:'center'}}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity>
              <Ionicons name="home-outline" size={30} color="white"/>
              <View style={{flex:1}}><Text style={{fontSize:22,fontWeight:'800',color:'white'}}>MiPropertyGuru</Text><Text style={{fontSize:12,color:'white'}}>Your home, our experts.</Text></View>
            </View>
            <Text style={{fontSize:32,fontWeight:'800',color:'white',marginTop:24}}>Let's get started</Text>
            <Text style={{fontSize:15,color:'white',marginTop:7}}>Choose the account that fits your needs.</Text>
          </SafeAreaView>
        </LinearGradient>
        <View style={{padding:24,gap:16}}>
          <Text style={{fontSize:22,fontWeight:'800',color:'#171717'}}>How will you use MiPropertyGuru?</Text>
          {([{role:'client',icon:'home-outline',title:'Client',headline:'I need a professional',detail:'Find local contractors, post jobs and get help with your home.',action:()=>{setRole('client');setError('');setMode('register');}},{role:'contractor',icon:'construct-outline',title:'Contractor',headline:'I offer professional services',detail:'Showcase your skills, connect with clients and find new jobs.',action:()=>router.push('/contractor-register')}] as const).map(item=>
            <TouchableOpacity key={item.role} testID={'role-'+item.role+'-btn'} accessibilityRole="button" onPress={item.action} style={{backgroundColor:'white',borderRadius:22,borderWidth:1,borderColor:'#EDE3DB',padding:20,gap:12}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{width:54,height:54,borderRadius:16,backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center'}}><Ionicons name={item.icon} size={28} color="#F45C08"/></View><View style={{flex:1}}><Text style={{fontSize:21,fontWeight:'800',color:'#171717'}}>{item.title}</Text><Text style={{fontSize:14,fontWeight:'600',color:'#E85B0A'}}>{item.headline}</Text></View><Ionicons name="arrow-forward" size={23} color="#F45C08"/></View>
              <Text style={{fontSize:15,lineHeight:22,color:'#615B56'}}>{item.detail}</Text>
            </TouchableOpacity>)}
          <TouchableOpacity onPress={()=>{setError('');setMode('login');}} style={{alignItems:'center',padding:12}}><Text style={{color:'#615B56'}}>Already have an account? <Text style={{color:'#E85B0A',fontWeight:'700'}}>Sign in</Text></Text></TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>;
  }

// ─── REGISTER SCREEN ───
  return (
    <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:'#FAF6F2'}}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.flex}>
        <ScrollView contentContainerStyle={{flexGrow:1,paddingBottom:32}} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={['#F45C08','#FF8A36']} style={{borderBottomLeftRadius:36,borderBottomRightRadius:36}}>
            <SafeAreaView edges={['top']} style={{paddingHorizontal:24,paddingTop:16,paddingBottom:30}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
                <TouchableOpacity testID="back-to-welcome-reg" accessibilityLabel="Go back" onPress={()=>setMode('signup-role')} style={{width:44,height:44,borderRadius:14,backgroundColor:'#FFFFFF26',alignItems:'center',justifyContent:'center'}}><Ionicons name="arrow-back" size={24} color="white"/></TouchableOpacity>
                <Ionicons name="home-outline" size={30} color="white"/>
                <View style={{flex:1}}><Text style={{fontSize:22,fontWeight:'800',color:'white'}}>MiPropertyGuru</Text><Text style={{fontSize:12,color:'white'}}>Your home, our experts.</Text></View>
              </View>
              <Text style={{fontSize:32,fontWeight:'800',color:'white',marginTop:24}}>Create your client account</Text>
              <Text style={{fontSize:15,color:'white',marginTop:7}}>Find trusted professionals for your home.</Text>
            </SafeAreaView>
          </LinearGradient>
          <View style={{padding:20}}>
          {error ? <Text style={s.errorText}>{error}</Text> : null}

          <View style={{backgroundColor:'white',borderRadius:24,borderWidth:1,borderColor:'#EDE3DB',padding:18}}>
          <View style={s.inputGroup}>
            <Text style={s.label}>Full Name <Text style={{color:"#DC2626"}}>*</Text></Text>
            <View style={[s.loginField,null]}><Ionicons name="person-outline" size={21} color="#F46B18"/><TextInput testID="register-name" style={s.loginInput} placeholder="John Smith"
              placeholderTextColor="#9A918B" value={name} onChangeText={setName} /></View>
          </View>
          <View style={s.inputGroup}>
            <Text style={[s.label, emailExists && s.labelError]}>
              Email <Text style={{color:"#DC2626"}}>*</Text> {emailExists && <Text style={s.errorLabel}>*Already in use</Text>}
            </Text>
            <View style={[s.loginField,(emailExists|| (!!email.trim()&&!validSignupEmail))&&s.inputError]}><Ionicons name="mail-outline" size={21} color="#F46B18"/><TextInput testID="register-email" style={s.loginInput} placeholder="your@email.com"
              placeholderTextColor="#9A918B" value={email} onChangeText={(t) => { setEmail(t); setEmailExists(false); }}
              keyboardType="email-address" autoCapitalize="none" /></View>
            {!!email.trim()&&!validSignupEmail&&<Text style={s.existsErrorText}>Enter a valid email address.</Text>}
            {emailExists && (
              <Text style={s.existsErrorText}>This email is already registered. Please login instead.</Text>
            )}
            {checkingEmail && (
              <Text style={s.checkingText}>Checking availability...</Text>
            )}
          </View>
          <View style={s.inputGroup}>
            <View style={s.labelRow}>
              <Text style={[s.label, phoneExists && s.labelError]}>Phone Number</Text>
              <Text style={s.optionalLabel}>(Optional)</Text>
            </View>
            <View style={[s.loginField,(phoneExists||!validSignupPhone)&&s.inputError]}><Ionicons name="call-outline" size={21} color="#F46B18"/><TextInput testID="register-phone" style={s.loginInput} placeholder="(555) 555 5555"
              placeholderTextColor="#9A918B" value={phone} onChangeText={handlePhoneChange}
              keyboardType="phone-pad" maxLength={14} /></View>
            {!validSignupPhone?<Text style={s.existsErrorText}>Enter a valid 10-digit phone number.</Text>:<Text style={s.hintText}>Verification required if provided</Text>}
            {phoneExists && (
              <Text style={s.existsErrorText}>This phone number is already registered. Please login instead.</Text>
            )}
            {checkingPhone && (
              <Text style={s.checkingText}>Checking availability...</Text>
            )}
          </View>
          <View style={s.inputGroup}>
            <Text style={s.label}>Password <Text style={{color:"#DC2626"}}>*</Text></Text>
            <View style={[s.loginField,null]}><Ionicons name="lock-closed-outline" size={21} color="#F46B18"/><TextInput testID="register-password" style={s.loginInput} placeholder="At least 6 characters"
              placeholderTextColor="#9A918B" value={password} onChangeText={setPassword}
              secureTextEntry /></View>
          </View>

          {role === 'contractor' && (
            <>
              <View style={s.inputGroup}>
                <Text style={s.label}>Your Trade *</Text>
                <TouchableOpacity testID="contractor-type-picker" style={s.pickerBtn} onPress={() => setShowTypePicker(true)}>
                  <Text style={contractorType ? s.pickerText : s.pickerPlaceholder}>
                    {contractorType || 'Select your trade'}
                  </Text>
                  <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <View style={s.inputGroup}>
                <Text style={s.label}>Short Bio</Text>
                <TextInput testID="register-bio" style={[s.input, s.bioInput]} placeholder="Describe your experience..."
                  placeholderTextColor={colors.placeholder} value={bio} onChangeText={setBio}
                  multiline numberOfLines={3} textAlignVertical="top" />
              </View>
              
              {/* Terms and Privacy Agreement */}
              <View style={s.termsContainer}>
                <TouchableOpacity 
                  style={s.checkboxRow} 
                  onPress={() => setAcceptedTerms(!acceptedTerms)}
                  activeOpacity={0.7}
                >
                  <View style={[s.checkbox, acceptedTerms && s.checkboxChecked]}>
                    {acceptedTerms && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </View>
                  <Text style={s.termsText}>
                    I agree to the{' '}
                    <Text style={s.termsLink} onPress={() => router.push('/terms')}>Terms of Service</Text>
                    {' '}and{' '}
                    <Text style={s.termsLink} onPress={() => router.push('/privacy')}>Privacy Policy</Text>
                  </Text>
                </TouchableOpacity>
                <Text style={s.termsDisclaimer}>
                  I understand that MiPropertyGuru connects clients with contractors only. All work, payments, and responsibilities are between the client and contractor. MiPropertyGuru is not liable for any work performed or disputes.
                </Text>
              </View>
            </>
          )}

          <TouchableOpacity testID="register-submit-btn" onPress={handleRegister} disabled={submitting||!signupReady} style={{marginTop:8,borderRadius:16,overflow:'hidden',opacity:submitting||!signupReady?0.5:1}}>
            <LinearGradient colors={['#FF8A36','#F45C08']} start={{x:0,y:0}} end={{x:1,y:1}} style={{paddingVertical:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10}}>{submitting?<ActivityIndicator color="white"/>:<><Text style={{fontSize:17,fontWeight:'800',color:'white'}}>Create account</Text><Ionicons name="arrow-forward" size={21} color="white"/></>}</LinearGradient>
          </TouchableOpacity>
          </View>
          <TouchableOpacity testID="go-login-from-register" style={s.linkBtn} onPress={() => { setMode('login'); setError(''); }}>
            <Text style={s.linkText}>Already have an account? <Text style={s.linkBold}>Log In</Text></Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={showTypePicker} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalContent}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Select Your Trade</Text>
              <TouchableOpacity testID="close-type-picker" onPress={() => setShowTypePicker(false)}>
                <Ionicons name="close" size={28} color={colors.secondary} />
              </TouchableOpacity>
            </View>
            <TextInput testID="type-search-input" style={s.searchInput} placeholder="Search trades..."
              placeholderTextColor={colors.placeholder} value={typeSearch} onChangeText={setTypeSearch} />
            <FlatList
              data={filteredTypes}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity testID={`type-${item.toLowerCase().replace(/\s/g, '-')}`}
                  style={[s.typeItem, contractorType === item && s.typeItemActive]}
                  onPress={() => { setContractorType(item); setShowTypePicker(false); setTypeSearch(''); }}>
                  <Text style={[s.typeText, contractorType === item && s.typeTextActive]}>{item}</Text>
                  {contractorType === item && <Ionicons name="checkmark" size={22} color={colors.primary} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  signupRole:{flex:1,padding:14,borderRadius:16,borderWidth:1.5,borderColor:"#E7DCD4",backgroundColor:"white",alignItems:"center"},
  signupRoleActive:{borderColor:"#FF6A00",backgroundColor:"#FFF0E5"},
  signupRoleTextActive:{color:"#E85B0A"},
  loginField:{flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#E7DCD4',borderRadius:14,backgroundColor:'#FFFCFA',paddingHorizontal:14,minHeight:56},
  loginInput:{flex:1,minWidth:0,fontSize:16,color:'#171717',paddingVertical:15},
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: colors.paper },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.paper },

  // ── Welcome Screen (Van-inspired) ──
  welcomeContainer: { flex: 1 },
  welcomeOrange: {
    flex: 1.1, backgroundColor: colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  welcomeOrangeInner: { alignItems: 'center', paddingHorizontal: spacing.l },
  registerNow: {
    fontSize: 16, fontWeight: '800', color: colors.paper, letterSpacing: 2,
    marginBottom: spacing.m, opacity: 0.9,
  },
  taglineBox: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.s,
    marginTop: spacing.l, backgroundColor: 'rgba(0,0,0,0.12)',
    paddingHorizontal: spacing.m, paddingVertical: spacing.s + 2, borderRadius: radius.m,
  },
  taglineText: {
    fontSize: 16, fontWeight: '600', color: colors.paper, textAlign: 'center', lineHeight: 22,
  },
  welcomeDark: {
    flex: 0.7, backgroundColor: colors.secondary,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.l,
  },
  servicesText: {
    fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.7)', textAlign: 'center',
    letterSpacing: 0.8, lineHeight: 20, marginBottom: spacing.l,
  },
  welcomeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.s,
    backgroundColor: colors.primary, borderRadius: radius.l,
    paddingVertical: 16, paddingHorizontal: 40,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
  },
  welcomeBtnText: { fontSize: 18, fontWeight: '700', color: colors.secondary },
  welcomeLoginBtn: { marginTop: spacing.m, paddingVertical: spacing.s },
  welcomeLoginText: { fontSize: 14, color: 'rgba(255,255,255,0.6)' },
  welcomeLoginBold: { fontWeight: '600', color: colors.primary },

  // ── Logo ──
  logoHouse: {
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 3, borderRadius: 18,
  },
  logoHouseLg: { width: 68, height: 68 },
  logoHouseSm: { width: 44, height: 44, borderWidth: 2, borderRadius: 12 },
  logoLeaf: { position: 'absolute' },
  logoLeafLg: { top: -10, right: -8 },
  logoLeafSm: { top: -7, right: -5 },
  logoTextRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: spacing.xs },
  logoMi: { fontSize: 20, fontWeight: '300', color: colors.logoYellow },
  logoMiLg: { fontSize: 28 },
  logoProperty: { fontSize: 20, fontWeight: '300', color: colors.paper },
  logoPropertyLg: { fontSize: 28 },
  logoGuru: { fontSize: 28, fontWeight: '800', color: colors.paper, letterSpacing: 2 },
  logoGuruLg: { fontSize: 38 },

  // ── Forms ──
  formLogoRow: { alignItems: 'center', marginBottom: spacing.m },
  backBtn: { marginBottom: spacing.m, width: 44, height: 44, justifyContent: 'center' },
  formScroll: { paddingHorizontal: spacing.l, paddingTop: spacing.m, paddingBottom: spacing.xxl },
  formTitle: { fontSize: 30, fontWeight: '700', color: colors.secondary, marginBottom: spacing.xs },
  formSubtitle: { fontSize: 16, color: colors.textSecondary, marginBottom: spacing.l },
  errorText: {
    fontSize: 14, color: colors.error, backgroundColor: '#FFF0F0',
    paddingHorizontal: spacing.m, paddingVertical: spacing.s, borderRadius: radius.s, marginBottom: spacing.m,
  },
  inputGroup: { marginBottom: spacing.m },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  label: { fontSize: 14, fontWeight: '600', color: colors.secondary, marginBottom: spacing.xs },
  labelError: { color: '#EF4444' },
  errorLabel: { color: '#EF4444', fontWeight: '400', fontSize: 12 },
  optionalLabel: { fontSize: 12, color: colors.textSecondary, marginLeft: 6, fontWeight: '400' },
  hintText: { fontSize: 11, color: colors.textSecondary, marginTop: 4, fontStyle: 'italic' },
  existsErrorText: { fontSize: 12, color: '#EF4444', marginTop: 6, fontWeight: '600' },
  checkingText: { fontSize: 11, color: colors.textSecondary, marginTop: 4, fontStyle: 'italic' },
  inputError: { borderColor: '#EF4444', borderWidth: 2 },
  input: {
    backgroundColor: colors.background, borderRadius: radius.s, paddingHorizontal: spacing.m,
    paddingVertical: 14, fontSize: 17, color: colors.textPrimary, borderWidth: 1, borderColor: 'transparent',
  },
  bioInput: { height: 80, paddingTop: 14 },
  primaryBtn: {
    backgroundColor: colors.primary, borderRadius: radius.l, paddingVertical: 16,
    alignItems: 'center', marginTop: spacing.m,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3, shadowRadius: 4, elevation: 4,
  },
  primaryBtnText: { fontSize: 17, fontWeight: '700', color: colors.paper },
  linkBtn: { alignItems: 'center', paddingVertical: spacing.m },
  linkText: { fontSize: 15, color: colors.textSecondary },
  linkBold: { fontWeight: '600', color: colors.primary },
  sectionLabel: { fontSize: 16, fontWeight: '600', color: colors.secondary, marginBottom: spacing.s, marginTop: spacing.s },
  roleRow: { flexDirection: 'row', gap: spacing.m, marginBottom: spacing.m },
  roleBtn: {
    flex: 1, padding: spacing.m, borderRadius: radius.m, borderWidth: 2,
    borderColor: colors.border, alignItems: 'center',
  },
  roleBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleBtnText: { fontSize: 16, fontWeight: '600', color: colors.secondary, marginTop: spacing.xs },
  roleBtnTextActive: { color: colors.paper },
  roleDesc: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  roleDescActive: { color: 'rgba(255,255,255,0.8)' },
  feeNotice: {
    flexDirection: 'row', backgroundColor: '#FFF4E6', borderRadius: radius.s,
    padding: spacing.m, marginBottom: spacing.m, gap: spacing.s, alignItems: 'flex-start',
    borderLeftWidth: 3, borderLeftColor: colors.primary,
  },
  feeText: { flex: 1, fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  pickerBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.background, borderRadius: radius.s, paddingHorizontal: spacing.m,
    paddingVertical: 14, borderWidth: 1, borderColor: 'transparent',
  },
  pickerText: { fontSize: 17, color: colors.textPrimary },
  pickerPlaceholder: { fontSize: 17, color: colors.placeholder },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: colors.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    maxHeight: '70%', paddingBottom: spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: spacing.m, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: colors.secondary },
  searchInput: {
    margin: spacing.m, backgroundColor: colors.background, borderRadius: radius.s,
    paddingHorizontal: spacing.m, paddingVertical: 12, fontSize: 16, color: colors.textPrimary,
  },
  typeItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: spacing.m, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  typeItemActive: { backgroundColor: '#FFF4E6' },
  typeText: { fontSize: 16, color: colors.secondary },
  typeTextActive: { fontWeight: '600', color: colors.primary },
  demoHint: { alignItems: 'center', marginTop: spacing.s },
  demoText: { fontSize: 12, color: colors.textDisabled },
  
  // Terms and checkbox styles
  termsContainer: { marginTop: spacing.m, marginBottom: spacing.s },
  checkboxRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  checkbox: { 
    width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.border,
    justifyContent: 'center', alignItems: 'center', marginTop: 2,
  },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  termsText: { flex: 1, fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  termsLink: { color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
  termsDisclaimer: { 
    fontSize: 12, color: colors.textDisabled, lineHeight: 18, marginTop: spacing.s, 
    marginLeft: 32, fontStyle: 'italic',
  },
  
  // Forgot password
  forgotBtn: { alignItems: 'center', paddingVertical: spacing.s },
  forgotText: { fontSize: 14, color: colors.primary, fontWeight: '500' },
  
  // Keep me logged in
  keepLoggedInRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: spacing.s, 
    marginTop: spacing.s,
    marginBottom: spacing.s,
  },
  keepLoggedInCheckbox: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: colors.border,
    justifyContent: 'center', alignItems: 'center',
  },
  keepLoggedInCheckboxActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  keepLoggedInText: { fontSize: 14, color: colors.textSecondary },
  
  // Choose Role Screen
  chooseContainer: {
    flex: 1,
    padding: spacing.l,
    backgroundColor: colors.background,
  },
  chooseLogoRow: {
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.xl,
  },
  chooseTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.secondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  chooseSubtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  chooseButtonsContainer: {
    gap: spacing.m,
  },
  chooseClientBtn: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    padding: spacing.l,
    alignItems: 'center',
    gap: spacing.xs,
  },
  chooseClientBtnText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.paper,
  },
  chooseClientBtnSubtext: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  chooseContractorBtn: {
    backgroundColor: '#C45500', // Darker orange
    borderRadius: 16,
    padding: spacing.l,
    alignItems: 'center',
    gap: spacing.xs,
  },
  chooseContractorBtnText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.paper,
  },
  chooseContractorBtnSubtext: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  chooseLoginLink: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  chooseLoginText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  chooseLoginBold: {
    fontWeight: '700',
    color: colors.primary,
  },
});
