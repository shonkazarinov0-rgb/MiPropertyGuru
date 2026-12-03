import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, Modal, Alert, StyleSheet, useWindowDimensions, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { pickWorkPhoto } from '../photos/pickWorkPhoto';

export interface PortfolioProject { id?: string; title: string; description?: string; images: string[]; visible?: boolean; image_base64?: string; }
interface Props {
  projects: PortfolioProject[];
  editable?: boolean;
  optional?: boolean;
  onAdd?: (project: PortfolioProject) => Promise<void> | void;
  onHide?: (project: PortfolioProject) => Promise<void> | void;
  onDelete?: (project: PortfolioProject) => Promise<void> | void;
}
export default function PortfolioProjects({ projects, editable, optional, onAdd, onHide, onDelete }: Props) {
  const [deleteTarget,setDeleteTarget]=useState<PortfolioProject|null>(null);
  const [deleteError,setDeleteError]=useState('');
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<PortfolioProject | null>(null);
  const [gallery, setGallery] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { width, height } = useWindowDimensions();
  const closeEditor = () => { if (!busy) setEditing(false); };
  const run = async (action: () => Promise<void> | void) => {
    if (busy) return;
    setBusy(true);
    try { await action(); } catch (error) { Alert.alert('Could not save project', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  };
  const addPhoto = async () => {
    await run(async () => {
      const image = await pickWorkPhoto();
      if (image) setImages(previous => [...previous, image].slice(0, 10));
    });
  };
  const photos = (project: PortfolioProject) => project.images?.length ? project.images : project.image_base64 ? [project.image_base64.startsWith('data:') ? project.image_base64 : `data:image/jpeg;base64,${project.image_base64}`] : [];
  const imageError = () => Alert.alert('Photo unavailable', 'This photo could not be displayed. Try selecting a JPEG or PNG copy.');
  return <View style={s.section}>
    <View style={s.row}><Text style={s.heading}>Portfolio{optional ? ' (Optional)' : ''}</Text>{editable&&<TouchableOpacity accessibilityLabel="Add project" disabled={busy} onPress={()=>{setTitle('');setDescription('');setImages([]);setEditing(true);}}><Ionicons name="add-circle" size={26} color="#FF6A00"/></TouchableOpacity>}</View>
    {optional && <Text style={s.muted}>Add separate projects, each with a title, description and up to 10 photos.</Text>}
    {projects.map((project,index)=><View style={s.card} key={project.id||index}>
      <TouchableOpacity style={{flex:1,flexDirection:'row',alignItems:'center',gap:12}} accessibilityLabel={`Open project ${project.title}`} onPress={()=>setSelected(project)}>
      {photos(project)[0]?<Image source={{uri:photos(project)[0]}} style={s.cover} onError={imageError}/>:<View style={[s.cover,{backgroundColor:'#FFF3EB',alignItems:'center',justifyContent:'center'}]}><Ionicons name="image-outline" size={24} color="#FF6A00"/></View>}
      <View style={{flex:1}}><Text style={{fontSize:15,fontWeight:'700',color:'#222'}}>{project.title}</Text>{!!project.description&&<Text numberOfLines={2} style={{fontSize:12,color:'#666',marginTop:3}}>{project.description}</Text>}<Text style={{fontSize:12,color:'#B84B00',marginTop:5}}>{photos(project).length} photos</Text></View><Ionicons name="chevron-forward" size={18} color="#666"/></TouchableOpacity>
      {editable&&onDelete&&<TouchableOpacity accessibilityLabel={`Delete ${project.title}`} disabled={busy} onPress={()=>(setDeleteError(''),setDeleteTarget(project))} style={{padding:8}}><Ionicons name="trash-outline" size={19} color="#D43B32"/></TouchableOpacity>}
    </View>)}
    {!projects.length&&(editable?<TouchableOpacity disabled={busy} onPress={()=>{setTitle('');setDescription('');setImages([]);setEditing(true);}} style={{borderWidth:1,borderStyle:'dashed',borderColor:'#FF9A59',borderRadius:16,backgroundColor:'#FFF8F3',padding:20,alignItems:'center',gap:7}}><Ionicons name="images-outline" size={32} color="#FF6A00"/><Text style={{fontWeight:'700',color:'#CF4E00'}}>Add your first project</Text><Text style={{fontSize:12,color:'#6B7280',textAlign:'center'}}>Show clients examples of your best work.</Text></TouchableOpacity>:<Text style={s.muted}>No projects added yet.</Text>)}
    <Modal visible={!!deleteTarget} transparent animationType="fade" onRequestClose={()=>setDeleteTarget(null)}><View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',padding:24}}><View style={{backgroundColor:'white',borderRadius:16,padding:20}}><Text style={s.heading}>Delete project?</Text><Text style={s.muted}>{deleteTarget?.title} will be permanently removed.</Text><View style={{flexDirection:'row',justifyContent:'flex-end',gap:20}}><TouchableOpacity disabled={busy} onPress={()=>setDeleteTarget(null)}><Text style={s.link}>Cancel</Text></TouchableOpacity><TouchableOpacity disabled={busy} onPress={()=>run(async()=>{if(deleteTarget&&onDelete){try{await onDelete(deleteTarget);setDeleteTarget(null);}catch(e:any){setDeleteError(e?.message||'Could not delete project.');}}})}><Text style={[s.link,{color:'#D43B32',fontWeight:'700'}]}>{busy?'Deleting…':'Delete'}</Text></TouchableOpacity></View>{!!deleteError&&<Text style={{color:'#D43B32'}}>{deleteError}</Text>}</View></View></Modal>
    <Modal visible={editing} animationType="slide" onRequestClose={closeEditor}>
      <SafeAreaView style={s.page}>
        <LinearGradient colors={['#F45C08','#FF8A36']} style={{padding:20,borderBottomLeftRadius:28,borderBottomRightRadius:28}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontSize:22,fontWeight:'800',color:'white'}}>Add Portfolio Project</Text><TouchableOpacity disabled={busy} accessibilityLabel="Close project editor" onPress={closeEditor} style={{padding:8,borderRadius:12,backgroundColor:'#FFFFFF26'}}><Ionicons name="close" size={24} color="white"/></TouchableOpacity></View><Text style={{color:'white',marginTop:8}}>Showcase your skills and completed work.</Text></LinearGradient>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={{backgroundColor:'white',borderRadius:20,padding:16,borderWidth:1,borderColor:'#E5E7EB',marginBottom:16}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={s.title}>Project photos</Text><Text style={{color:'#FF6A00',fontWeight:'700'}}>{images.length}/10</Text></View>
          <View style={s.grid}>{images.map((uri,index) => <View key={index}><Image source={{uri}} style={s.thumb} onError={imageError}/><TouchableOpacity disabled={busy} style={s.remove} accessibilityLabel={`Remove photo ${index+1}`} onPress={() => setImages(previous => previous.filter((_,i) => i!==index))}><Text style={s.buttonText}>×</Text></TouchableOpacity></View>)}</View>
          {images.length<10 && <TouchableOpacity disabled={busy} onPress={addPhoto} style={{borderWidth:1,borderStyle:'dashed',borderColor:'#FF9A59',backgroundColor:'#FFF8F3',borderRadius:16,padding:22,alignItems:'center',gap:8,marginTop:10}}><Ionicons name="camera-outline" size={32} color="#FF6A00"/><Text style={{color:'#CF4E00',fontWeight:'700'}}>Add Photo</Text><Text style={{fontSize:12,color:'#6B7280'}}>Upload up to 10 photos</Text></TouchableOpacity>}
          {busy && <ActivityIndicator color="#FF6A00"/>}
          </View><View style={{backgroundColor:'white',borderRadius:20,padding:16,borderWidth:1,borderColor:'#E5E7EB'}}><Text style={{fontSize:18,fontWeight:'700',color:'#222'}}>Project details</Text><Text style={s.title}>Project Title *</Text><TextInput style={s.input} value={title} onChangeText={setTitle} maxLength={150} placeholder="e.g. Kitchen Renovation" />
          <Text style={s.title}>Description (Optional)</Text><TextInput style={[s.input,{minHeight:100}]} multiline value={description} onChangeText={setDescription} maxLength={5000} placeholder="Describe the work you completed" textAlignVertical="top"/></View>
          <TouchableOpacity disabled={busy || !title.trim() || !images.length} style={[s.button, (busy || !title.trim() || !images.length) && {opacity:0.4}]} onPress={() => run(async () => { await onAdd?.({title:title.trim(),description:description.trim(),images,visible:true});setEditing(false);})}><Text style={s.buttonText}>Add to Portfolio</Text></TouchableOpacity>
          <TouchableOpacity disabled={busy} onPress={closeEditor}><Text style={s.link}>Cancel</Text></TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
    <Modal visible={!!selected} animationType="slide" onRequestClose={() => {setGallery(null);setSelected(null);}}>
      <SafeAreaView style={s.page}>
        {selected && <>
          <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingVertical:14,borderBottomWidth:1,borderBottomColor:'#EEE8E2'}}><TouchableOpacity accessibilityLabel="Back to portfolio" onPress={()=>{setGallery(null);setSelected(null);}} style={{backgroundColor:'#FFF0E5',borderRadius:12,padding:9}}><Ionicons name="arrow-back" size={22} color="#FF6A00"/></TouchableOpacity><Text style={{fontSize:16,fontWeight:'700',color:'#222'}}>Portfolio</Text></View>
          {gallery === null ? <ScrollView style={{backgroundColor:'#F8F5F1'}} contentContainerStyle={{padding:16,paddingBottom:32}}>
            <View style={{backgroundColor:'#fff',borderRadius:16,padding:16,marginBottom:18,borderWidth:1,borderColor:'#EEE8E2'}}><Text style={{fontSize:23,fontWeight:'700',color:'#222'}}>{selected.title}</Text>{!!selected.description&&<Text style={{fontSize:14,lineHeight:21,color:'#555',marginTop:8}}>{selected.description}</Text>}</View>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10}}><Text style={{fontSize:17,fontWeight:'700',color:'#222'}}>Project photos</Text><View style={{backgroundColor:'#FFE9D8',paddingHorizontal:10,paddingVertical:5,borderRadius:12}}><Text style={{color:'#B84B00',fontSize:12,fontWeight:'600'}}>{photos(selected).length} photos</Text></View></View>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{photos(selected).map((uri,index)=><TouchableOpacity key={index} accessibilityLabel={`Open photo ${index+1} full screen`} onPress={()=>setGallery(index)} style={{width:(width-42)/2,height:(width-42)/2,borderRadius:12,overflow:'hidden',backgroundColor:'#EEE8E2'}}><Image source={{uri}} style={{width:'100%',height:'100%'}} resizeMode="cover" onError={imageError}/><View style={{position:'absolute',bottom:8,right:8,backgroundColor:'#0008',padding:5,borderRadius:8}}><Ionicons name="expand-outline" size={15} color="white"/></View></TouchableOpacity>)}</View>
          </ScrollView> : <View style={s.gallery}>
            <ScrollView key={`${gallery}-${width}`} horizontal pagingEnabled contentOffset={{x:gallery*width,y:0}} showsHorizontalScrollIndicator={false}>
              {photos(selected).map((uri,index) => <View key={index} style={{width,height:height-190,justifyContent:'center'}}><Image source={{uri}} resizeMode="contain" style={{width,height:height-230}} onError={imageError}/><Text style={s.counter}>{index+1} / {photos(selected).length}</Text></View>)}
            </ScrollView>
            <TouchableOpacity accessibilityLabel="Close full-screen photos" onPress={() => setGallery(null)}><Text style={s.counter}>× Close photos</Text></TouchableOpacity>
          </View>}
        </>}
      </SafeAreaView>
    </Modal>
  </View>;
}
const s = StyleSheet.create({
 section:{marginVertical:8},heading:{fontSize:18,fontWeight:'700',color:'#222'},muted:{color:'#666',marginVertical:8},card:{flexDirection:'row',alignItems:'center',padding:8,borderRadius:12,backgroundColor:'#fff',borderWidth:1,borderColor:'#eee',marginVertical:4},cover:{width:105,height:76,borderRadius:8},title:{fontSize:16,fontWeight:'600',marginVertical:10,color:'#222'},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:5},link:{color:'#CF4E00',paddingVertical:12},button:{backgroundColor:'#FF6A00',borderRadius:12,padding:15,alignItems:'center',marginVertical:10},buttonText:{color:'#fff',fontWeight:'700'},page:{flex:1,backgroundColor:'#FAF6F2'},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:20,gap:15},close:{fontSize:34,color:'#555'},content:{padding:20,paddingBottom:50},input:{borderWidth:1,borderColor:'#E5E7EB',padding:14,borderRadius:12,color:'#222',backgroundColor:'#FAF6F2'},grid:{flexDirection:'row',flexWrap:'wrap',gap:10},thumb:{width:80,height:80,borderRadius:8},remove:{position:'absolute',right:0,top:0,backgroundColor:'#C22',padding:4,borderRadius:12},description:{fontSize:16,lineHeight:24,color:'#333',marginBottom:16},projectPhoto:{height:240,borderRadius:12,marginBottom:12},gallery:{flex:1,backgroundColor:'#000'},counter:{color:'#fff',textAlign:'center',padding:12}
});
