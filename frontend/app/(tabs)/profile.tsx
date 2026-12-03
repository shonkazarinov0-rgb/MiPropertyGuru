import PortfolioProjects from '../../src/components/PortfolioProjects';
import { pickWorkPhoto as selectWorkPhoto } from '../../src/photos/pickWorkPhoto';
import ContractorLanguages from '../../src/components/ContractorLanguages';
import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, Switch, TextInput,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, Image,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import ProfilePhotoCrop, {selectProfilePhoto} from '../../src/photos/ProfilePhotoCrop';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { TRADES, getTradeIcon } from '../../src/constants/trades';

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
  border: '#E5E7EB',
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, refreshUser, switchMode, isClientMode, isContractorMode } = useAuth();

  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [liveLocation, setLiveLocation] = useState(false);
  const [phoneVisible, setPhoneVisible] = useState(user?.phone_visible !== false);
  const [serviceRadius, setServiceRadius] = useState(user?.service_radius || 50);
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [originalPhone, setOriginalPhone] = useState(user?.phone || '');
  const [editTrades, setEditTrades] = useState<string[]>(user?.trades || []);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showPhoneVerifyModal, setShowPhoneVerifyModal] = useState(false);
  const [phoneVerifyCode, setPhoneVerifyCode] = useState('');
  const [phoneToVerify, setPhoneToVerify] = useState('');
  const [sendingPhoneCode, setSendingPhoneCode] = useState(false);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [pendingNameUpdate, setPendingNameUpdate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showAddLocation, setShowAddLocation] = useState(false);
  const [locationName, setLocationName] = useState('');
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [showAddPortfolio, setShowAddPortfolio] = useState(false);
  const [portfolioTitle, setPortfolioTitle] = useState('');
  const [portfolioDesc, setPortfolioDesc] = useState('');
  const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [licenseNumber, setLicenseNumber] = useState(user?.license_number || '');
  const [licenseType, setLicenseType] = useState(user?.license_type || '');
  const [licenseExpiry, setLicenseExpiry] = useState(user?.license_expiry || '');
  const [licenseImage, setLicenseImage] = useState<string | null>(user?.license_image || null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showEditLocation, setShowEditLocation] = useState(false);
  const [editLocationIndex, setEditLocationIndex] = useState<number>(-1);
  const [editLocationName, setEditLocationName] = useState('');

  useEffect(() => {
    if (user?.is_online !== undefined) setLiveLocation(user.is_online);
  }, [user?.is_online]);

  useEffect(() => {
    if (user?.role === 'contractor') fetchPortfolio();
    if (user?.phone) {
      setEditPhone(user.phone);
      setOriginalPhone(user.phone);
    }
  }, [user]);

  const formatPhoneNumber = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits.length > 0 ? `(${digits}` : '';
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)} ${digits.slice(6, 10)}`;
  };

  const fetchPortfolio = async () => {
    try {
      const res = await api.get(`/portfolio/${user?.id}`);
      setPortfolio(res.portfolio || []);
    } catch {}
  };

  // ── Location Toggle ───────────────────────────────────────────────────────
  const toggleLiveLocation = async (val: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      let lat: number | undefined;
      let lng: number | undefined;

      if (val) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
              'Location Permission Required',
              'Please enable location access in your device Settings to share your live location.',
              [{ text: 'OK' }]
          );
          setLiveLocation(false);
          setSaving(false);
          return;
        }

        const locationPromise = Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Location request timed out')), 8000)
        );

        const loc = await Promise.race([locationPromise, timeoutPromise]);
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      }

      await api.put('/contractors/online-status', {
        is_online: val,
        current_lat: lat ?? null,
        current_lng: lng ?? null,
      });
      setLiveLocation(val);
      await refreshUser();
    } catch (e: any) {
      console.error('toggleLiveLocation error:', e?.message);
      setLiveLocation(!val);
      Alert.alert('Error', 'Could not update location. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ── Phone Visibility Toggle ───────────────────────────────────────────────
  const togglePhoneVisibility = async (val: boolean) => {
    if (!user?.phone_verified) {
      Alert.alert(
          'Verification Required',
          'Please add and verify your phone number first.',
          [{ text: 'OK' }]
      );
      return;
    }
    if (saving) return;
    setSaving(true);
    const previous = phoneVisible;
    setPhoneVisible(val);
    try {
      await api.put('/contractors/phone-visibility', { phone_visible: val });
      await refreshUser();
    } catch (e: any) {
      console.error('togglePhoneVisibility error:', e?.message);
      setPhoneVisible(previous);
      const isServerDown = e?.response?.status >= 500;
      const isTimeout = e?.code === 'ECONNABORTED' || e?.message?.includes('timeout');
      if (isServerDown || isTimeout) {
        Alert.alert('Server Starting Up', 'Please wait a moment and try again.');
      } else {
        Alert.alert('Error', 'Could not update phone visibility. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const updateServiceRadius = async (value: number) => {
    setServiceRadius(value);
    try {
      await api.put('/contractors/service-radius', { service_radius: value });
      await refreshUser();
    } catch (e: any) {
      console.error('Failed to update service radius:', e.message);
    }
  };

  // ── Phone Verification ────────────────────────────────────────────────────
  const savePhoneNumber = async () => {
    if (editPhone === user?.phone || !editPhone.trim()) return;
    setPhoneToVerify(editPhone);
    setSendingPhoneCode(true);
    try {
      await api.post('/auth/send-phone-code', { phone: editPhone });
      setShowPhoneVerifyModal(true);
      setPhoneVerifyCode('');
    } catch (e: any) {
      Alert.alert('Error', 'Failed to send verification code: ' + (e.message || 'Unknown error'));
    } finally {
      setSendingPhoneCode(false);
    }
  };

  const verifyAndSavePhone = async () => {
    if (phoneVerifyCode.length !== 6) {
      Alert.alert('Error', 'Please enter the 6-digit code');
      return;
    }
    setVerifyingPhone(true);
    try {
      await api.post('/auth/verify-phone', { phone: phoneToVerify, code: phoneVerifyCode });
      if (pendingNameUpdate) {
        await api.put('/users/profile', { name: pendingNameUpdate, phone: phoneToVerify });
        setPendingNameUpdate(null);
      }
      await refreshUser();
      setShowPhoneVerifyModal(false);
      setEditPhone(phoneToVerify);
      setOriginalPhone(phoneToVerify);
      Alert.alert('Success', 'Phone number verified and saved successfully!');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Invalid verification code');
    } finally {
      setVerifyingPhone(false);
    }
  };

  const resendPhoneCode = async () => {
    setSendingPhoneCode(true);
    try {
      await api.post('/auth/send-phone-code', { phone: phoneToVerify });
      Alert.alert('Code Sent', 'A new verification code has been sent to your phone.');
    } catch {
      Alert.alert('Error', 'Failed to resend code');
    } finally {
      setSendingPhoneCode(false);
    }
  };

  // ── Trades ────────────────────────────────────────────────────────────────
  const toggleTrade = (tradeName: string) => {
    if (editTrades.includes(tradeName)) {
      if (editTrades.length > 1) setEditTrades(editTrades.filter(t => t !== tradeName));
    } else if (editTrades.length < 5) {
      setEditTrades([...editTrades, tradeName]);
    }
  };

  const saveTrades = async () => {
    try {
      await api.put('/contractors/profile', { trades: editTrades });
      await refreshUser();
      setShowTradeModal(false);
    } catch (e: any) {
      console.error('Failed to update trades:', e.message);
    }
  };

  // ── Client Profile ────────────────────────────────────────────────────────
  const saveClientProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Error', 'Name is required');
      return;
    }
    if (editPhone.trim() && editPhone !== user?.phone) {
      const digits = editPhone.replace(/\D/g, '');
      if (digits.length !== 10) {
        Alert.alert('Invalid Phone', 'Please enter a valid 10-digit phone number');
        return;
      }
      setPhoneToVerify(editPhone);
      setSendingPhoneCode(true);
      try {
        await api.post('/auth/send-phone-code', { phone: editPhone });
        setShowEditProfile(false);
        setShowPhoneVerifyModal(true);
        setPhoneVerifyCode('');
        setPendingNameUpdate(editName.trim());
      } catch (e: any) {
        Alert.alert('Error', 'Failed to send verification code: ' + (e.message || 'Unknown error'));
      } finally {
        setSendingPhoneCode(false);
      }
      return;
    }
    setSaving(true);
    try {
      await api.put('/users/profile', {
        name: editName.trim(),
        phone: editPhone.trim() || user?.phone || '',
      });
      await refreshUser();
      setShowEditProfile(false);
      Alert.alert('Success', 'Profile updated');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  // ── Work Locations ────────────────────────────────────────────────────────
  const addWorkLocation = async () => {
    if (!locationName.trim()) return;
    setSaving(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      let lat = 40.7128, lng = -74.0060;
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = loc.coords.latitude;
        lng = loc.coords.longitude;
      }
      const newLocs = [...(user?.work_locations || []), { name: locationName, lat, lng }].slice(0, 3);
      await api.put('/contractors/location', { live_location_enabled: liveLocation, work_locations: newLocs });
      await refreshUser();
      setLocationName('');
      setShowAddLocation(false);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const editWorkLocation = async () => {
    if (!editLocationName.trim() || editLocationIndex < 0) return;
    setSaving(true);
    try {
      const updatedLocs = [...(user?.work_locations || [])];
      updatedLocs[editLocationIndex] = { ...updatedLocs[editLocationIndex], name: editLocationName.trim() };
      await api.put('/contractors/location', { live_location_enabled: liveLocation, work_locations: updatedLocs });
      await refreshUser();
      setEditLocationName('');
      setEditLocationIndex(-1);
      setShowEditLocation(false);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteWorkLocation = async (index: number) => {
    Alert.alert('Delete Location', 'Are you sure you want to remove this work location?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            const updatedLocs = (user?.work_locations || []).filter((_: any, i: number) => i !== index);
            await api.put('/contractors/location', { live_location_enabled: liveLocation, work_locations: updatedLocs });
            await refreshUser();
          } catch (e: any) {
            Alert.alert('Error', e.message);
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
  };

  // ── Portfolio ─────────────────────────────────────────────────────────────
  const addPortfolioItem = async () => {
    if (!portfolioTitle.trim()) { Alert.alert('Error', 'Please enter a project title'); return; }
    if (portfolioImages.length === 0) { Alert.alert('Error', 'Please add at least one photo'); return; }
    setSaving(true);
    try {
      await api.post('/portfolio', { title: portfolioTitle, description: portfolioDesc, images: portfolioImages });
      await fetchPortfolio();
      setPortfolioTitle(''); setPortfolioDesc(''); setPortfolioImages([]); setShowAddPortfolio(false);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const pickPortfolioImage = async () => {
    if (pickingPhoto) return;
    if (portfolioImages.length >= 10) {
      console.log('Limit reached: You can add up to 10 photos per portfolio item');
      return;
    }
    
    setPickingPhoto(true);
    try {
      const photoUri = await selectWorkPhoto();
      if (photoUri) setPortfolioImages(previous => [...previous, photoUri].slice(0, 10));
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Could not add photo', error instanceof Error ? error.message : 'Please try selecting the photo again.');
    } finally {
      setPickingPhoto(false);
    }
  };
  
  const removePortfolioImage = (index: number) => setPortfolioImages(portfolioImages.filter((_, i) => i !== index));

  const deletePortfolioItem = async (itemId: string) => {
    Alert.alert('Delete Portfolio Item', 'Are you sure you want to delete this item?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/portfolio/${itemId}`);
            await fetchPortfolio();
          } catch (e: any) {
            Alert.alert('Error', e.message || 'Failed to delete');
          }
        },
      },
    ]);
  };

  // ── License ───────────────────────────────────────────────────────────────
  const pickLicenseImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true, quality: 0.7, base64: true,
      });
      if (!result.canceled && result.assets[0].base64) {
        setLicenseImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (error) {
      console.error('Error picking license image:', error);
    }
  };

  const saveLicense = async () => {
    if (!licenseNumber.trim()) { Alert.alert('Error', 'Please enter a license number'); return; }
    setSaving(true);
    try {
      await api.put('/auth/profile', {
        license_number: licenseNumber.trim(),
        license_type: licenseType.trim(),
        license_expiry: licenseExpiry.trim(),
        license_image: licenseImage,
      });
      await refreshUser();
      setShowLicenseModal(false);
      Alert.alert('Success', 'License information saved');
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to save license');
    } finally {
      setSaving(false);
    }
  };

  // ── Mode Switch ───────────────────────────────────────────────────────────
  const handleModeSwitch = async () => {
    if (user?.role !== 'contractor') return;
    try {
      await switchMode(isContractorMode ? 'client' : 'contractor');
    } catch (e: any) {
      console.error('handleModeSwitch error:', e?.message);
    }
  };

  const [bioOpen,setBioOpen]=useState(false);
  const [bioDraft,setBioDraft]=useState('');
  const openEdit=()=>{setEditName(user?.name||'');setEditPhone(user?.phone||'');setShowEditProfile(true);};
  const [photoMenu,setPhotoMenu]=useState(false);
  const [photoView,setPhotoView]=useState(false);
  const [photoBusy,setPhotoBusy]=useState(false);
  const removePhoto=async()=>{if(photoBusy)return;setPhotoBusy(true);try{await api.put('/contractors/profile',{profile_photo:''});await refreshUser();setPhotoMenu(false);}catch(e:any){Alert.alert('Could not remove photo',e.message);}finally{setPhotoBusy(false);}};
  const [cropPhoto,setCropPhoto]=useState<string|null>(null);
  const initials=(user?.name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'?';
  const changePhoto=async()=>{if(photoBusy)return;setPhotoBusy(true);try{const photo=await selectProfilePhoto();if(photo)setCropPhoto(photo);}catch(e:any){Alert.alert('Could not open photo',e.message);}finally{setPhotoBusy(false);}};
  const saveCroppedPhoto=async(photo:string)=>{setCropPhoto(null);setPhotoBusy(true);try{await api.put('/contractors/profile',{profile_photo:photo});await refreshUser();}catch(e:any){Alert.alert('Could not update photo',e.message);}finally{setPhotoBusy(false);}};
  const isContractor = user?.role === 'contractor';
  const joined=(user as any)?.created_at;
  const memberSince=joined&&!isNaN(new Date(joined).getTime())?new Date(joined).toLocaleDateString('en-US',{month:'short',year:'numeric'}):'—';
  const [clientStats,setClientStats]=useState<any>(null);
  const [preferencesOpen,setPreferencesOpen]=useState(false);
  const [addressOpen,setAddressOpen]=useState(false);
  const [addressDraft,setAddressDraft]=useState('');
  const [alertsEnabled,setAlertsEnabled]=useState(true);
  useEffect(()=>{if(user?.id&&!isContractorMode){api.get('/users/profile-summary').then(data=>{setClientStats(data);setAlertsEnabled(data.notifications_enabled!==false);setAddressDraft(data.service_address||'');}).catch(()=>setClientStats(null));}},[user?.id,isContractorMode]);
  const [experienceOpen,setExperienceOpen]=useState(false);
  const [experienceDraft,setExperienceDraft]=useState('');

  return (
      <SafeAreaView style={s.container} edges={['top']}>
        <ProfilePhotoCrop photo={cropPhoto} onCancel={()=>setCropPhoto(null)} onSave={saveCroppedPhoto}/>
        <Modal visible={photoMenu} transparent animationType="fade" onRequestClose={()=>setPhotoMenu(false)}>
          <View style={{flex:1,backgroundColor:'#000B',justifyContent:'center',alignItems:'center',padding:24}}>
            <TouchableOpacity accessibilityLabel="Close photo options" onPress={()=>setPhotoMenu(false)} style={{position:'absolute',top:55,right:24,padding:10}}><Ionicons name="close" size={28} color="white"/></TouchableOpacity>
            <View style={{width:210,height:210,borderRadius:105,overflow:'hidden',backgroundColor:'#FFF0E5',alignItems:'center',justifyContent:'center',marginBottom:24,borderWidth:3,borderColor:'white'}}>
              {user?.profile_photo?<Image source={{uri:user.profile_photo}} style={{width:'100%',height:'100%'}} resizeMode="cover"/>:<Text style={{fontSize:72,fontWeight:"800",color:colors.primary}}>{initials}</Text>}
            </View>
            <Text style={{color:'white',fontSize:20,fontWeight:'700',marginBottom:24}}>{user?.name}</Text>
            <View style={{width:'100%',maxWidth:320,backgroundColor:'white',borderRadius:18,padding:8}}>
              <TouchableOpacity disabled={photoBusy} onPress={()=>{setPhotoMenu(false);changePhoto();}} style={{padding:16,flexDirection:'row',gap:12,alignItems:'center'}}><Ionicons name="camera-outline" size={22} color={colors.primary}/><Text style={{fontSize:16,color:'#222'}}>{user?.profile_photo?'Change profile photo':'Add profile photo'}</Text></TouchableOpacity>
              {user?.profile_photo?<TouchableOpacity disabled={photoBusy} onPress={removePhoto} style={{padding:16,flexDirection:'row',gap:12,alignItems:'center',borderTopWidth:1,borderTopColor:'#EEE'}}><Ionicons name="trash-outline" size={22} color="#D93838"/><Text style={{fontSize:16,color:'#D93838'}}>{photoBusy?'Removing…':'Remove profile photo'}</Text></TouchableOpacity>:null}
            </View>
          </View>
        </Modal>
        <Modal visible={photoView} animationType="fade" onRequestClose={()=>setPhotoView(false)}>
          <SafeAreaView style={{flex:1,backgroundColor:'#111'}}><TouchableOpacity onPress={()=>setPhotoView(false)} accessibilityLabel="Close photo" style={{alignSelf:'flex-end',padding:18}}><Ionicons name="close" size={28} color="white"/></TouchableOpacity>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={{flex:1,width:'100%'}} resizeMode="contain"/>:null}</SafeAreaView>
        </Modal>
        <ScrollView contentContainerStyle={{paddingBottom:40}}>
        <LinearGradient colors={['#F45C08','#FF8A36']} style={ph.header}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><ExpoImage source={{uri:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 430 150\" preserveAspectRatio=\"none\"><defs><linearGradient id=\"a\" x2=\"1\" y2=\"1\"><stop stop-color=\"#E94A05\"/><stop offset=\".65\" stop-color=\"#FF690D\"/><stop offset=\"1\" stop-color=\"#FF9A36\"/></linearGradient><linearGradient id=\"b\" x2=\"1\" y2=\"1\"><stop stop-color=\"#FFB044\"/><stop offset=\"1\" stop-color=\"#FF620B\"/></linearGradient></defs><path fill=\"url(#a)\" d=\"M0 0H430V150H0Z\"/><path fill=\"url(#b)\" d=\"M0 120C78 75 115 141 190 112S324 5 430 8V150H0Z\"/><path fill=\"#FAF6F2\" d=\"M0 137C100 91 153 149 252 148S365 128 430 115V150H0Z\"/></svg>")}} contentFit="fill" style={StyleSheet.absoluteFill}/></View>
        <View style={ph.row}><Ionicons name="home-outline" size={36} color="white"/><View style={{flex:1}}><Text style={ph.brand}>MiPropertyGuru</Text><Text style={ph.tag}>Your home, our experts.</Text></View>
        <TouchableOpacity onPress={()=>router.push("/(tabs)/home")} accessibilityLabel="Notifications"><Ionicons name={'notifications-outline'} size={25} color="white"/></TouchableOpacity>
        <TouchableOpacity onPress={()=>router.push('/(tabs)/profile')} style={ph.avatar}>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={ph.avatar}/>:<Text style={{fontWeight:"800",color:colors.primary}}>{initials}</Text>}</TouchableOpacity></View>
        {isContractor&&<View style={ph.mode}>{(['client','contractor'] as const).map(mode=><TouchableOpacity key={mode} style={[ph.modeItem,(isContractorMode===(mode==='contractor'))&&{backgroundColor:'white'}]} onPress={()=>switchMode(mode)}><Text style={{color:isContractorMode===(mode==='contractor')?colors.primary:'white',fontWeight:'700'}}>{mode==='client'?'Client':'Contractor'}</Text></TouchableOpacity>)}</View>}
      </LinearGradient>
        <View style={s.scrollContent}>
        <Text style={[s.title,{fontSize:28,fontWeight:'900',color:'#171717',marginLeft:2,marginTop:8}]}>Profile</Text><Text style={{color:colors.textSecondary,marginBottom:14}}>{isContractorMode?'Manage your profile, services, and account settings.':'Manage your account and preferences.'}</Text>
          {/* Profile Card */}
          <View style={s.profileCard}>
            <View style={{flexDirection:'row',alignItems:'center',gap:14,width:'100%'}}>
            <TouchableOpacity style={s.avatarLg} onPress={()=>setPhotoMenu(true)}>{user?.profile_photo?<Image source={{uri:user.profile_photo}} style={{width:80,height:80,borderRadius:40}}/>:<Text style={s.avatarLgText}>{initials}</Text>}<View style={{position:'absolute',bottom:0,right:0,backgroundColor:colors.primary,borderRadius:16,padding:6}}><Ionicons name="pencil" size={14} color="white"/></View></TouchableOpacity>
            <View style={{flex:1,minWidth:0}}><Text style={s.profileName}>{user?.name}</Text>

            {isContractor && isContractorMode && user?.trades && user.trades.length > 0 && (
                <View style={s.tradesContainerEditable}>
                  {user.trades.map((trade: string, index: number) => (
                      <View key={index} style={s.typeBadge}>
                        <Ionicons name={tradeGlyph(trade)} size={17} color={colors.primary}/>
                        <Text style={s.typeText}>{trade}</Text>
                      </View>
                  ))}
                  
                </View>
            )}

            {isContractor && isContractorMode && (!user?.trades || user.trades.length === 0) && user?.contractor_type && (
                <View style={s.tradesContainerEditable}>
                  <View style={s.typeBadge}>
                    <Ionicons name={tradeGlyph(user?.contractor_type)} size={17} color={colors.primary}/>
                    <Text style={s.typeText}>{user?.contractor_type}</Text>
                  </View>
                  
                </View>
            )}

            <View style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:8}}><Ionicons name="mail-outline" size={17} color={colors.primary}/><Text style={{flex:1,fontSize:12,color:colors.textSecondary}}>{user?.email}</Text></View><View style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:5}}><Ionicons name="call-outline" size={17} color={colors.primary}/><Text style={{fontSize:12,color:colors.textSecondary}}>{user?.phone||'No phone number'}</Text></View>{<TouchableOpacity onPress={openEdit} style={{alignSelf:'flex-start',borderWidth:1,borderColor:colors.primary,borderRadius:18,padding:7,marginTop:8}}><View style={{flexDirection:'row',alignItems:'center',gap:5}}><Ionicons name="pencil" size={14} color={colors.primary}/><Text style={{color:colors.primary,fontWeight:'700',fontSize:12}}>Edit Profile</Text></View></TouchableOpacity>}</View></View>

            <View style={s.statsRow}>
              {(isContractorMode ? [{icon:'star-outline',label:'Rating',value:user?.rating||0},{icon:'chatbubble-outline',label:'Reviews',value:user?.review_count||0},{icon:'calendar-outline',label:'Member Since',value:memberSince}] : [{icon:'briefcase-outline',label:'Jobs Posted',value:clientStats?.jobs_posted??'—'},{icon:'chatbubble-outline',label:'Reviews Given',value:clientStats?.reviews_given??'—'},{icon:'calendar-outline',label:'Member Since',value:memberSince}]).map((item,index)=><React.Fragment key={item.label}>{index>0&&<View style={s.statDivider}/>}<View style={s.stat}><Ionicons name={item.icon as any} size={24} color={colors.primary}/><Text style={[s.statLabel,{marginTop:5}]}>{item.label}</Text><Text style={[s.statValue,{fontSize:16,marginTop:4}]}>{item.value}</Text></View></React.Fragment>)}
            </View>

            {isContractor && isContractorMode && (
              <ContractorLanguages languages={user?.languages || []} onSaved={refreshUser} />
            )}

            {isContractor && isContractorMode && user?.has_license && (
                <View style={s.licenseBadgeProfile}>
                  <Text style={s.licenseBadgeProfileText}>🪪 License on file</Text>
                </View>
            )}
          </View>

          {/* Contractor-only sections */}
          {isContractor && isContractorMode && (
              <>
                <View style={s.section}><View style={s.sectionHeader}><Text style={s.sectionTitle}>About Me</Text><TouchableOpacity onPress={()=>{setBioDraft(user?.bio||'');setBioOpen(true);}}><Ionicons name="pencil" size={22} color={colors.primary}/></TouchableOpacity></View><View style={s.bioCard}><Text style={s.bioText}>{user?.bio||'Add a short introduction'}</Text></View></View>

                <TouchableOpacity style={s.menuItem} onPress={()=>{setExperienceDraft(String(user?.experience_years||0));setExperienceOpen(true);}}><Ionicons name="briefcase-outline" size={22} color={colors.primary}/><Text style={s.menuItemText}>Years of experience</Text><Text style={{color:colors.textSecondary}}>{user?.experience_years||0} years</Text><Ionicons name="pencil" size={17} color={colors.primary}/></TouchableOpacity>
                <Modal visible={experienceOpen} transparent onRequestClose={()=>setExperienceOpen(false)}><View style={s.modalOverlay}><View style={s.modalContent}><Text style={s.modalTitle}>Years of experience</Text><TextInput keyboardType="number-pad" value={experienceDraft} onChangeText={setExperienceDraft} style={s.modalInput}/><View style={s.modalActions}><TouchableOpacity style={s.modalCancelBtn} onPress={()=>setExperienceOpen(false)}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={s.modalConfirmBtn} onPress={async()=>{if(!/^\d+$/.test(experienceDraft)||Number(experienceDraft)>100){Alert.alert('Enter a valid number of years');return;}try{await api.put('/contractors/profile',{experience_years:Number(experienceDraft)});await refreshUser();setExperienceOpen(false);}catch(e:any){Alert.alert('Could not save',e.message);}}}><Text style={{color:'white',fontWeight:'700'}}>Save</Text></TouchableOpacity></View></View></View></Modal>
                {/* License */}
                <View style={s.section}>
                  <View style={s.sectionHeader}>
                    <Text style={s.sectionTitle}>License</Text>
                    <TouchableOpacity onPress={() => setShowLicenseModal(true)}>
                      <Ionicons name={user?.license_number ? 'create-outline' : 'add-circle'} size={24} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                  {user?.license_number ? (
                      <View style={s.licenseCard}>
                        <View style={s.licenseHeader}>
                          <Ionicons name="ribbon" size={24} color={colors.green} />
                          <View style={s.licenseBadge}>
                            <Text style={s.licenseBadgeText}>On file</Text>
                          </View>
                        </View>
                        <View style={s.licenseDetails}>
                          <View style={s.licenseRow}>
                            <Text style={s.licenseLabel}>License #</Text>
                            <Text style={s.licenseValue}>{user.license_number}</Text>
                          </View>
                          {user.license_type && (
                              <View style={s.licenseRow}>
                                <Text style={s.licenseLabel}>Type</Text>
                                <Text style={s.licenseValue}>{user.license_type}</Text>
                              </View>
                          )}
                          {user.license_expiry && (
                              <View style={s.licenseRow}>
                                <Text style={s.licenseLabel}>Expires</Text>
                                <Text style={s.licenseValue}>{user.license_expiry}</Text>
                              </View>
                          )}
                        </View>
                        {user.license_image && <Image source={{ uri: user.license_image }} style={s.licenseImage} />}
                      </View>
                  ) : (
                      <TouchableOpacity style={s.addLicenseBtn} onPress={() => setShowLicenseModal(true)}>
                        <Ionicons name="document-text-outline" size={26} color={colors.primary} /><View style={{flex:1}}><Text style={[s.addLicenseText,{marginTop:0}]}>Add your license</Text><Text style={s.addLicenseSubtext}>Build trust with clients</Text></View><Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/>
                      </TouchableOpacity>
                  )}
                </View>

                <PortfolioProjects projects={portfolio} editable
                  onAdd={async project => { await api.post('/portfolio', project); await fetchPortfolio(); }}
                  onDelete={async project => { if(!project.id) throw new Error('Project ID is missing.'); await api.delete(`/portfolio/${project.id}`); setPortfolio(previous=>previous.filter(p=>p.id!==project.id)); await fetchPortfolio(); }}
                />

                {/* Location & Phone Settings */}
                <View style={s.section}>
                  <Text style={s.sectionTitle}>Location & Phone Settings</Text>
                  <View style={s.settingCard}>

                    {/* Phone Visibility Toggle — View wrapper (not TouchableOpacity) prevents double-trigger */}
                    <View style={[s.settingRow, !user?.phone_verified && s.settingRowDisabled]}>
                      <View style={s.settingInfo}>
                        <Ionicons name="eye" size={22} color={user?.phone_verified ? colors.primary : colors.textSecondary} />
                        <View style={{ marginLeft: 12 }}>
                          <Text style={[s.settingLabel, !user?.phone_verified && s.settingLabelDisabled]}>
                            Show Phone to Clients
                          </Text>
                          <Text style={s.settingDesc}>
                            {user?.phone_verified ? 'Allow clients to call you directly' : 'Add & verify a phone number first'}
                          </Text>
                        </View>
                      </View>
                      <ProfileSwitch value={phoneVisible&&!!user?.phone_verified} onChange={togglePhoneVisibility} disabled={!user?.phone_verified||saving}/>
                    </View>

                    <View style={s.divider} />

                    {/* Phone Number Edit */}
                    <View style={s.settingRow}>
                      <View style={s.settingInfo}>
                        <Ionicons name="call" size={22} color={colors.primary} />
                        <View style={{ marginLeft: 12, flex: 1 }}>
                          <View style={s.phoneRowHeader}>
                            <Text style={s.settingLabel}>Phone Number</Text>
                            {user?.phone_verified && (
                                <View style={s.verifiedBadge}>
                                  <Ionicons name="checkmark-circle" size={14} color={colors.green} />
                                  <Text style={s.verifiedText}>Verified</Text>
                                </View>
                            )}
                          </View>
                          <View style={s.phoneInputRow}>
                            <TextInput
                                style={[s.phoneInput, { flex: 1 }, !user?.phone_verified && !editPhone && s.phoneInputPlaceholder]}
                                value={editPhone}
                                onChangeText={(text) => setEditPhone(formatPhoneNumber(text))}
                                placeholder="(555) 555 5555"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="phone-pad"
                                maxLength={14}
                            />
                            {editPhone && editPhone !== user?.phone && (
                                <TouchableOpacity style={s.verifyPhoneBtn} onPress={savePhoneNumber} disabled={sendingPhoneCode}>
                                  {sendingPhoneCode
                                      ? <ActivityIndicator size="small" color={colors.primary} />
                                      : <Text style={s.verifyPhoneBtnText}>Verify</Text>
                                  }
                                </TouchableOpacity>
                            )}
                            {editPhone && editPhone !== user?.phone && !sendingPhoneCode && (
                                <TouchableOpacity style={s.cancelPhoneBtn} onPress={() => setEditPhone(originalPhone)}>
                                  <Ionicons name="close-circle" size={22} color={colors.textSecondary} />
                                </TouchableOpacity>
                            )}
                          </View>
                          {!user?.phone_verified && (
                              <Text style={s.phoneHint}>Add your phone number and verify to let clients call you</Text>
                          )}
                        </View>
                      </View>
                    </View>

                    <View style={s.divider} />

                    {/* Live Location Toggle */}
                    <View style={s.settingRow}>
                      <View style={s.settingInfo}>
                        <Ionicons name="location" size={22} color={colors.primary} />
                        <View style={{ marginLeft: 12 }}>
                          <Text style={s.settingLabel}>Live Location</Text>
                          <Text style={s.settingDesc}>Share your real-time location</Text>
                        </View>
                      </View>
                      <ProfileSwitch value={liveLocation} onChange={toggleLiveLocation} disabled={saving}/>
                    </View>

                    <View style={s.divider} />

                    {/* Service Radius Slider */}
                    <View style={s.radiusSection}>
                      <View style={s.radiusHeader}>
                        <View style={s.radiusInfo}>
                          <Ionicons name="compass-outline" size={22} color={colors.primary} />
                          <Text style={s.radiusLabel}>Service Radius</Text>
                        </View>
                        <Text style={s.radiusValue}>{serviceRadius >= 200 ? '200+ km' : `${serviceRadius} km`}</Text>
                      </View>
                      <View style={s.sliderContainer}>
                        <Text style={s.sliderMinMax}>0</Text>
                        <Slider
                            style={s.slider}
                            minimumValue={0}
                            maximumValue={200}
                            step={5}
                            value={serviceRadius}
                            onSlidingComplete={updateServiceRadius}
                            onValueChange={setServiceRadius}
                            minimumTrackTintColor={colors.primary}
                            maximumTrackTintColor={colors.border}
                            thumbTintColor={colors.primary}
                        />
                        <Text style={s.sliderMinMax}>200+</Text>
                      </View>
                      <Text style={s.radiusHint}>How far are you willing to travel for jobs?</Text>
                    </View>
                  </View>
                </View>

                {/* Account Settings — Contractor */}
                <View style={s.section}>
                  <Text style={s.sectionTitle}>Account Settings</Text>
                  {[
                    { label: 'Reset Password', icon: 'lock-closed-outline', onPress: () => router.push('/forgot-password') },
                    { label: 'Support / Contact Us', icon: 'help-circle-outline', onPress: () => router.push('/support') },
                    { label: 'Privacy & Policy', icon: 'shield-checkmark-outline', onPress: () => setShowPrivacyPolicy(true) },
                  ].map(item => (
                      <TouchableOpacity key={item.label} style={s.menuItem} onPress={item.onPress}>
                        <Ionicons name={item.icon as any} size={22} color={colors.primary} />
                        <Text style={s.menuItemText}>{item.label}</Text>
                        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                      </TouchableOpacity>
                  ))}
                </View>
              </>
          )}

          {(!isContractor || isClientMode) && (
            <>
              {[{title:'Account Settings',items:[
                {label:'Notification Preferences',desc:'Manage your alerts and updates',icon:'notifications-outline',onPress:()=>setPreferencesOpen(true)},
                {label:'Change Password',desc:'Update your account password',icon:'lock-closed-outline',onPress:()=>router.push('/forgot-password')},
                {label:'Phone Number',desc:user?.phone||'Add phone number',icon:'call-outline',onPress:openEdit},
                {label:'Address & Service Location',desc:'Manage your saved service address',icon:'location-outline',onPress:()=>setAddressOpen(true)},
              ]},{title:'Support & Legal',items:[
                {label:'Support / Contact Us',desc:'Get help or reach our support team',icon:'headset-outline',onPress:()=>router.push('/support')},
                {label:'Privacy & Policy',desc:'View our privacy policy and terms',icon:'shield-checkmark-outline',onPress:()=>setShowPrivacyPolicy(true)},
              ]}].map(group=><View key={group.title} style={s.section}><Text style={s.sectionTitle}>{group.title}</Text><View style={s.settingCard}>{group.items.map((item,index)=><React.Fragment key={item.label}>{index>0&&<View style={s.divider}/>}<TouchableOpacity style={s.settingRow} onPress={item.onPress}><Ionicons name={item.icon as any} size={24} color={colors.primary}/><View style={{flex:1,marginLeft:12}}><Text style={s.settingLabel}>{item.label}</Text><Text style={s.settingDesc}>{item.desc}</Text></View>{item.label==='Phone Number'&&user?.phone_verified&&<Text style={{color:colors.green,fontSize:11}}>Verified</Text>}<Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/></TouchableOpacity></React.Fragment>)}</View></View>)}
              <Modal visible={preferencesOpen} transparent onRequestClose={()=>setPreferencesOpen(false)}><View style={s.modalOverlay}><View style={s.modalContent}><Text style={s.modalTitle}>Notification Preferences</Text><View style={s.settingRow}><Text style={s.settingLabel}>App alerts preference</Text><ProfileSwitch value={alertsEnabled} onChange={async value=>{try{await api.put('/users/preferences',{notifications_enabled:value});setAlertsEnabled(value);}catch(e:any){Alert.alert('Could not save',e.message);}}}/></View><TouchableOpacity style={s.modalConfirmBtn} onPress={()=>setPreferencesOpen(false)}><Text style={{color:'white'}}>Done</Text></TouchableOpacity></View></View></Modal>
              <Modal visible={addressOpen} transparent onRequestClose={()=>setAddressOpen(false)}><View style={s.modalOverlay}><View style={s.modalContent}><Text style={s.modalTitle}>Address & Service Location</Text><TextInput value={addressDraft} onChangeText={setAddressDraft} placeholder="Your service address" style={s.modalInput}/><View style={s.modalActions}><TouchableOpacity style={s.modalCancelBtn} onPress={()=>setAddressOpen(false)}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={s.modalConfirmBtn} onPress={async()=>{try{await api.put('/users/preferences',{service_address:addressDraft.trim()});setAddressOpen(false);}catch(e:any){Alert.alert('Could not save',e.message);}}}><Text style={{color:'white'}}>Save</Text></TouchableOpacity></View></View></View></Modal>
            </>
          )}

          <TouchableOpacity style={s.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={22} color={colors.red} />
            <Text style={s.logoutBtnText}>Log Out</Text>
          </TouchableOpacity>

          <Modal visible={bioOpen} transparent onRequestClose={()=>setBioOpen(false)}><View style={s.modalOverlay}><View style={s.modalContent}><Text style={s.modalTitle}>About Me</Text><TextInput multiline value={bioDraft} onChangeText={setBioDraft} style={[s.modalInput,s.textArea]}/><View style={s.modalActions}><TouchableOpacity style={s.modalCancelBtn} onPress={()=>setBioOpen(false)}><Text>Cancel</Text></TouchableOpacity><TouchableOpacity style={s.modalSaveBtn} onPress={async()=>{try{await api.put('/contractors/profile',{bio:bioDraft});await refreshUser();setBioOpen(false);}catch(e:any){Alert.alert('Error',e.message);}}}><Text style={s.modalSaveText}>Save</Text></TouchableOpacity></View></View></View></Modal>
          {/* ── Modals ─────────────────────────────────────────────────────── */}

          {/* Add Portfolio Modal */}
          <Modal visible={showAddPortfolio} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalKeyboard}>
                <View style={s.modalContent}>
                  <View style={s.modalHeader}>
                    <Text style={s.modalTitle}>Add Portfolio Item</Text>
                    <TouchableOpacity onPress={() => { setShowAddPortfolio(false); setPortfolioTitle(''); setPortfolioDesc(''); setPortfolioImages([]); }}>
                      <Ionicons name="close" size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={s.inputLabel}>Photos (up to 10)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.portfolioImagesPicker}>
                    {portfolioImages.map((img, idx) => (
                        <View key={idx} style={s.pickedImageContainer}>
                          <Image source={{ uri: img }} style={s.pickedImage} onError={() => Alert.alert('Photo preview unavailable', 'Remove this photo and try selecting a JPEG or PNG copy.')} />
                          <TouchableOpacity style={s.removeImageBtn} onPress={() => removePortfolioImage(idx)}>
                            <Ionicons name="close-circle" size={22} color={colors.red} />
                          </TouchableOpacity>
                        </View>
                    ))}
                    {portfolioImages.length < 10 && (
                        <TouchableOpacity style={s.addImageBtn} onPress={pickPortfolioImage} disabled={pickingPhoto}>
                          <Ionicons name="camera-outline" size={28} color={colors.textSecondary} />
                          <Text style={s.addImageText}>Add</Text>
                        </TouchableOpacity>
                    )}
                  </ScrollView>
                  <Text style={s.inputLabel}>Project Title *</Text>
                  <TextInput style={s.modalInput} placeholder="e.g., Kitchen Renovation" placeholderTextColor={colors.textSecondary} value={portfolioTitle} onChangeText={setPortfolioTitle} />
                  <Text style={s.inputLabel}>Description (optional)</Text>
                  <TextInput style={[s.modalInput, s.textArea]} placeholder="Describe the project..." placeholderTextColor={colors.textSecondary} value={portfolioDesc} onChangeText={setPortfolioDesc} multiline numberOfLines={3} />
                  <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancelBtn} onPress={() => { setShowAddPortfolio(false); setPortfolioTitle(''); setPortfolioDesc(''); setPortfolioImages([]); }}>
                      <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.modalConfirmBtn, (!portfolioTitle.trim() || portfolioImages.length === 0) && s.modalConfirmBtnDisabled]} onPress={addPortfolioItem} disabled={saving || !portfolioTitle.trim() || portfolioImages.length === 0}>
                      {saving ? <ActivityIndicator color={colors.paper} /> : <Text style={s.modalConfirmText}>Add to Portfolio</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>

          {/* License Modal */}
          <Modal visible={showLicenseModal} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalKeyboard}>
                <View style={s.modalContent}>
                  <View style={s.modalHeader}>
                    <Text style={s.modalTitle}>License Information</Text>
                    <TouchableOpacity onPress={() => setShowLicenseModal(false)}>
                      <Ionicons name="close" size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={s.inputLabel}>License Number *</Text>
                  <TextInput style={s.modalInput} placeholder="e.g., LIC-12345678" placeholderTextColor={colors.textSecondary} value={licenseNumber} onChangeText={setLicenseNumber} />
                  <Text style={s.inputLabel}>License Type</Text>
                  <TextInput style={s.modalInput} placeholder="e.g., General Contractor, Electrician" placeholderTextColor={colors.textSecondary} value={licenseType} onChangeText={setLicenseType} />
                  <Text style={s.inputLabel}>Expiration Date</Text>
                  <TextInput style={s.modalInput} placeholder="e.g., 12/2025" placeholderTextColor={colors.textSecondary} value={licenseExpiry} onChangeText={setLicenseExpiry} />
                  <Text style={s.inputLabel}>License Photo (optional)</Text>
                  <TouchableOpacity style={s.licenseImagePicker} onPress={pickLicenseImage}>
                    {licenseImage ? (
                        <Image source={{ uri: licenseImage }} style={s.licensePickedImage} />
                    ) : (
                        <View style={s.licenseImagePlaceholder}>
                          <Ionicons name="camera-outline" size={32} color={colors.textSecondary} />
                          <Text style={s.addImageText}>Upload Photo</Text>
                        </View>
                    )}
                  </TouchableOpacity>
                  <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancelBtn} onPress={() => setShowLicenseModal(false)}>
                      <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.modalSaveBtn, saving && s.modalSaveBtnDisabled]} onPress={saveLicense} disabled={saving}>
                      {saving ? <ActivityIndicator size="small" color={colors.paper} /> : <Text style={s.modalSaveText}>Save</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>

          {/* Trade Edit Modal */}
          <Modal visible={showTradeModal} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <View style={s.tradeModalContent}>
                <View style={s.modalHeader}>
                  <Text style={s.modalTitle}>Edit Services</Text>
                  <TouchableOpacity onPress={() => setShowTradeModal(false)}>
                    <Ionicons name="close" size={24} color={colors.text} />
                  </TouchableOpacity>
                </View>
                <Text style={s.tradeModalSubtitle}>Select up to 5 services ({editTrades.length}/5)</Text>
                <ScrollView style={s.tradeList}>
                  {TRADES.map((trade) => {
                    const isSelected = editTrades.includes(trade.name);
                    const isDisabled = !isSelected && editTrades.length >= 5;
                    return (
                        <TouchableOpacity key={trade.name} style={[s.tradeItem, isSelected && s.tradeItemSelected, isDisabled && s.tradeItemDisabled]} onPress={() => !isDisabled && toggleTrade(trade.name)} disabled={isDisabled}>
                          <View style={s.tradeItemLeft}>
                            <Ionicons name={tradeGlyph(trade.name)} size={24} color={colors.primary}/>
                            <Text style={[s.tradeName, isDisabled && s.tradeNameDisabled]}>{trade.name}</Text>
                          </View>
                          {isSelected
                              ? <Ionicons name="remove-circle" size={24} color="#EF4444" />
                              : <Ionicons name="add-circle" size={24} color={isDisabled ? colors.border : colors.primary} />
                          }
                        </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <View style={s.tradeModalActions}>
                  <TouchableOpacity style={s.tradeModalCancelBtn} onPress={() => setShowTradeModal(false)}>
                    <Text style={s.tradeModalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.tradeModalSaveBtn} onPress={saveTrades}>
                    <Text style={s.tradeModalSaveText}>Save Changes</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>

          {/* Phone Verification Modal */}
          <Modal visible={showPhoneVerifyModal} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalKeyboard}>
                <View style={s.phoneVerifyModalContent}>
                  <View style={s.modalHeader}>
                    <Text style={s.modalTitle}>Verify Phone Number</Text>
                    <TouchableOpacity onPress={() => { setShowPhoneVerifyModal(false); setEditPhone(originalPhone); setPhoneVerifyCode(''); }}>
                      <Ionicons name="close" size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <View style={s.phoneVerifyBody}>
                    <View style={s.phoneIconCircle}>
                      <Ionicons name="chatbubble-ellipses" size={32} color={colors.primary} />
                    </View>
                    <Text style={s.phoneVerifyTitle}>Enter Verification Code</Text>
                    <Text style={s.phoneVerifySubtitle}>
                      We sent a 6-digit code to{'\n'}
                      <Text style={s.phoneVerifyNumber}>{phoneToVerify}</Text>
                    </Text>
                    <TextInput style={s.codeInput} value={phoneVerifyCode} onChangeText={setPhoneVerifyCode} placeholder="000000" keyboardType="number-pad" maxLength={6} autoFocus />
                    <TouchableOpacity style={[s.verifyCodeBtn, verifyingPhone && s.btnDisabled]} onPress={verifyAndSavePhone} disabled={verifyingPhone || phoneVerifyCode.length !== 6}>
                      {verifyingPhone ? <ActivityIndicator color="#fff" /> : <Text style={s.verifyCodeBtnText}>Verify Phone Number</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity style={s.resendCodeBtn} onPress={resendPhoneCode} disabled={sendingPhoneCode}>
                      {sendingPhoneCode
                          ? <ActivityIndicator size="small" color={colors.primary} />
                          : <Text style={s.resendCodeText}>Didn't receive code? Resend</Text>
                      }
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>

          {/* Edit Profile Modal (Client) */}
          <Modal visible={showEditProfile} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalKeyboard}>
                <View style={s.modalContent}>
                  <View style={s.modalHeader}>
                    <Text style={s.modalTitle}>Edit Profile</Text>
                    <TouchableOpacity onPress={() => { setShowEditProfile(false); setEditName(user?.name || ''); setEditPhone(user?.phone || ''); }}>
                      <Ionicons name="close" size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={s.inputLabel}>Name *</Text>
                  <TextInput style={s.modalInput} placeholder="Your name" placeholderTextColor={colors.textSecondary} value={editName} onChangeText={setEditName} autoCapitalize="words" />
                  <Text style={s.inputLabel}>Phone Number</Text>
                  <TextInput style={s.modalInput} placeholder="(555) 555 5555" placeholderTextColor={colors.textSecondary} value={editPhone} onChangeText={(text) => setEditPhone(formatPhoneNumber(text))} keyboardType="phone-pad" maxLength={14} />
                  {editPhone && editPhone !== user?.phone && (
                      <Text style={s.phoneChangeHint}>Phone number change requires verification</Text>
                  )}
                  {isContractor && isContractorMode && <TouchableOpacity style={[s.menuItem,{backgroundColor:"#FFF0E5",borderRadius:12,marginTop:8,marginBottom:8,paddingHorizontal:12}]} onPress={()=>{setShowEditProfile(false);setEditTrades(user?.trades?.length?user.trades:user?.contractor_type?[user.contractor_type]:[]);setShowTradeModal(true);}}><Ionicons name="construct-outline" size={22} color={colors.primary}/><Text style={s.menuItemText}>Edit trades</Text><Ionicons name="chevron-forward" size={18} color={colors.textSecondary}/></TouchableOpacity>}
                  <View style={s.modalActions}>
                    <TouchableOpacity style={s.modalCancelBtn} onPress={() => { setShowEditProfile(false); setEditName(user?.name || ''); setEditPhone(user?.phone || ''); }}>
                      <Text style={s.modalCancelText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.modalConfirmBtn, !editName.trim() && s.modalConfirmBtnDisabled]} onPress={saveClientProfile} disabled={saving || !editName.trim()}>
                      {saving ? <ActivityIndicator color={colors.paper} /> : <Text style={s.modalConfirmText}>{editPhone && editPhone !== user?.phone ? 'Verify & Save' : 'Save'}</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              </KeyboardAvoidingView>
            </View>
          </Modal>

          {/* Privacy Policy Modal */}
          <Modal visible={showPrivacyPolicy} transparent animationType="slide">
            <View style={s.modalOverlay}>
              <View style={[s.modalContent, { maxHeight: '80%' }]}>
                <View style={s.modalHeader}>
                  <Text style={s.modalTitle}>Privacy & Policy</Text>
                  <TouchableOpacity onPress={() => setShowPrivacyPolicy(false)}>
                    <Ionicons name="close" size={24} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={s.privacyScroll} showsVerticalScrollIndicator={false}>
                  {[
                    { title: 'Data Collection', body: 'MiPropertyGuru collects personal information you provide when creating an account, including your name, email address, and phone number. We also collect information about jobs you post or respond to.' },
                    { title: 'How We Use Your Data', body: 'Your information is used to facilitate connections between property owners and service contractors. We use your contact details to enable communication between parties and to send important service updates.' },
                    { title: 'Data Security', body: 'We implement industry-standard security measures to protect your personal information. Your data is encrypted during transmission and stored securely on our servers.' },
                    { title: 'Third-Party Sharing', body: 'We do not sell your personal information to third parties. Your contact details are only shared with contractors or clients you choose to connect with through our platform.' },
                    { title: 'Your Rights', body: 'You have the right to access, correct, or delete your personal information at any time. Contact our support team for assistance with data-related requests.' },
                    { title: 'Contact Us', body: 'If you have questions about our privacy practices, please contact us at support@mipropertyguru.com' },
                  ].map(item => (
                      <View key={item.title}>
                        <Text style={s.privacySection}>{item.title}</Text>
                        <Text style={s.privacyText}>{item.body}</Text>
                      </View>
                  ))}
                  <Text style={s.privacyUpdated}>Last updated: June 2025</Text>
                </ScrollView>
                <TouchableOpacity style={s.privacyCloseBtn} onPress={() => setShowPrivacyPolicy(false)}>
                  <Text style={s.privacyCloseBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View></ScrollView>
      </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 14, paddingTop: 8, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16, backgroundColor: colors.paper, borderBottomWidth: 1, borderBottomColor: colors.border, minHeight: 64 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  profileCard: { backgroundColor: colors.paper, borderRadius: 16, padding: 14, alignItems: 'center', marginBottom: 14, shadowColor:'#332211',shadowOpacity:0.07,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:2 },
  avatarLg: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF0E5', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarLgText: { fontSize: 28, fontWeight: '700', color: colors.primary },
  profileName: { fontSize: 22, fontWeight: '700', color: colors.text },
  typeBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, marginTop: 6, gap: 6 },
  tradesContainerEditable: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', alignItems: 'center', gap: 4, marginTop: 4 },
  editTradesBtn: { backgroundColor: colors.primaryLight, padding: 6, borderRadius: 15, marginLeft: 4 },
  tradeIcon: { fontSize: 14, marginRight: 2 },
  typeText: { fontSize: 14, fontWeight: '600', color: colors.primary },
  profileEmail: { fontSize: 14, color: colors.textSecondary, marginTop: 10 },
  profilePhone: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 8, paddingTop: 8, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: colors.border, width: '100%' },
  stat: { alignItems: 'center', flex: 1, paddingHorizontal: 8 },
  statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 22, fontWeight: '700', color: colors.text },
  statLabel: { fontSize: 12, color: colors.textSecondary, marginTop: 4, fontWeight: '500' },
  statDivider: { width: 1, height: 40, backgroundColor: colors.border },
  languagesRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#EBF5FF', borderRadius: 20, gap: 8 },
  languagesText: { fontSize: 14, color: '#1E40AF', fontWeight: '600' },
  licenseBadgeProfile: { backgroundColor: '#DCFCE7', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginTop: 12 },
  licenseBadgeProfileText: { fontSize: 14, fontWeight: '600', color: '#166534' },
  section: { marginBottom: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 4 },
  bioCard: { backgroundColor: colors.paper, borderRadius: 12, padding: 10 },
  bioText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  licenseCard: { backgroundColor: colors.paper, borderRadius: 12, padding: 16, borderWidth: 2, borderColor: '#DCFCE7' },
  licenseHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  licenseBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  licenseBadgeText: { fontSize: 12, fontWeight: '600', color: '#166534' },
  licenseDetails: { gap: 8 },
  licenseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  licenseLabel: { fontSize: 14, color: colors.textSecondary },
  licenseValue: { fontSize: 14, fontWeight: '600', color: colors.text },
  licenseImage: { width: '100%', height: 120, borderRadius: 8, marginTop: 12 },
  addLicenseBtn: { backgroundColor: colors.paper, borderRadius: 12, padding: 10, flexDirection:'row',gap:10,alignItems: 'center', borderWidth: 1, borderColor: colors.primaryLight },
  addLicenseText: { fontSize: 16, fontWeight: '600', color: colors.text, marginTop: 8 },
  addLicenseSubtext: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  portfolioItem: { backgroundColor: colors.paper, borderRadius: 12, padding: 12, marginBottom: 12, overflow: 'hidden' },
  portfolioImagesScroll: { marginBottom: 10 },
  portfolioImage: { width: 120, height: 90, borderRadius: 8, marginRight: 8 },
  portfolioInfo: { flex: 1 },
  portfolioTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  portfolioDesc: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
  deletePortfolioBtn: { position: 'absolute', top: 12, right: 12, padding: 6, backgroundColor: colors.background, borderRadius: 20 },
  emptyPortfolio: { alignItems: 'center', padding: 30, backgroundColor: colors.paper, borderRadius: 12 },
  emptyText: { fontSize: 15, color: colors.textSecondary, marginTop: 12, fontWeight: '500' },
  emptySubtext: { fontSize: 13, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  subscriptionCard: { backgroundColor: colors.paper, borderRadius: 12, padding: 16 },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  subLabel: { fontSize: 14, color: colors.textSecondary },
  subBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  subActive: { backgroundColor: colors.greenLight },
  subPending: { backgroundColor: colors.primaryLight },
  subBadgeText: { fontSize: 13, fontWeight: '600', color: colors.green },
  subNote: { fontSize: 12, color: colors.textSecondary, fontStyle: 'italic' },
  settingCard: { backgroundColor: colors.paper, borderRadius: 12, padding: 12 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingRowDisabled: { opacity: 0.6 },
  settingInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  settingLabel: { fontSize: 15, fontWeight: '500', color: colors.text },
  settingLabelDisabled: { color: colors.textSecondary },
  settingDesc: { fontSize: 12, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 9 },
  phoneInput: { fontSize: 14, color: colors.text, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border, marginTop: 4 },
  phoneInputPlaceholder: { color: colors.textSecondary },
  phoneRowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  phoneInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  phoneHint: { fontSize: 11, color: colors.textSecondary, fontStyle: 'italic', marginTop: 6 },
  phoneChangeHint: { fontSize: 12, color: colors.primary, fontStyle: 'italic', marginTop: 8, marginBottom: 8 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontSize: 12, color: colors.green, fontWeight: '500' },
  verifyPhoneBtn: { backgroundColor: colors.primaryLight, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  verifyPhoneBtnText: { fontSize: 12, fontWeight: '600', color: colors.primary },
  cancelPhoneBtn: { marginLeft: 8, padding: 4 },
  radiusSection: { marginBottom: 4 },
  radiusHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  radiusInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  radiusLabel: { fontSize: 15, fontWeight: '500', color: colors.text },
  radiusValue: { fontSize: 16, fontWeight: '700', color: colors.primary, backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  sliderContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slider: { flex: 1, height: 40 },
  sliderMinMax: { fontSize: 12, color: colors.textSecondary, fontWeight: '500', width: 36 },
  radiusHint: { fontSize: 12, color: colors.textSecondary, marginTop: 8, fontStyle: 'italic' },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.paper, borderRadius: 12, padding: 12, marginBottom: 4, gap: 12 },
  menuItemText: { flex: 1, fontSize: 16, color: colors.text },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 16, marginTop: 8, gap: 8, borderWidth: 1, borderColor: colors.red },
  logoutBtnText: { fontSize: 16, fontWeight: '600', color: colors.red },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: colors.paper, borderRadius: 16, padding: 24, width: '100%', maxWidth: 400 },
  modalKeyboard: { width: '100%', justifyContent: 'center', alignItems: 'center' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 16 },
  modalInput: { backgroundColor: colors.background, borderRadius: 12, padding: 14, fontSize: 16, color: colors.text, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  textArea: { height: 100, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  modalCancelBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: colors.background, alignItems: 'center' },
  modalCancelText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  modalConfirmBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center' },
  modalConfirmBtnDisabled: { backgroundColor: colors.border },
  modalConfirmText: { fontSize: 16, fontWeight: '600', color: colors.paper },
  modalSaveBtn: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center' },
  modalSaveBtnDisabled: { backgroundColor: colors.border },
  modalSaveText: { fontSize: 16, fontWeight: '600', color: colors.paper },
  inputLabel: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 6 },
  portfolioImagesPicker: { marginBottom: 16 },
  pickedImageContainer: { position: 'relative', marginRight: 10 },
  pickedImage: { width: 80, height: 80, borderRadius: 8 },
  removeImageBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: colors.paper, borderRadius: 12 },
  addImageBtn: { width: 80, height: 80, borderRadius: 8, borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  addImageText: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  licenseImagePicker: { width: '100%', height: 120, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.background, marginBottom: 16 },
  licensePickedImage: { width: '100%', height: '100%' },
  licenseImagePlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tradeModalContent: { backgroundColor: colors.paper, borderRadius: 20, padding: 20, width: '90%', maxHeight: '80%' },
  tradeModalSubtitle: { fontSize: 14, color: colors.textSecondary, marginBottom: 16 },
  tradeList: { maxHeight: 400 },
  tradeItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 8, backgroundColor: colors.background },
  tradeItemSelected: { backgroundColor: colors.primaryLight, borderWidth: 1, borderColor: colors.primary },
  tradeItemDisabled: { opacity: 0.5 },
  tradeItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tradeEmoji: { fontSize: 24 },
  tradeName: { fontSize: 16, fontWeight: '500', color: colors.text },
  tradeNameDisabled: { color: colors.textSecondary },
  tradeModalActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, gap: 12 },
  tradeModalCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.background, alignItems: 'center' },
  tradeModalCancelText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  tradeModalSaveBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center' },
  tradeModalSaveText: { fontSize: 16, fontWeight: '600', color: colors.paper },
  phoneVerifyModalContent: { backgroundColor: colors.paper, borderRadius: 20, padding: 24, width: '90%', alignSelf: 'center' },
  phoneVerifyBody: { alignItems: 'center', paddingVertical: 20 },
  phoneIconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  phoneVerifyTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 8 },
  phoneVerifySubtitle: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginBottom: 24 },
  phoneVerifyNumber: { fontWeight: '600', color: colors.primary },
  codeInput: { fontSize: 32, fontWeight: '700', textAlign: 'center', letterSpacing: 8, paddingVertical: 16, paddingHorizontal: 20, borderWidth: 2, borderColor: colors.border, borderRadius: 12, width: '80%', marginBottom: 20 },
  verifyCodeBtn: { backgroundColor: colors.primary, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, width: '100%', alignItems: 'center', marginBottom: 16 },
  verifyCodeBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  resendCodeBtn: { paddingVertical: 8 },
  resendCodeText: { fontSize: 14, color: colors.primary, fontWeight: '500' },
  btnDisabled: { opacity: 0.6 },
  privacyScroll: { maxHeight: 400, marginBottom: 16 },
  privacySection: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 8 },
  privacyText: { fontSize: 14, color: colors.textSecondary, lineHeight: 22 },
  privacyUpdated: { fontSize: 12, color: colors.textSecondary, fontStyle: 'italic', marginTop: 20, textAlign: 'center' },
  privacyCloseBtn: { backgroundColor: colors.primary, borderRadius: 12, padding: 14, alignItems: 'center' },
  privacyCloseBtnText: { fontSize: 16, fontWeight: '600', color: colors.paper },
  workLocTitle: { fontSize: 14, fontWeight: '500', color: colors.text, marginBottom: 12 },
  workLocItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8, flex: 1 },
  workLocItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  workLocActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  workLocEditBtn: { padding: 6, backgroundColor: colors.primaryLight, borderRadius: 8 },
  workLocDeleteBtn: { padding: 6, backgroundColor: '#FEE2E2', borderRadius: 8 },
  workLocText: { fontSize: 14, color: colors.textSecondary },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  addBtnText: { fontSize: 14, fontWeight: '500', color: colors.primary },
});

