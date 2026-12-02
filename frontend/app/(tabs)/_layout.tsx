import { Tabs, Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../../src/auth-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../src/theme';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface TabConfig {
    name: string;
    title: string;
    icon: IoniconsName;
    show: boolean;
}

export default function TabLayout() {
    const { user, loading, isClientMode, isContractorMode, isGuest } = useAuth();

    const router = useRouter();
    const insets = useSafeAreaInsets();
    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        );
    }

    // Must be guest or authenticated
    if (!user && !isGuest) return <Redirect href="/" />;

    // Contractors without active subscription go to paywall
    if (user?.role === 'contractor' && user?.subscription_status !== 'active') {
        return <Redirect href="/payment" />;
    }

    const isContractor = user?.role === 'contractor';
    const isClient = user?.role === 'client';

    const tabs: TabConfig[] = [
        {
            name: 'home',
            title: 'Explore',
            icon: 'search',
            show: true,
        },
        {
            name: 'posted-jobs',
            title: 'My Jobs',
            icon: 'briefcase',
            // Clients always see it; contractors only in client mode
            show: isClient || (isContractor && isClientMode),
        },
        {
            name: 'dashboard',
            title: 'Dashboard',
            icon: 'grid',
            // Only contractors in contractor mode
            show: isContractor && isContractorMode,
        },
        {
            name: 'messages',
            title: 'Messages',
            icon: 'chatbubbles',
            show: !isGuest,
        },
        {
            name: 'profile',
            title: 'Profile',
            icon: 'person',
            show: !isGuest,
        },
    ];

    return (
        <Tabs
            tabBar={!isGuest ? ({state,navigation}) => <View style={{flexDirection:'row',alignItems:'center',backgroundColor:'#FFFFFF',borderTopWidth:1,borderTopColor:'#F0E8E1',paddingTop:8,minHeight:70+Math.max(insets.bottom,8),paddingBottom:Math.max(insets.bottom,8),paddingHorizontal:6}}>{(isContractor&&isContractorMode?['home','dashboard','messages','profile']:['home','posted-jobs','post','messages','profile']).map(name=>{if(name==='post')return <TouchableOpacity key={name} accessibilityRole="button" accessibilityLabel="Post a Job" onPress={()=>router.push('/post-job')} style={{flex:1,alignItems:'center',marginTop:-24}}><LinearGradient colors={['#FF9A42','#F45100']} style={{width:54,height:54,borderRadius:27,alignItems:'center',justifyContent:'center',elevation:5,shadowColor:'#F45100',shadowOpacity:0.3,shadowRadius:6,shadowOffset:{width:0,height:3}}}><Ionicons name="add" size={36} color="white"/></LinearGradient><Text style={{fontSize:11,fontWeight:'600',marginTop:4,color:'#171717'}}>Post a Job</Text></TouchableOpacity>;const tab=tabs.find(t=>t.name===name)!;const route=state.routes.find(r=>r.name===name);const active=state.routes[state.index]?.name===name;return <TouchableOpacity key={name} accessibilityRole="tab" accessibilityState={{selected:active}} onPress={()=>{if(!route)return;const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(!active&&!event.defaultPrevented)navigation.navigate(route.name);}} style={{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:8,borderRadius:16,backgroundColor:active?'#FFE9DA':'transparent'}}><Ionicons name={tab.icon} size={24} color={active?'#FF6A00':'#171717'}/><Text style={{fontSize:11,fontWeight:'600',marginTop:4,color:active?'#FF6A00':'#171717'}}>{tab.title}</Text></TouchableOpacity>;})}</View> : undefined}
            screenOptions={{
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.textDisabled,
                headerShown: false,
                tabBarStyle: {
                    backgroundColor: colors.paper,
                    borderTopColor: colors.border,
                    paddingBottom: 4,
                    height: 56,
                },
                tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            }}
        >
            {tabs.map(({ name, title, icon, show }) => (
                <Tabs.Screen
                    key={name}
                    name={name}
                    options={{
                        title,
                        tabBarIcon: ({ color, size }) => (
                            <Ionicons name={icon} size={size} color={color} />
                        ),
                        href: show ? undefined : null,
                    }}
                />
            ))}
        </Tabs>
    );
}
