import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';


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
  border: '#E5E7EB',
};

const API_BASE = (process.env.EXPO_PUBLIC_BACKEND_URL || Constants.expoConfig?.extra?.backendUrl || 'https://mipropertyguru-production.up.railway.app').replace(/\/+$/, '');


export default function AdminPortalScreen() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [jobData, setJobData] = useState<any>(null);
  const [jobFilter, setJobFilter] = useState('all');
  const [jobSearch, setJobSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'client' | 'contractor'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [page, setPage] = useState('Overview');
  const fetchData = async (credential = secret) => {
    setLoading(true); setError('');
    try {
      const get = async (path: string) => {
        const res = await fetch(`${API_BASE}/api/admin/${path}`, {headers: {'X-Admin-Secret': credential}, cache: 'no-store'});
        if (!res.ok) throw new Error(res.status === 401 ? 'Invalid admin credentials' : `Unable to load ${path} (HTTP ${res.status})`);
        return res.json();
      };
      const [u, st, j] = await Promise.all([get('users'), get('stats'), get('jobs')]);
      setJobData(j);
      setUsers(u.users || []); setStats(st); setSecret(credential); setAuthenticated(true);
    } catch (e: any) { setError(e.message || 'Unable to connect'); setAuthenticated(false); setSecret(''); setUsers([]); setStats(null); setJobData(null); }
    finally { setLoading(false); setRefreshing(false); }
  };
  const handleLogin = async () => {
    setLoading(true); setError('');
    try {
      const res = await fetch(API_BASE + '/api/admin/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password:adminPassword,code})});
      if (!res.ok) throw new Error(res.status === 503 ? 'Owner account is not configured in Railway' : res.status === 429 ? 'Too many attempts. Try again in five minutes.' : 'Sign-in failed (HTTP ' + res.status + ')');
      const data = await res.json();
      await fetchData(data.token);
    } catch(e:any) {setError(e.message || 'Unable to sign in');}
    finally {setAdminPassword(''); setCode(''); setLoading(false);}
  };
  const handleLogout = () => { void fetch(API_BASE + '/api/admin/logout', {method:'POST',headers:{'X-Admin-Secret':secret}}).catch(()=>{}); setAuthenticated(false); setSecret(''); setUsers([]); setStats(null); setJobData(null); };
  const onRefresh = () => { setRefreshing(true); void fetchData(); };

  const filteredUsers = users.filter(user => {
    if (filter !== 'all' && user.role !== filter) return false;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      user.name?.toLowerCase().includes(query) ||
      user.email?.toLowerCase().includes(query) ||
      user.phone?.includes(query)
    );
  });

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  if (!authenticated) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loginContainer}>
          <View style={styles.loginCard}>
            <Ionicons name="shield-checkmark" size={64} color={colors.primary} />
            <Text style={styles.loginTitle}>Admin Portal</Text>
            <Text style={styles.loginSubtitle}>Authorized personnel only</Text>
            
            <TextInput style={styles.passwordInput} placeholder="Admin email" placeholderTextColor={colors.textSecondary} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput
              style={styles.passwordInput}
              placeholder="Admin Password"
              placeholderTextColor={colors.textSecondary}
              value={adminPassword}
              onChangeText={setAdminPassword}
              secureTextEntry
            />
            
            <TextInput style={styles.passwordInput} placeholder="6-digit authenticator code" placeholderTextColor={colors.textSecondary} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
            <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading || !email || !adminPassword || code.length !== 6}>
              <Text style={styles.loginBtnText}>{loading ? "Connecting…" : "Sign In"}</Text>
            </TouchableOpacity>
            
            <Text style={{color: colors.red, marginTop: 8}}>{error}</Text>
            <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
              <Text style={styles.backLinkText}>← Back to App</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle,{color: colors.primary}]}>MiPropertyGuru</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color={colors.red} />
        </TouchableOpacity>
      </View>

      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{padding:16,gap:8}}>
          {['Overview','Users','Jobs','Payments','Disputes','Warranty','Flags'].map(p => <TouchableOpacity key={p} onPress={()=>setPage(p)} style={[styles.filterChip,page===p&&styles.filterChipActive]}><Text style={[styles.filterChipText,page===p&&styles.filterChipTextActive]}>{p}</Text></TouchableOpacity>)}
        </ScrollView>
        {page === 'Overview' && <>
          <Text style={{fontSize:24,fontWeight:'700',marginHorizontal:16}}>Business Overview</Text>
          <View style={styles.statsGrid}>
            {([{label:'Total customers',value:stats?.clients,icon:'people-outline'},{label:'Contractors',value:stats?.contractors,icon:'construct-outline'},{label:'Active jobs',value:jobData?.counts?.in_progress,icon:'briefcase-outline'},{label:'New users (7 days)',value:stats?.registrations_last_7_days,icon:'person-add-outline'}] as const).map(item=><View key={item.label} style={[styles.statCard,{backgroundColor:'#fff',alignItems:'flex-start'}]}><Ionicons name={item.icon} size={24} color={colors.primary}/><Text style={styles.statLabel}>{item.label}</Text><Text style={styles.statValue}>{item.value == null ? '—' : Number(item.value).toLocaleString('en-CA')}</Text></View>)}
          </View>
          <View style={[styles.userCard,{marginHorizontal:16}]}><Text style={styles.sectionTitle}>Monthly platform revenue</Text><Text style={{color:colors.textSecondary}}>Revenue reporting will appear once Stripe Connect is integrated.</Text><View style={{height:120,justifyContent:'space-evenly'}}>{[0,1,2,3].map(n=><View key={n} style={{height:1,backgroundColor:colors.border}}/>)}</View></View>
          <View style={[styles.userCard,{marginHorizontal:16}]}><Text style={styles.sectionTitle}>Requires your attention</Text>{['Open disputes','Overdue warranty requests','Suspicious activity flags','Pending refunds'].map((label,n)=><View key={label} style={[styles.detailRow,{paddingVertical:10}]}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{n===2?stats?.suspicious_activity_flags??'—':'Not connected'}</Text></View>)}</View>
        </>}
        {page !== 'Overview' && page !== 'Users' && page !== 'Jobs' && <View style={[styles.userCard,{margin:16}]}><Text style={styles.sectionTitle}>{page}</Text><Text style={{color:colors.textSecondary}}>This module is not connected yet.</Text></View>}
        {page === 'Jobs' && <View style={styles.section}>
          <Text style={{fontSize:24,fontWeight:'700'}}>Job Monitoring</Text>
          <Text style={{color:colors.textSecondary,marginVertical:8}}>Read-only · Latest 100 job records across both job systems</Text>
          <View style={styles.statsGrid}>{['open','in_progress','completed','cancelled'].map(status=><TouchableOpacity key={status} onPress={()=>setJobFilter(status)} style={[styles.statCard,{backgroundColor:colors.paper,borderWidth:1,borderColor:jobFilter===status?colors.primary:colors.border}]}><Text style={styles.statLabel}>{status.replace('_',' ')}</Text><Text style={styles.statValue}>{jobData?.counts?.[status] ?? '—'}</Text></TouchableOpacity>)}</View>
          <TouchableOpacity onPress={()=>setJobFilter('all')} style={styles.filterChip}><Text>Show all · {jobData?.total_records ?? '—'} records</Text></TouchableOpacity>
          <TextInput style={[styles.passwordInput,{backgroundColor:colors.paper,marginTop:12}]} placeholder="Search job title, trade or client" value={jobSearch} onChangeText={setJobSearch}/>
          {(jobData?.jobs || []).filter((j:any)=>(jobFilter==='all'||j.status===jobFilter)&&[j.title,j.category,j.trade_required,j.client_name,j.posted_by_name,j.id].some(v=>String(v||'').toLowerCase().includes(jobSearch.toLowerCase()))).map((j:any)=><View key={j.source+':'+j.id} style={styles.userCard}><Text style={styles.userName}>{j.title||j.category||j.trade_required||'Untitled job'}</Text><Text style={{color:colors.primary,marginVertical:6}}>{String(j.status||'Unknown').replace('_',' ')}</Text><Text style={styles.detailLabel}>Client: {j.client_name||j.posted_by_name||'—'}</Text><Text style={styles.detailLabel}>Created: {formatDate(j.created_at)}</Text><Text style={styles.detailLabel}>Record type: {j.source==='posted_jobs'?'Job posting':'Job request'}</Text></View>)}
          {!(jobData?.jobs||[]).some((j:any)=>(jobFilter==='all'||j.status===jobFilter)&&[j.title,j.category,j.trade_required,j.client_name,j.posted_by_name,j.id].some(v=>String(v||'').toLowerCase().includes(jobSearch.toLowerCase())))&&<Text style={styles.emptyText}>No matching job records</Text>}
        </View>}
        {page === 'Users' && <>
        {/* Info Banner */}
        <View style={styles.infoBanner}>
          <Ionicons name="information-circle" size={20} color={colors.blue} />
          <Text style={styles.infoBannerText}>
            <Text style={{ fontWeight: '700' }}>Pure Clients</Text> = Users who registered as clients only.{'\n'}
            <Text style={{ fontWeight: '700' }}>Contractors</Text> = Can switch between contractor & client mode.
          </Text>
        </View>

        {/* Filters */}
        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Filter by Role:</Text>
          <View style={styles.filterRow}>
            {['all', 'client', 'contractor'].map((f) => (
              <TouchableOpacity
                key={f}
                style={[styles.filterChip, filter === f && styles.filterChipActive]}
                onPress={() => setFilter(f as any)}
              >
                <Text style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
                  {f === 'all' ? 'All Users' : f === 'client' ? '🏠 Clients' : '👷 Contractors'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, email, or phone..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Users List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Registered Users ({filteredUsers.length} shown · latest 1,000 maximum)
          </Text>
          
          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
          ) : (
            filteredUsers.map((user) => (
              <View key={user.id} style={styles.userCard}>
                <View style={styles.userHeader}>
                  <View style={styles.userAvatar}>
                    <Text style={styles.userAvatarText}>
                      {user.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                    </Text>
                  </View>
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{user.name}</Text>
                    <Text style={styles.userEmail}>{user.email}</Text>
                    <Text style={styles.userPhone}>{user.phone}</Text>
                  </View>
                  <View style={styles.userBadges}>
                    <View style={[
                      styles.roleBadge,
                      user.role === 'contractor' ? styles.contractorBadge : styles.clientBadge
                    ]}>
                      <Text style={styles.roleBadgeText}>
                        {user.role === 'contractor' ? '👷 Contractor' : '🏠 Client'}
                      </Text>
                    </View>
                    {user.has_license && (
                      <View style={styles.licenseBadge}>
                        <Text style={styles.licenseBadgeText}>🪪 Licensed</Text>
                      </View>
                    )}
                  </View>
                </View>
                
                <View style={styles.userDetails}>
                  {user.role === 'contractor' && (
                    <>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Trade:</Text>
                        <Text style={styles.detailValue}>{user.contractor_type || 'N/A'}</Text>
                      </View>
                      {user.business_name && (
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Business:</Text>
                          <Text style={styles.detailValue}>{user.business_name}</Text>
                        </View>
                      )}
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Languages:</Text>
                        <Text style={styles.detailValue}>{(user.languages || ['English']).join(', ')}</Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Can be Client:</Text>
                        <Text style={[styles.detailValue, { color: colors.green }]}>Yes ✓</Text>
                      </View>
                    </>
                  )}
                  {user.role === 'client' && (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Can be Contractor:</Text>
                      <Text style={[styles.detailValue, { color: colors.red }]}>
                        No - Must register as contractor
                      </Text>
                    </View>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Registered:</Text>
                    <Text style={styles.detailValue}>{formatDate(user.created_at)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Last Login:</Text>
                    <Text style={styles.detailValue}>{formatDate(user.last_login)}</Text>
                  </View>
                  {user.suspicious_activity_flagged && (
                    <View style={styles.warningBadge}>
                      <Ionicons name="warning" size={14} color="#B91C1C" />
                      <Text style={styles.warningText}>Suspicious Activity Flagged</Text>
                    </View>
                  )}
                </View>
              </View>
            ))
          )}
          
          {!loading && filteredUsers.length === 0 && (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No users found</Text>
            </View>
          )}
        </View>
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  loginCard: {
    backgroundColor: colors.paper,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
  },
  loginTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginTop: 16,
  },
  loginSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
    marginBottom: 24,
  },
  passwordInput: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: colors.text,
    marginBottom: 16,
  },
  loginBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  loginBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.paper,
  },
  backLink: {
    marginTop: 20,
  },
  backLinkText: {
    fontSize: 14,
    color: colors.primary,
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
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  statCard: {
    width: '47%',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  infoBanner: {
    flexDirection: 'row',
    backgroundColor: colors.blueLight,
    marginHorizontal: 16,
    padding: 12,
    borderRadius: 10,
    gap: 10,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.text,
    lineHeight: 18,
  },
  filterSection: {
    padding: 16,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.text,
  },
  filterChipTextActive: {
    color: colors.paper,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
  },
  userCard: {
    backgroundColor: colors.paper,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.paper,
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  userEmail: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  userPhone: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  userBadges: {
    alignItems: 'flex-end',
    gap: 4,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  contractorBadge: {
    backgroundColor: colors.primaryLight,
  },
  clientBadge: {
    backgroundColor: colors.greenLight,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
  licenseBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  licenseBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#166534',
  },
  userDetails: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.text,
  },
  warningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
  },
  warningText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 12,
  },
});