const ph=StyleSheet.create({page:{flex:1,backgroundColor:'#FAF6F2'},header:{padding:16,paddingBottom:30,overflow:'hidden',minHeight:145},wave:{position:'absolute',width:500,height:180,borderRadius:250,backgroundColor:'rgba(255,255,255,0.10)',right:-180,top:-105},row:{flexDirection:'row',alignItems:'center',gap:8},brand:{fontSize:22,fontWeight:'800',color:'white'},tag:{fontSize:12,color:'white'},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'white',alignItems:'center',justifyContent:'center'},mode:{alignSelf:'flex-end',flexDirection:'row',borderRadius:20,borderWidth:1,borderColor:'#FFFFFF88',marginTop:10},modeItem:{paddingVertical:7,width:90,alignItems:'center',justifyContent:'center',borderRadius:20},modeText:{color:'white'}});
function tradeGlyph(v:string|undefined):any {return /paint/i.test(v||'')?'color-fill':/electric/i.test(v||'')?'flash':/plumb/i.test(v||'')?'water':/clean/i.test(v||'')?'sparkles':/roof|renovat/i.test(v||'')?'home-outline':'hammer';}

function ProfileSwitch({value,onChange,disabled}:{value:boolean;onChange:(v:boolean)=>void;disabled?:boolean}){return <TouchableOpacity accessibilityRole="switch" accessibilityState={{checked:value,disabled:!!disabled}} disabled={disabled} onPress={()=>onChange(!value)} style={{width:46,height:26,borderRadius:15,padding:3,backgroundColor:value?colors.primary:'#D1D5DB',alignItems:value?'flex-end':'flex-start',justifyContent:'center',opacity:disabled?0.5:1}}><View style={{width:20,height:20,borderRadius:10,backgroundColor:'white'}}/></TouchableOpacity>}
