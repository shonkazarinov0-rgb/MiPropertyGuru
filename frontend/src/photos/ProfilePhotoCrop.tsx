import React, {useEffect, useMemo} from 'react';
import {Modal, Platform, View, ActivityIndicator} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import * as ImagePicker from 'expo-image-picker';
import {photoDataUri} from './pickWorkPhoto';

export async function selectProfilePhoto() {
  const r = await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:false,quality:0.7,base64:true});
  return r.canceled || !r.assets?.[0] ? null : photoDataUri(r.assets[0]);
}

export default function ProfilePhotoCrop({photo,onCancel,onSave}:{photo:string|null;onCancel:()=>void;onSave:(photo:string)=>void}) {
  const html=useMemo(()=>photo ? `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1,user-scalable=no"><style>
  *{box-sizing:border-box}body{margin:0;background:#151515;color:white;font:16px -apple-system,BlinkMacSystemFont,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}header{display:flex;align-items:center;justify-content:space-between;width:100%;padding:18px 16px}button{background:none;border:0;color:white;font:600 16px sans-serif;padding:12px}#save{color:#ff8a36}h3{margin:0;font-size:18px}canvas{width:min(88vw,420px);height:min(88vw,420px);touch-action:none;border-radius:50%;outline:2px solid #fff;margin-top:24px}p{color:#ccc;text-align:center;padding:0 20px;font-size:14px}input{width:75%;accent-color:#ff6a00;margin:22px 0}#reset{color:#ff8a36}
  </style></head><body><header><button id="cancel">Cancel</button><h3>Crop photo</h3><button id="save" disabled>Save</button></header><canvas id="c" width="640" height="640"></canvas><p>Drag to reposition · Pinch or slide to zoom</p><input id="zoom" aria-label="Zoom" type="range" min="1" max="4" step=".01" value="1"><button id="reset">Reset</button><script>
  const c=document.getElementById('c'),ctx=c.getContext('2d'),im=new Image(),z=document.getElementById('zoom'),save=document.getElementById('save');let x=0,y=0,zoom=1,base=1,ready=false;const pts=new Map();
  function send(v){const msg=JSON.stringify(v);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(msg);else parent.postMessage(msg,'*')}
  function draw(){if(!ready)return;const w=im.width*base*zoom,h=im.height*base*zoom;x=Math.max(-(w-640)/2,Math.min((w-640)/2,x));y=Math.max(-(h-640)/2,Math.min((h-640)/2,y));ctx.fillStyle='#fff';ctx.fillRect(0,0,640,640);ctx.drawImage(im,(640-w)/2+x,(640-h)/2+y,w,h)}
  function setZoom(v){zoom=Math.max(1,Math.min(4,v));z.value=zoom;draw()}
  im.onload=()=>{base=Math.max(640/im.width,640/im.height);ready=true;draw();save.disabled=false};im.onerror=()=>send({type:'error'});im.src=${JSON.stringify(photo)};
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY])};
  c.onpointermove=e=>{if(!pts.has(e.pointerId))return;const old=pts.get(e.pointerId),other=[...pts.entries()].find(p=>p[0]!==e.pointerId);const k=640/c.getBoundingClientRect().width;if(other){const p=other[1],a=Math.hypot(old[0]-p[0],old[1]-p[1]),b=Math.hypot(e.clientX-p[0],e.clientY-p[1]);if(a>0)setZoom(zoom*b/a)}else{x+=(e.clientX-old[0])*k;y+=(e.clientY-old[1])*k}pts.set(e.pointerId,[e.clientX,e.clientY]);draw()};
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>pts.delete(e.pointerId);z.oninput=()=>setZoom(+z.value);document.getElementById('reset').onclick=()=>{x=y=0;setZoom(1)};document.getElementById('cancel').onclick=()=>send({type:'cancel'});save.onclick=()=>{if(ready)send({type:'save',photo:c.toDataURL('image/jpeg',.85)})};
  </script></body></html>`: '',[photo]);
  const receive=(raw:string)=>{try{const m=JSON.parse(raw);if(m.type==='save'&&typeof m.photo==='string'&&m.photo.startsWith('data:image/jpeg;base64,'))onSave(m.photo);else if(m.type==='cancel'||m.type==='error')onCancel()}catch{}};
  const frame=React.useRef<any>(null);
  useEffect(()=>{if(Platform.OS!=='web'||!photo)return;const w=globalThis as any;const listener=(e:any)=>{if(e.source===frame.current?.contentWindow)receive(e.data)};w.addEventListener('message',listener);return()=>w.removeEventListener('message',listener)},[photo,onSave,onCancel]);
  if(!photo)return null;
  return <Modal visible animationType="slide" onRequestClose={onCancel}><SafeAreaView style={{flex:1,backgroundColor:'#151515'}}>{Platform.OS==='web'?React.createElement('iframe',{ref:frame,srcDoc:html,sandbox:'allow-scripts',title:'Crop profile photo',style:{border:0,width:'100%',height:'100%',flex:1}}):<WebView originWhitelist={['*']} source={{html}} onMessage={e=>receive(e.nativeEvent.data)} style={{flex:1,backgroundColor:'#151515'}} scrollEnabled={false} startInLoadingState renderLoading={()=><View style={{flex:1,justifyContent:'center'}}><ActivityIndicator color="#FF6A00"/></View>}/>}</SafeAreaView></Modal>;
}
