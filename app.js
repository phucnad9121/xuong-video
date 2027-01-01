{
const $=i=>document.getElementById(i),FPS=30,LEAD=.15,XF=.3,RATE=48000;
const uid=()=>Math.random().toString(36).slice(2,9);
const blobs=new Map(),imgs=new Map(),auds=new Map(),blurs=new Map(); // key -> dữ liệu nặng, S chỉ giữ key
let lo=null,td=null; // phần làm hàng loạt (hang-loat.js) và theo dõi (theo-doi.js)
let S,cur=0,T=0,playing=null,undo=[],busy=false,stopFlag=false,lastBlob=null,lastInfo=null,lastSrt='',recorder=null;
const FONT='"Be Vietnam Pro",system-ui,sans-serif';

/* ---------- hình minh họa, dùng khi chưa có ảnh ---------- */
function shirt(g,x,y,s,c,sh){
  g.save();g.translate(x,y);g.scale(s,s);
  const p=(f,d)=>{g.fillStyle=f;g.fill(new Path2D(d))},l=(d,w=3)=>{g.strokeStyle=sh;g.lineWidth=w;g.stroke(new Path2D(d))};
  p('#0002','M-190 330Q0 380 215 330L215 350Q0 400 -190 350Z');
  p(sh,'M-150 -190Q-270 -150 -290 -30L-335 250L-262 268L-190 20Z');p(c,'M150 -190Q270 -150 290 -30L335 250L262 268L190 20Z');
  p(c,'M-85 -215Q-170 -200 -205 -160L-190 335Q0 365 190 335L205 -160Q170 -200 85 -215Q0 -170 -85 -215Z');
  p(sh,'M-205 -160L-190 335Q-150 342 -105 346Q-150 80 -120 -205Q-175 -190 -205 -160Z');
  p(sh,'M-70 -232Q0 -200 70 -232L45 -185Q0 -165 -45 -185Z');
  p(c,'M-78 -238L-112 -170L-52 -118L0 -178Z');p(c,'M78 -238L112 -170L52 -118L0 -178Z');
  l('M-78 -238L-112 -170L-52 -118L0 -178L52 -118L112 -170L78 -238');l('M-17 -160L-17 351M17 -160L17 351');l('M-335 215L-262 233M335 215L262 233',4);l('M60 -70H142V20L101 42L60 20Z');
  for(let i=0;i<6;i++){g.fillStyle='#fff';g.beginPath();g.arc(0,-120+i*80,8,0,7);g.fill();g.lineWidth=2;g.stroke()}
  g.restore();
}
function sample(kind){
  const c=document.createElement('canvas');c.width=1080;c.height=1920;const g=c.getContext('2d');
  const bg={full:['#f3b7a4','#e79c86'],neck:['#bcd3e8','#a3bfd9'],cuff:['#e8d9a8','#d9c78c'],duo:['#c9b8e8','#b5a1da'],end:['#e2553a','#c9432a']}[kind];
  g.fillStyle=bg[0];g.fillRect(0,0,1080,1920);g.fillStyle=bg[1];g.fillRect(0,1450,1080,470);
  if(kind=='full'){g.strokeStyle='#5b3a2c';g.lineWidth=14;g.stroke(new Path2D('M540 520Q600 440 540 420Q500 420 505 455M300 660L540 520L780 660'));shirt(g,540,1010,1.42,'#f7f8fb','#ccd3e2')}
  if(kind=='neck')shirt(g,540,1330,3.6,'#f7f8fb','#ccd3e2');
  if(kind=='cuff')shirt(g,-420,480,3.7,'#f7f8fb','#ccd3e2');
  if(kind=='duo'){shirt(g,400,820,1.05,'#31466f','#233355');shirt(g,690,1130,1.05,'#f7f8fb','#ccd3e2')}
  if(kind=='end')shirt(g,540,1050,1.2,'#f7f8fb','#ccd3e2');
  return c;
}
for(const k of['full','neck','cuff','duo','end'])imgs.set('mau-'+k,sample(k));

/* ---------- kịch bản ---------- */
const clean=s=>s.trim().replace(/[.\s]+$/,'');
const spoken=p=>{const m=p.replace(/\s/g,'').match(/^(\d{1,3}(?:[.,]\d{3})+|\d+)(k|đ|vnđ|d)?$/i);if(!m)return p;let n=+m[1].replace(/[.,]/g,'');if(/k/i.test(m[2]||''))n*=1000;
  if(n>=1e6){const r=Math.round(n%1e6/1000);return Math.floor(n/1e6)+' triệu'+(r?' '+r+' nghìn':'')+' đồng'}return n%1000?n+' đồng':n/1000+' nghìn đồng'};
const mk=o=>({id:uid(),img:'mau-full',line:'',sub:'',title:'',cta:'',motion:'in',trans:'fade',fit:'auto',dur:0,from:0,voice:'',vtext:'',vsrc:'',...o});
const MAUV={ // mẫu video theo ngành: chữ, nhạc, chuyển động, câu mở đầu. Câu chữ trung tính, không thêm thông tin sản phẩm
  nam:{look:'navy',music:'bright',m:['down','in','left','up','out','right'],r:['fade','slide'],
    ask:n=>[`Anh em đang tìm ${n}? Xem thử mẫu này nhé.`,'Anh em tìm|'+n+'?'],look2:()=>['Anh em khoan mua, nhìn kỹ mấy chi tiết này đã.','Nhìn kỹ|rồi hãy mua'],list:(n,k)=>[`Anh em xem ${k} điều này trước khi mua ${n}.`,k+' điều|anh em cần xem']},
  congnghe:{look:'neon',music:'soft',m:['in','left','out','right'],r:['slide','cut'],
    ask:n=>[`Đang cần ${n}? Xem nhanh mẫu này nhé.`,'Đang cần|'+n+'?'],look2:()=>['Trước khi mua, xem kỹ mấy điểm này đã.','Xem kỹ|trước khi mua'],list:(n,k)=>[`${k} điểm cần xem trước khi mua ${n}.`,k+' điểm|cần xem']},
  gym:{look:'power',music:'beat',m:['in','right','out','left'],r:['cut','slide','rise'],
    ask:n=>[`Đi tập cần ${n}? Xem thử mẫu này nhé.`,'Đi tập cần|'+n+'?'],look2:()=>['Dân tập khoan mua, nhìn kỹ mấy chi tiết này đã.','Dân tập|nhìn kỹ đã'],list:(n,k)=>[`Dân tập xem ${k} điều này trước khi mua ${n}.`,k+' điều|dân tập cần xem']},
};
function script(p,keys){
  const n=clean(p.name)||'sản phẩm này',pts=p.points.split('\n').map(clean).filter(Boolean).slice(0,6),V=MAUV[p.mauv],M=V?.m||['down','left','out','right','up','in'],R=V?.r||['slide','fade','rise'];
  const open=V?V[p.tpl=='look'?'look2':p.tpl](n,pts.length||3):{ask:[`Bạn đang tìm ${n}? Xem thử mẫu này nhé.`,'Đang tìm|'+n+'?'],look:['Khoan mua, nhìn kỹ mấy chi tiết này đã.','Nhìn kỹ|rồi hãy mua'],list:[`${pts.length||3} điều cần xem trước khi mua ${n}.`,(pts.length||3)+' điều|cần xem']}[p.tpl];
  const a=[mk({line:open[0],title:open[1],motion:'in',trans:'rise'})];
  pts.forEach((t,i)=>a.push(mk({line:(p.tpl=='list'?`Điều thứ ${['nhất','hai','ba','tư','năm','sáu'][i]}: `:'')+t+'.',sub:t,title:p.tpl=='list'?String(i+1):'',motion:M[i%M.length],trans:R[i%R.length]})));
  const pr=p.price.trim(),sz=p.sizes.trim();
  a.push(mk({line:(pr?`Giá ${spoken(pr)}. `:'')+(sz?`Có size ${sz}. `:'')+'Xem chi tiết ở link nhé.',sub:sz?'Size '+sz:'Xem chi tiết ở link',title:pr||'Xem ngay',cta:'Xem ở link',motion:'in'}));
  a.forEach((s,i)=>s.img=keys[i%keys.length]);if(keys.length>1&&keys[0].startsWith('mau-'))a[a.length-1].img='mau-end';
  return a;
}
const kichBan=(p,keys)=>{const a=script(p,keys);if(imgs.has(p.clip))Object.assign(a[0],{img:p.clip,motion:'none',dur:p.clipGiay});return Object.assign(S,{kb:p.tpl,km:p.mauv}),a}; // kb, km: kiểu và mẫu đã dùng, cho bảng theo dõi
// Giọng mặc định: VieNeu. Điện thoại, máy ít bộ nhớ hoặc đang bật tiết kiệm dữ liệu thì dùng giọng nhẹ, vì VieNeu phải tải 272 MB
const GMD=/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)||navigator.deviceMemory<4||navigator.connection?.saveData?'t:ngoc_huyen':'w:Hải Đăng';
const first=()=>{const p={name:'áo sơ mi trắng đi làm',price:'320.000đ',sizes:'S đến XXL',points:'Cổ đứng, cài kín cúc\nTay dài, có thể xắn lên\nCó hai màu trắng và xanh navy',tpl:'ask'};
  return{...p,scenes:script(p,['mau-full','mau-neck','mau-cuff','mau-duo']),pics:[],music:'bright',mkey:'',mauv:'',kb:'ask',km:'',clip:'',clipGiay:0,vol:35,look:'pop',chay:'tu',tag:'VIDEO MẪU',voice:GMD,auto:true,res:'1080'}};

/* ---------- thời gian ---------- */
const alen=s=>auds.get(s.voice)?.duration||0;
const dur=s=>Math.max(+s.dur||0,alen(s)?alen(s)+LEAD+.3:0)||Math.min(9,Math.max(2,(s.sub||s.line).split(/\s+/).length*.28+.9));
const plan=()=>{let t=0;return S.scenes.map(s=>{const d=dur(s),r={s,t,d};t+=d;return r})};
const total=()=>S.scenes.reduce((a,s)=>a+dur(s),0);

/* ---------- vẽ khung hình (hệ tọa độ 1080×1920) ---------- */
function picture(g,s,p){
  const im=imgs.get(s.img);if(!im){g.fillStyle='#222';g.fillRect(0,0,1080,1920);return}
  const w=im.width,h=im.height,r=w/h,blur=s.fit=='blur'||(s.fit=='auto'&&r>.86),z=s.motion=='in'?1+.1*p:s.motion=='out'?1.1-.1*p:s.motion=='none'?1:1.12;
  const mx={left:.5-p,right:p-.5}[s.motion]||0,my={up:.5-p,down:p-.5}[s.motion]||0;
  const put=(src,sw,sh,k)=>{const a=sw*k,b=sh*k;g.drawImage(src,540-a/2-mx*Math.max(0,a-1080),960-b/2-my*Math.max(0,b-1920),a,b)};
  g.imageSmoothingQuality='high';
  if(!blur){put(im,w,h,Math.max(1080/w,1920/h)*z);return}
  let b=blurs.get(s.img);
  if(!b){b=document.createElement('canvas');b.width=27;b.height=48;const c=b.getContext('2d'),k=Math.max(27/w,48/h);c.drawImage(im,13.5-w*k/2,24-h*k/2,w*k,h*k);c.fillStyle='#0004';c.fillRect(0,0,27,48);blurs.set(s.img,b)}
  g.drawImage(b,0,0,1080,1920);
  const k=Math.min(1000/w,1240/h)*(1+(z-1)*.5),a=w*k,c=h*k;g.save();g.shadowColor='#0008';g.shadowBlur=50;g.shadowOffsetY=20;g.drawImage(im,540-a/2,900-c/2,a,c);g.restore();
}
const words=t=>{let hl=false;const o=[];t.split(/(\*\*)/).forEach(x=>{if(x=='**')hl=!hl;else x.split(/(\||\s+)/).forEach(w=>{if(w=='|')o.push({br:1});else if(w.trim())o.push({w,hl})})});return o};
function text(g,t,o){ // o: size,y,max,fill,hl,stroke,box,alpha,scale, cur: số thứ tự từ đang đọc
  g.save();g.globalAlpha*=o.alpha??1;g.font=`800 ${o.size}px ${FONT}`;g.textBaseline='middle';g.lineJoin='round';
  const sp=g.measureText(' ').width,rows=[[]];let w=0;
  let n=0;for(const x of words(t)){if(!x.br)x.n=n++;if(x.br){rows.push([]);w=0;continue}x.l=g.measureText(x.w).width;if(w&&w+sp+x.l>o.max){rows.push([]);w=0}rows.at(-1).push(x);w+=(w?sp:0)+x.l}
  const lh=o.size*1.28,H=rows.length*lh;g.translate(540,o.y);g.scale(o.scale||1,o.scale||1);
  const width=r=>r.reduce((a,x)=>a+x.l,0)+sp*(r.length-1);
  if(o.box){const W=Math.max(...rows.map(width))+70;g.fillStyle=o.box;g.beginPath();g.roundRect(-W/2,-H/2-20,W,H+40,22);g.fill()}
  rows.forEach((r,i)=>{let x=-width(r)/2;const y=-H/2+lh*(i+.5);for(const q of r){
    const dang=q.n===o.cur;if(dang){g.save();g.translate(x+q.l/2,y);g.scale(1.1,1.1);g.translate(-x-q.l/2,-y)}
    if(o.stroke){g.strokeStyle=o.stroke;g.lineWidth=o.size*.2;g.strokeText(q.w,x,y)}
    if(o.shade){g.shadowColor='#000c';g.shadowBlur=o.size*.3;g.shadowOffsetY=4}
    g.fillStyle=q.hl||dang?o.hl:o.fill;g.fillText(q.w,x,y);if(dang)g.restore();x+=q.l+sp}});
  g.restore();
}
const LOOK={pop:{t:{fill:'#ffdc00',hl:'#fff',stroke:'#000'},s:{fill:'#fff',hl:'#ffdc00',stroke:'#000'}},clean:{t:{fill:'#fff',hl:'#ffd9cf',shade:1},s:{fill:'#fff',hl:'#ffc2b3',shade:1}},navy:{t:{fill:'#fff',hl:'#ffd166',box:'#17264a'},s:{fill:'#fff',hl:'#ffd166',box:'#17264acc',size:58}},neon:{t:{fill:'#5ef0ff',hl:'#fff',box:'#0b1220'},s:{fill:'#fff',hl:'#5ef0ff',box:'#0b1220cc',size:58}},power:{t:{fill:'#fff',hl:'#ffdc00',stroke:'#c2410c'},s:{fill:'#fff',hl:'#ff6b2c',stroke:'#000'}},card:{t:{fill:'#17132b',hl:'#d9341a',box:'#fff'},s:{fill:'#17132b',hl:'#d9341a',box:'#fff'}}};
function groups(t){ // chia phụ đề thành cụm ngắn chạy theo lời đọc
  if(t.includes('**')||t.includes('|'))return t.split('|').map(x=>x.trim()).filter(Boolean);
  const o=[];let b='';for(const w of t.split(/\s+/)){if(b&&(b+' '+w).length>26){o.push(b);b=w}else b=b?b+' '+w:w;if(/[.?!,:]$/.test(w)&&b.length>10){o.push(b);b=''}}if(b)o.push(b);return o;
}
const chuan=w=>w.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''),nang=w=>chuan(w).length+2; // từ dài đọc lâu hơn, đoán theo số chữ cái
let mocNho=['',null];
function moc(s){ // vị trí bắt đầu của từng từ phụ đề, tính theo phần của lời đọc (0..1)
  const t=s.sub||s.line,k=t+'\n'+s.line;if(mocNho[0]==k)return mocNho[1];
  const a=groups(t).map(x=>words(x).filter(w=>!w.br).map(w=>w.w)),p=a.flat().map(chuan),L=s.line.split(/\s+/).filter(chuan),l=L.map(chuan);
  let j=-1;if(p.length&&s.sub)for(let i=0;i+p.length<=l.length&&j<0;i++)if(p.every((w,k)=>w==l[i+k]))j=i; // phụ đề nằm trong lời đọc thì lấy đúng chỗ đó
  const W=j<0?a.flat():L,c=[0];for(const w of W)c.push(c.at(-1)+nang(w));const o=j<0?0:j,b=a.flat().map((_,i)=>c[o+i]/c.at(-1));
  return(mocNho=[k,{a,b}])[1];
}
function srt(){ // phụ đề rời dạng SRT, mỗi cụm một dòng, cùng mốc thời gian với phụ đề vẽ trên video
  const f=x=>{const m=Math.round(x*1000),z=(n,k=2)=>String(n).padStart(k,'0');return`${z(Math.floor(m/36e5))}:${z(Math.floor(m/6e4)%60)}:${z(Math.floor(m/1e3)%60)},${z(m%1e3,3)}`},o=[];
  for(const{s,t,d}of plan()){const x=s.sub||s.line;if(!x.trim())continue;const{a,b}=moc(s),g=groups(x),V=alen(s)||d-LEAD-.3;let n=0;
    const bd=a.map((w,i)=>{const v=i?t+LEAD+b[n]*V:t+LEAD;n+=w.length;return v});
    g.forEach((c,i)=>{const chu=c.replace(/\*\*/g,'').replace(/\s*\|\s*/g,' ').trim();if(chu)o.push(`${o.length+1}\n${f(bd[i])} --> ${f(Math.min(bd[i+1]??t+d,t+d))}\n${chu}\n`)})}
  return o.join('\n');
}
function words2(g,s,e,d){
  const L=LOOK[S.look],k=Math.min(1,e/.18);
  if(s.title)text(g,s.title,{...L.t,size:s.title.replace(/\|/g,'').length>26?88:112,y:470,max:900,alpha:k*Math.min(1,(d-e)/.12),scale:1.25-.25*k});
  const t=s.sub||s.line;
  if(t&&e>LEAD-.05){const{a,b}=moc(s),g2=groups(t),q=Math.min(.999,(e-LEAD)/(alen(s)||d-LEAD-.3));let w=-1;while(w+1<b.length&&b[w+1]<=q)w++;
    let i=0,r=w;while(i<a.length-1&&r>=a[i].length)r-=a[i++].length;if(w<0)r=-1;
    text(g,g2[i],{size:66,...L.s,y:s.cta?1290:1370,max:880,cur:S.chay=='tu'?r:-1})}
  if(s.cta){const z=1+.03*Math.sin(e*7);text(g,s.cta,{size:62,y:1470,max:800,fill:'#fff',hl:'#fff',box:'#d9341a',alpha:k,scale:z})}
}
function scene(g,x,e,hasText=true){picture(g,x.s,Math.min(1,Math.max(0,e/x.d)));if(hasText)words2(g,x.s,e,x.d)}
function frame(g,W,t,P=plan()){
  const k=W/1080;g.setTransform(k,0,0,k,0,0);g.globalAlpha=1;
  let i=P.findIndex(x=>t<x.t+x.d);if(i<0)i=P.length-1;const x=P[i],e=t-x.t,prev=P[i-1],q=e/XF,m=prev?.s.trans;
  if(prev&&q<1&&m!='cut'){const z=1-Math.pow(1-q,3);picture(g,prev.s,1);g.save();
    if(m=='fade')g.globalAlpha=q;else if(m=='slide')g.translate(1080*(1-z),0);else g.translate(0,1920*(1-z));scene(g,x,e);g.restore()}
  else scene(g,x,e);
  if(S.tag){g.save();g.font=`800 38px ${FONT}`;const w=g.measureText(S.tag).width;g.fillStyle='#fff';g.beginPath();g.roundRect(44,130,w+44,70,12);g.fill();g.fillStyle='#17132b';g.textBaseline='middle';g.fillText(S.tag,66,166);g.restore()}
}
/* ---------- clip tự quay ---------- */
const laClip=v=>v?.tagName=='VIDEO',viTri=(v,s,e)=>Math.max(0,Math.min(v.duration-.05,(+s.from||0)+Math.max(0,e)));
const cho=(v,ten,giay)=>new Promise((r,j)=>{const h=setTimeout(()=>j(Error('clip không phản hồi')),giay*1000);v.addEventListener(ten,()=>{clearTimeout(h);r()},{once:true});v.addEventListener('error',()=>{clearTimeout(h);j(Error('không đọc được clip'))},{once:true})});
async function moClip(blob){ // trả về thẻ video không tiếng, dùng như một ảnh khi vẽ
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.close=()=>{const u=v.src;v.removeAttribute('src');v.load();URL.revokeObjectURL(u)};
  const xong=cho(v,'loadeddata',20);v.src=URL.createObjectURL(blob);await xong;
  if(v.duration==Infinity){const x=cho(v,'durationchange',20);v.currentTime=1e9;await x} // clip quay bằng trình duyệt không ghi sẵn độ dài
  if(!v.videoWidth||!(v.duration>.2)||!isFinite(v.duration))throw Error('không đọc được clip');
  v.width=v.videoWidth;v.height=v.videoHeight;const s=cho(v,'seeked',10);v.currentTime=.001;await s;return v;
}
function dongBo(){ // xem trước: cho clip chạy theo thời điểm T
  if(busy)return;const P=plan(),x=P.find(x=>T<x.t+x.d)||P.at(-1);
  for(const[k,v]of imgs){if(!laClip(v))continue;const dang=x.s.img==k,o=viTri(v,x.s,T-x.t);
    if(dang&&playing&&o<v.duration-.1){if(Math.abs(v.currentTime-o)>.3)v.currentTime=o;if(v.paused)v.play().catch(()=>{})}
    else{if(!v.paused)v.pause();if(dang&&!v.seeking&&Math.abs(v.currentTime-o)>.03){v.addEventListener('seeked',show,{once:true});v.currentTime=o}}}
}
async function tuaClip(P,t){ // khi xuất: tua clip đến đúng khung rồi mới vẽ
  const x=P.find(x=>t<x.t+x.d)||P.at(-1),v=imgs.get(x.s.img);if(!laClip(v))return;
  const o=viTri(v,x.s,t-x.t)+.004;if(Math.abs(v.currentTime-o)<.001)return;const s=cho(v,'seeked',10);v.currentTime=o;await s; // cộng 4 ms để không rơi đúng ranh giới hai khung
  // Chrome có thể báo seeked khi hình vẫn là khung cũ. Xem mốc thời gian của khung: khớp thì vẽ, chưa khớp thì chờ đến khi 50 ms không đổi nữa
  for(let cu=NaN,luc=performance.now();;){const f=new VideoFrame(v),m=f.timestamp/1e6;f.close();if(o-m>=-.001&&o-m<1/60)return;if(m!=cu){cu=m;luc=performance.now()}else if(performance.now()-luc>50)return;await nghi()}
}
const pv=$('cv').getContext('2d');
function show(){
  dongBo();
  frame(pv,540,T);
  if($('safe').checked){pv.fillStyle='#d9341a55';pv.fillRect(0,1560,1080,360);pv.fillRect(940,760,140,800);pv.fillRect(0,0,1080,110)}
  const d=total();$('seek').value=T/d*1000;const f=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');$('time').textContent=f(T)+' / '+f(d);
}

/* ---------- âm thanh ---------- */
let AC=null;const ac=()=>AC||=new AudioContext({sampleRate:RATE});
function tune(c,out,len,kind){
  const bpm={bright:112,soft:80,beat:122}[kind],b=60/bpm,ch=[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],hz=m=>440*2**((m-69)/12);
  const note=(f,t,d,v,type='sine')=>{if(t>=len)return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.015);g.gain.exponentialRampToValueAtTime(.0005,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d)};
  for(let i=0;i*b*4<len;i++){const s=i*b*4,k=ch[i%4];k.forEach(m=>note(hz(m-12),s,b*4.2,.13,'triangle'));
    for(let j=0;j<8;j++)note(hz(k[[0,1,2,1][j%4]]+(j%4==3?12:0)),s+j*b/2,.4,kind=='soft'?.1:.13);
    if(kind!='soft')for(let j=0;j<4;j++){const t=s+j*b;if(t>=len)break;const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(125,t);o.frequency.exponentialRampToValueAtTime(45,t+.12);g.gain.setValueAtTime(kind=='beat'?.55:.32,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(out);o.start(t);o.stop(t+.21)}}
}
let mixKey='',mixBuf=null;
async function mix(){
  const P=plan(),len=total(),key=JSON.stringify([P.map(x=>[x.t,x.s.voice]),S.music,S.mkey,S.vol,len]);if(key==mixKey)return mixBuf;
  const c=new OfflineAudioContext(2,Math.ceil(len*RATE),RATE),cmp=c.createDynamicsCompressor();cmp.connect(c.destination);
  const any=P.some(x=>alen(x.s)),bed=c.createGain(),v0=S.vol/100*(any?.55:1);bed.connect(cmp);bed.gain.setValueAtTime(v0,0);
  for(const x of P){const a=auds.get(x.s.voice);if(!a)continue;const n=c.createBufferSource(),g=c.createGain();n.buffer=a;let pk=.01;const D=a.getChannelData(0);for(let i=0;i<D.length;i+=4)pk=Math.max(pk,Math.abs(D[i]));g.gain.value=.85/pk;n.connect(g).connect(cmp);n.start(x.t+LEAD);
    bed.gain.setTargetAtTime(v0*.35,Math.max(0,x.t+LEAD-.1),.06);bed.gain.setTargetAtTime(v0,x.t+LEAD+a.duration,.12)}
  if(S.music=='file'&&auds.get(S.mkey)){const n=c.createBufferSource();n.buffer=auds.get(S.mkey);n.loop=true;n.connect(bed);n.start()}
  else if(S.music!='off'&&S.music!='file')tune(c,bed,len,S.music);
  const b=await c.startRendering();let pk=0;for(let h=0;h<2;h++)for(const x of b.getChannelData(h))pk=Math.max(pk,Math.abs(x));
  const k=pk>.001?.89/pk*(any||S.music=='off'?1:Math.min(1,.3+S.vol/100)):1,F=.6*RATE;
  for(let h=0;h<2;h++){const D=b.getChannelData(h),n=D.length;for(let i=0;i<n;i++)D[i]*=k*Math.min(1,(n-i)/F)}
  mixKey=key;return mixBuf=b;
}
function pause(){for(const v of imgs.values())if(laClip(v))v.pause();if(!playing)return;cancelAnimationFrame(playing.r);try{playing.n.stop()}catch{}playing=null;$('play').textContent='Phát'}
async function play(){
  if(playing)return pause();if(T>=total()-.05)T=0;
  const c=ac();await c.resume();const b=await mix(),n=c.createBufferSource();n.buffer=b;n.connect(c.destination);const t0=c.currentTime+.05-T;n.start(c.currentTime+.05,T);
  const me=playing={n,r:0};$('play').textContent='Dừng';
  const tick=()=>{if(playing!=me)return;T=Math.max(0,c.currentTime-t0);if(T>=total()){T=total()-.001;show();return pause()}show();me.r=requestAnimationFrame(tick)};tick();
}

/* ---------- lưu trong trình duyệt ---------- */
const dbp=new Promise(r=>{try{const q=indexedDB.open('xuong-video',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}});
const idb=async(m,f)=>{const d=await dbp;if(!d)return;return new Promise(r=>{try{const t=d.transaction('k',m),q=f(t.objectStore('k'));q.onsuccess=()=>r(q.result);q.onerror=()=>r()}catch{r()}})};
let st;const save=()=>{clearTimeout(st);const x=S;st=setTimeout(()=>idb('readwrite',o=>o.put(x,'state')),400)}; // giữ x vì dungMot() tạm đổi S
const nap=async(kind,blob,key)=>kind=='img'?imgs.set(key,await picImg(blob)):kind=='clip'?imgs.set(key,await moClip(blob)):auds.set(key,await new OfflineAudioContext(1,1,RATE).decodeAudioData(await blob.arrayBuffer()));
async function put(kind,blob,key=uid()){ // đọc trước, lưu sau, để file hỏng không lọt vào dự án
  await nap(kind,blob,key);
  blobs.set(key,{kind,blob});idb('readwrite',o=>o.put({kind,blob},'b-'+key));return key;
}
async function picImg(blob){const b=await createImageBitmap(blob),k=Math.min(1,2160/Math.max(b.width,b.height));if(k==1)return b;const c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(b,0,0,c.width,c.height);return c}

/* ---------- giao diện ---------- */
const PROD=['name','price','sizes','points','tpl','mauv','music','vol','look','chay','tag','voice','res'],VN={t:[['Miền Bắc',[['ngoc_huyen','Ngọc Huyền (nữ)'],['mai_anh','Mai Anh (nữ)'],['truc_ly','Trúc Ly (nữ)'],['ngoc_linh','Ngọc Linh (nữ)'],['doan_trang','Đoan Trang (nữ)'],['quynh_anh','Quỳnh Anh (nữ)'],['hai_dang','Hải Đăng (nam)'],['thien_minh','Thiện Minh (nam)'],['adam_bua','Adam bựa (nam)'],['minh_duc','Minh Đức (nam)'],['pham_tuyen','Phạm Tuyên (nam)'],['xuan_vinh','Xuân Vĩnh (nam)'],['thanh_binh','Thanh Bình (nam)'],['quoc_tuan','Quốc Tuấn (nam)'],['thien_tam_duc','Thiền Tâm Đức (nam)']]],['Miền Trung',[['ngoc_tran','Ngọc Trân (nữ)'],['quang_son','Quang Sơn (nam)']]],['Miền Nam',[['thuy_dung','Thùy Dung (nữ)'],['my_duyen','Mỹ Duyên (nữ)'],['thuc_doan','Thục Đoan (nữ)'],['kim_thanh','Kim Thanh (nữ)'],['thai_son','Thái Sơn (nam)'],['minh_triet','Minh Triết (nam)'],['duc_tri','Đức Trí (nam)']]]]},SC=['line','sub','title','cta','motion','trans','fit','dur','from'];
let snapT=0;
function mark(force){const n=Date.now();if(force||n-snapT>1200){undo.push(JSON.stringify(S));if(undo.length>60)undo.shift();$('undo').disabled=false}snapT=force?0:n}
function strip(){
  cur=Math.min(cur,S.scenes.length-1);
  $('strip').replaceChildren(...S.scenes.map((s,i)=>{const b=document.createElement('button'),c=document.createElement('canvas'),t=document.createElement('span');c.width=126;c.height=196;const g=c.getContext('2d');g.setTransform(126/1080,0,0,126/1080,0,-14);picture(g,s,.5);
    t.textContent=dur(s).toFixed(1)+' giây'+(alen(s)?' ♪':'');b.append(c,t);b.setAttribute('aria-pressed',i==cur);b.setAttribute('aria-label',`Cảnh ${i+1}`);b.onclick=()=>pickScene(i);return b}));
}
function form(){
  const s=S.scenes[cur];$('which').textContent=`Cảnh ${cur+1}/${S.scenes.length}`;for(const k of SC)if(document.activeElement!=$(k))$(k).value=s[k];$('ofrom').hidden=!laClip(imgs.get(s.img));$('boclip').hidden=!S.clip;
  $('left').disabled=!cur;$('right').disabled=cur==S.scenes.length-1;$('del').disabled=S.scenes.length<2;$('vdel').disabled=!s.voice;
  $('vstate').textContent=!s.voice?(S.auto&&!s.mute&&s.line.trim()?'Cảnh này sẽ có giọng khi bấm Phát.':'Cảnh này không có giọng đọc.'):stale(s)?(S.auto?'Lời hoặc giọng đã đổi, sẽ tự đọc lại khi bấm Phát.':'Lời hoặc giọng đã đổi, hãy bấm Đọc lại mọi cảnh.'):`Đã có giọng đọc, ${alen(s).toFixed(1)} giây.`;
  const d=doc(s.line);$('tdxem').textContent=d!=s.line?'Cảnh này sẽ đọc là: '+d:'';
}
const BAD=/(^|[^\p{L}])(tốt nhất|đẹp nhất|rẻ nhất|số 1|số một|duy nhất|100%|cam kết|chính hãng|không nhăn|không phai)(?![\p{L}])/iu;
function all(){
  for(const k of PROD)if(document.activeElement!=$(k)&&$(k).value!=S[k])$(k).value=S[k];
  const m=[S.name,S.points,...S.scenes.flatMap(s=>[s.line,s.sub,s.title])].join('\n').match(BAD);
  $('auto').checked=S.auto;$('claims').hidden=!m;if(m)$('claims').textContent=`Có từ "${m[2]}": chỉ dùng khi shop chứng minh được.`;
  $('imgnote').textContent=S.pics.length?`Đã có ${S.pics.length} ảnh. Kéo thả thêm vào đây cũng được.`:'Hoặc kéo thả ảnh vào đây. Đang dùng hình vẽ minh họa.';
  strip();form();T=Math.min(T,total()-.001);show();save();
}
function pickScene(i){pause();cur=i;const x=plan()[i];T=x.t+Math.min(.6,x.d/2);strip();form();show()}
for(const k of PROD)$(k).addEventListener('input',e=>{mark();if(k=='music'||k=='vol')pause();S[k]=k=='vol'?+e.target.value:e.target.value;if(k=='mauv'&&MAUV[S.mauv]){const{look,music}=MAUV[S.mauv];pause();Object.assign(S,{look,music})}if(k=='music'&&S.music=='file'&&!S.mkey)$('mfile').click();all()});
for(const k of SC)$(k).addEventListener('input',e=>{mark();pause();S.scenes[cur][k]=k=='dur'||k=='from'?Math.min(k=='dur'?20:600,Math.max(0,+e.target.value||0)):e.target.value;all()});
$('undo').onclick=()=>{pause();S=JSON.parse(undo.pop());snapT=0;$('undo').disabled=!undo.length;document.activeElement.blur();all()};
$('gen').onclick=()=>{pause();mark(1);S.scenes=kichBan(S,S.pics.length?S.pics:['mau-full','mau-neck','mau-cuff','mau-duo']);cur=0;T=.6;all()};
$('add').onclick=()=>{mark(1);S.scenes.splice(cur+1,0,mk({img:S.scenes[cur].img,line:'Lời đọc mới.'}));all();pickScene(cur+1)};
$('dup').onclick=()=>{mark(1);S.scenes.splice(cur+1,0,{...S.scenes[cur],id:uid()});all();pickScene(cur+1)};
$('del').onclick=()=>{mark(1);S.scenes.splice(cur,1);all();pickScene(cur)};
const move=d=>{mark(1);const[a]=S.scenes.splice(cur,1);S.scenes.splice(cur+d,0,a);all();pickScene(cur+d)};$('left').onclick=()=>move(-1);$('right').onclick=()=>move(1);
$('play').onclick=async()=>{if(playing)return pause();ac().resume();if(S.auto)await speakAll().catch(()=>{});return play().catch(e=>{pause();$('xmsg').textContent='Không phát được âm thanh: '+e.message})};
$('seek').oninput=e=>{pause();T=Math.min(total()-.001,e.target.value/1000*total());const i=plan().findIndex(x=>T<x.t+x.d);if(i!=cur&&i>=0){cur=i;strip();form()}show()};
$('safe').onchange=show;

/* ảnh */
async function addPics(files){
  if(busy){$('imgnote').textContent='Đang xử lý, hãy thêm ảnh sau khi xong.';return}
  const ok=[];let bad=0;for(const f of files){if(!f.type.startsWith('image/'))continue;try{ok.push(await put('img',f))}catch{bad++}}
  if(ok.length){pause();mark(1);S.pics.push(...ok);S.scenes.forEach((s,i)=>{if(!S.clip||s.img!=S.clip)s.img=S.pics[i%S.pics.length]});all()}
  if(bad)$('imgnote').textContent=`${bad} ảnh không đọc được, hãy dùng JPG hoặc PNG.`;
}
$('pick').onclick=()=>$('files').click();$('files').onchange=e=>{addPics([...e.target.files]);e.target.value=''};
$('swap').onclick=()=>$('one').click();$('one').onchange=async e=>{const f=e.target.files[0],id=S.scenes[cur].id;e.target.value='';if(!f)return;try{const k=await put('img',f);mark(1);S.pics.push(k);const s=S.scenes.find(x=>x.id==id);if(s){if(s.img==S.clip)S.clip='';s.img=k}all()}catch{$('vstate').textContent='Ảnh này không đọc được, hãy dùng JPG hoặc PNG.'}};
const vung=e=>e?.target.closest?.('#lo')?'lodrop':'drop',sang=id=>['drop','lodrop'].forEach(k=>$(k).classList.toggle('on',k==id));
$('clip').onclick=()=>$('fclip').click();$('fclip').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy)return;
  try{if(f.size>1e8)throw Error('clip lớn quá 100 MB, hãy cắt ngắn trước');const k=await put('clip',f);pause();mark(1);S.clip=k;S.clipGiay=+Math.min(8,imgs.get(k).duration).toFixed(1);
    Object.assign(S.scenes[0],{img:k,motion:'none',dur:S.clipGiay,from:0});cur=0;T=.3;all();$('vstate').textContent='Đã đặt clip vào cảnh 1, không lấy tiếng. Muốn giữ tiếng gốc: bấm Dùng file giọng và chọn lại chính clip này.'}
  catch(e){$('vstate').textContent='Chưa dùng được clip: '+e.message+'. Hãy thử MP4 (H.264).'}};
$('boclip').onclick=()=>{pause();mark(1);const k=S.clip;S.clip='';S.scenes.forEach((s,i)=>{if(s.img==k)Object.assign(s,{img:S.pics[i%S.pics.length]||'mau-full',motion:'in',dur:0,from:0})});all()};
addEventListener('dragover',e=>{e.preventDefault();sang(vung(e))});addEventListener('dragleave',()=>sang());
addEventListener('drop',e=>{e.preventDefault();sang();if(vung(e)=='lodrop')lo?.keo(e.dataTransfer);else addPics([...e.dataTransfer.files])});
addEventListener('paste',e=>{const f=[...e.clipboardData.files];if(f.length)addPics(f)});

/* giọng */
const give=(id,k,text,src)=>{const s=S.scenes.find(x=>x.id==id);if(s){s.voice=k;s.vtext=text;s.vsrc=src;s.mute=!k}};
$('vfile').onclick=()=>$('aud').click();$('aud').onchange=async e=>{const f=e.target.files[0],id=S.scenes[cur].id;e.target.value='';if(!f)return;try{const k=await put('aud',f);pause();mark(1);give(id,k,'','file');all()}catch{$('vstate').textContent='File âm thanh này không đọc được, hãy dùng MP3 hoặc WAV.'}};
$('vdel').onclick=()=>{pause();mark(1);give(S.scenes[cur].id,'','','');all()};
$('mfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const k=await put('aud',f);pause();mark(1);S.mkey=k;S.music='file';all()}catch{$('vmsg').textContent='File nhạc này không đọc được.'}};
$('music').addEventListener('change',()=>{if(S.music=='file')$('mfile').click()});
$('rec').onclick=async()=>{
  if(recorder){recorder.stop();return}
  try{pause();const id=S.scenes[cur].id,m=await navigator.mediaDevices.getUserMedia({audio:true}),r=recorder=new MediaRecorder(m),c=[];
    r.ondataavailable=e=>c.push(e.data);r.onstop=async()=>{m.getTracks().forEach(t=>t.stop());recorder=null;$('rec').textContent='Thu âm';try{const k=await put('aud',new Blob(c,{type:r.mimeType}));mark(1);give(id,k,'','rec');all()}catch{$('vstate').textContent='Bản thu quá ngắn hoặc bị lỗi, hãy thu lại.'}};
    r.start();$('rec').textContent='Dừng thu';$('vstate').textContent='Đang thu, hãy đọc lời của cảnh này.'}
  catch{recorder=null;$('vstate').textContent='Không mở được micro. Hãy cho phép micro, hoặc tải file giọng lên.'}};
const local=/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
/* ---------- từ điển sửa cách đọc: mỗi dòng "viết = đọc", dùng chung cho mọi dự án ---------- */
let TD={chu:'',re:null,map:new Map()};
const hieuTD=chu=>{const m=new Map();for(const d of chu.split('\n')){const i=d.indexOf('=');if(i<1)continue;const a=d.slice(0,i).trim(),b=d.slice(i+1).trim();if(a&&b)m.set(a.toLowerCase(),b)}
  const ks=[...m.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  TD={chu,map:m,re:ks.length?new RegExp(`(?<!\\p{L})(${ks.join('|')})(?!\\p{L})`,'giu'):null}};
const doc=t=>TD.re?t.replace(TD.re,x=>TD.map.get(x.toLowerCase())??x):t; // thay cả câu một lượt, không thay chồng lên nhau
const stale=s=>s.vsrc=='ai'&&(s.vtext!=s.line||s.vby!=S.voice||(s.vdoc??s.line)!=doc(s.line)),need=s=>!s.mute&&s.line.trim()&&(!s.voice||stale(s));
const grp=(name,list)=>{const g=document.createElement('optgroup');g.label=name;g.append(...list.map(([v,t])=>new Option(t,v)));return g};
$('voice').append(...VN.t.map(([n,l])=>grp('Giọng nhẹ, '+n.replace('Miền','miền'),l.map(([v,t])=>['t:'+v,t]))));
const TEN_W=['Ngọc Huyền','Mai Anh','Trúc Ly','Ngọc Linh','Đoan Trang','Quỳnh Anh','Hải Đăng','Thiện Minh','Adam bựa','Minh Đức','Phạm Tuyên','Xuân Vĩnh','Thanh Bình','Quốc Tuấn','Thiền Tâm Đức','Ngọc Trân','Quang Sơn','Thùy Dung','Mỹ Duyên','Thục Đoan','Kim Thanh','Thái Sơn','Minh Triết','Đức Trí','Adam'];
$('voice').prepend(grp('VieNeu: hay hơn, chậm hơn, lần đầu tải 272 MB',TEN_W.map(v=>['w:'+v,v+' (VieNeu)'])));
let vnP=null;
const vnWeb=()=>vnP||=(async()=>{ // VieNeu-TTS chạy trong trang, model tải từ Hugging Face và GitHub rồi giữ trong bộ nhớ đệm
  const M=await import(new URL('vieneu/index.js',document.baseURI).href),loi=M.supportIssue();if(loi)throw Error(loi=='too-small'?'máy này không đủ bộ nhớ cho giọng VieNeu':'trình duyệt này không chạy được giọng VieNeu');
  const cu=['vmsg','xmsg','lomsg'].map(i=>[$(i),$(i).textContent]); // báo tiến độ ở cả ba chỗ, tải xong thì trả lại chữ cũ
  const t=new M.VieneuTTS({prefillWorker:false,onProgress:({loaded,total})=>{for(const[e]of cu)e.textContent=`Đang tải giọng VieNeu ${Math.round(loaded/total*100)}%. Chỉ tải một lần.`}});
  try{await t.load()}catch(e){t.dispose();throw e}finally{for(const[e,chu]of cu)if(e.textContent.startsWith('Đang tải giọng VieNeu'))e.textContent=chu}return{M,t};
})().catch(e=>{vnP=null;throw Error((/fetch|network|import/i.test(e.message)?'không tải được giọng VieNeu, hãy kiểm tra mạng':e.message)+'. Có thể chọn một giọng nhẹ trong danh sách giọng.')});
$('voice').addEventListener('change',()=>{if(!busy&&vnP&&S.voice[0]!='w'){vnP.then(x=>x.t.dispose()).catch(()=>{});vnP=null}}); // đổi sang giọng nhẹ thì trả lại khoảng 350 MB bộ nhớ
if(local)fetch('api/giong').then(r=>r.json()).then(d=>{$('voice').append(grp('VieNeu bản gốc, chạy qua máy chủ cục bộ',d.giong.map(v=>['v:'+v,v])));$('voice').value=S.voice;$('vnote').textContent='Nhóm cuối danh sách là VieNeu bản gốc, chạy trên máy này. Lần đầu phải tải model.'}).catch(()=>{});
let tinyP=null;
const tiny=()=>tinyP||=(async()=>{ // VietTiny-TTS chạy ngay trong trang, model nằm cùng trang
  const base=new URL('giong/',document.baseURI).href,[ort,T,G]=await Promise.all([import(base+'ort.wasm.min.mjs'),import(base+'tts.js'),import(base+'g2p.js')]);
  ort.env.wasm.wasmPaths=base;ort.env.wasm.numThreads=1;
  return{T,m:await T.VietTiny.load(ort,{base,g2p:await G.loadG2P(base+'lexicon.txt',ort,base+'letters.onnx')})};
})().catch(e=>{tinyP=null;throw e});
async function say(text,v){
  text=doc(text);
  if(v.startsWith('t:')){const{T,m}=await tiny(),a=await m.synthesize(text,v.slice(2));if(a.length<2400)throw Error('không đọc được câu này');return T.wav(a)}
  if(v.startsWith('w:')){const{M,t}=await vnWeb(),r=await t.synthesize(text,{voice:v.slice(2)});if(r.audio.length<2400)throw Error('không đọc được câu này');return M.toWav(r.audio,r.sampleRate)}
  const r=await fetch('api/doc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,voice:v.slice(2)})});
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).loi||'máy chủ giọng báo lỗi '+r.status);return r.blob();
}
const BTN=['speak','try','export','gen','play'],lock=(b,m)=>{busy=b;for(const i of BTN)$(i).disabled=b;if(m!=null)$('vmsg').textContent=m;lo?.ve()};
async function speakAll(force,bao=()=>{}){ // tạo giọng cho cảnh còn thiếu, hoặc mọi cảnh nếu force
  const v=S.voice,jobs=S.scenes.filter(s=>force?s.line.trim()&&!s.mute:need(s)).map(s=>[s.id,s.line]);if(!jobs.length)return;
  lock(true,'Đang chuẩn bị giọng đọc. Lần đầu cần tải model.');
  try{for(let i=0;i<jobs.length;i++){$('vmsg').textContent=`Đang đọc cảnh ${i+1}/${jobs.length}.`;bao(i+1,jobs.length);await new Promise(r=>setTimeout(r));const k=await put('aud',await say(jobs[i][1],v)),s=S.scenes.find(x=>x.id==jobs[i][0]);if(s)Object.assign(s,{voice:k,vtext:jobs[i][1],vdoc:doc(jobs[i][1]),vsrc:'ai',vby:v})}
    lock(false,'Đã có giọng cho mọi cảnh.')}
  catch(e){lock(false,'Chưa tạo được giọng: '+e.message);throw e}finally{all()}
}
let tdT;$('tudien').oninput=e=>{hieuTD(e.target.value);clearTimeout(tdT);tdT=setTimeout(()=>idb('readwrite',o=>o.put(TD.chu,'tudien')),400);all()};
$('auto').onchange=e=>{S.auto=e.target.checked;all()};
$('try').onclick=async()=>{pause();const v=S.voice,c=ac();c.resume();lock(true,'Đang tạo giọng.');try{const b=await c.decodeAudioData(await(await say(S.scenes[cur].line.trim()||'Xin chào, mình là giọng đọc tiếng Việt.',v)).arrayBuffer()),n=c.createBufferSource();n.buffer=b;n.connect(c.destination);n.start();lock(false,'Đang phát thử.')}catch(e){lock(false,'Chưa tạo được giọng: '+e.message)}};
$('speak').onclick=()=>{pause();mark(1);speakAll(true).catch(()=>{})};

/* ---------- xuất MP4 ---------- */
const pick1=async(list,C)=>{for(const x of list){try{if((await C.isConfigSupported(x.c)).supported)return x}catch{}}};
const nghi=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();r()};c.port2.postMessage(0)}); // như setTimeout 0 nhưng không bị Chrome làm chậm khi chuyển sang tab khác
async function render(bao=p=>{$('bar').value=p;$('xmsg').textContent=`Đang dựng ${Math.round(p*100)}%. Giữ trang này mở.`}){
  if(!window.VideoEncoder||!window.AudioEncoder)throw Error('trình duyệt này chưa hỗ trợ, hãy mở bằng Chrome hoặc Edge mới');
  await chuP;const W=+S.res,H=W*16/9,A=await mix(),P=plan(),len=total(),N=Math.round(len*FPS),br=W>720?8e6:4e6;
  const v=await pick1([['avc1.640028','avc'],['avc1.4d0028','avc'],['avc1.42e028','avc'],['vp09.00.40.08','vp9']].map(([codec,m])=>({m,c:{codec,width:W,height:H,bitrate:br,framerate:FPS}})),VideoEncoder);
  const a=await pick1([['mp4a.40.2','aac'],['opus','opus']].map(([codec,m])=>({m,c:{codec,sampleRate:RATE,numberOfChannels:2,bitrate:160000}})),AudioEncoder);
  if(!v||!a)throw Error('trình duyệt này không có bộ nén video phù hợp, hãy dùng Chrome hoặc Edge');
  const M=Mp4Muxer,mx=new M.Muxer({target:new M.ArrayBufferTarget(),fastStart:'in-memory',video:{codec:v.m,width:W,height:H,frameRate:FPS},audio:{codec:a.m,numberOfChannels:2,sampleRate:RATE}});
  let err;const ve=new VideoEncoder({output:(c,m)=>mx.addVideoChunk(c,m),error:e=>err=e}),ae=new AudioEncoder({output:(c,m)=>mx.addAudioChunk(c,m),error:e=>err=e});
  try{
    ve.configure(v.c);ae.configure(a.c);
    const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{alpha:false});
    for(let i=0;i<N;i++){if(stopFlag)throw Error('stop');if(err)throw err;await tuaClip(P,i/FPS);frame(g,W,i/FPS,P);const f=new VideoFrame(c,{timestamp:Math.round(i*1e6/FPS),duration:Math.round(1e6/FPS)});ve.encode(f,{keyFrame:i%60==0});f.close();
      if(i%4==0||ve.encodeQueueSize>4){do await nghi();while(ve.encodeQueueSize>4&&!err);bao(i/N)}}
    const L=A.getChannelData(0),R=A.getChannelData(1),n=4800;
    for(let i=0;i<L.length;i+=n){const k=Math.min(n,L.length-i),d=new Float32Array(k*2);d.set(L.subarray(i,i+k));d.set(R.subarray(i,i+k),k);const x=new AudioData({format:'f32-planar',sampleRate:RATE,numberOfFrames:k,numberOfChannels:2,timestamp:Math.round(i/RATE*1e6),data:d});ae.encode(x);x.close()}
    await ve.flush();await ae.flush();if(err)throw err;mx.finalize();
    return{blob:new Blob([mx.target.buffer],{type:'video/mp4'}),odd:v.m!='avc'||a.m!='aac'};
  }finally{for(const e of[ve,ae])if(e.state!='closed')e.close()}
}
$('export').onclick=async()=>{
  pause();if(S.auto)try{$('xmsg').textContent='Đang tạo giọng đọc.';await speakAll(false,(i,n)=>$('xmsg').textContent=`Đang tạo giọng đọc, cảnh ${i}/${n}.`)}catch(e){$('xmsg').textContent='Chưa tạo được giọng: '+e.message+' Tắt mục tự đọc nếu muốn xuất không giọng.';return}
  stopFlag=false;lock(true);$('bar').hidden=$('stop').hidden=false;$('out').hidden=true;document.querySelector('.work').querySelectorAll('.part').forEach((p,i)=>{if(i<4&&p.id!='out')p.inert=true});
  try{const r=await render();lastBlob=r.blob;lastInfo=thongTin();lastSrt=srt();const v=$('res-v');URL.revokeObjectURL(v.src);v.src=URL.createObjectURL(r.blob);$('out').hidden=false;$('xmsg').textContent=`Xong: ${total().toFixed(1)} giây, ${(r.blob.size/1048576).toFixed(1)} MB.`+(r.odd?' Trình duyệt này không có bộ nén H.264/AAC, video có thể không đăng được. Hãy xuất lại bằng Chrome trên Windows hoặc macOS.':'')}
  catch(e){$('xmsg').textContent=e.message=='stop'?'Đã dừng xuất video.':'Chưa xuất được: '+e.message}
  lock(false);$('bar').hidden=$('stop').hidden=true;document.querySelectorAll('.part').forEach(p=>p.inert=false)};
$('stop').onclick=()=>stopFlag=true;
async function dungMot(p,files,clip,bao){ // dựng một video hàng loạt: tạm thay S, xong thì trả S và giải phóng ảnh, giọng
  const cu=S,ks=[];
  try{
    S={...cu,...sp(p),pics:[]};
    for(const f of files){const k=uid();try{imgs.set(k,await picImg(f))}catch{throw Error(`không đọc được ảnh ${f.name}, hãy dùng JPG hoặc PNG`)}ks.push(k);S.pics.push(k)}
    if(clip){const k=uid();ks.push(k);try{imgs.set(k,await moClip(clip))}catch{throw Error(`không đọc được clip ${clip.name}, hãy dùng MP4 (H.264)`)}S.clip=k;S.clipGiay=+Math.min(8,imgs.get(k).duration).toFixed(1)}
    S.scenes=kichBan(S,S.pics);
    if(S.auto)for(const[i,s]of S.scenes.entries()){if(stopFlag)throw Error('stop');bao(`(giọng ${i+1}/${S.scenes.length})`);await nghi();const k=uid(),b=await say(s.line,S.voice);auds.set(k,await new OfflineAudioContext(1,1,RATE).decodeAudioData(await b.arrayBuffer()));ks.push(k);Object.assign(s,{voice:k,vtext:s.line,vdoc:doc(s.line),vsrc:'ai',vby:S.voice})}
    return{...await render(x=>bao(Math.round(x*100)+'%')),thongTin:thongTin(),srt:srt()};
  }finally{S=cu;for(const k of ks){imgs.get(k)?.close?.();imgs.delete(k);blurs.delete(k);auds.delete(k)}mixKey='';mixBuf=null}
}
const nhan=(id,v)=>[...$(id).options].find(o=>o.value==v)?.text||'';
const thongTin=()=>{const g=S.scenes.filter(s=>s.voice),ai=g.find(s=>s.vsrc=='ai');return{ten:S.name,kieu:nhan('tpl',S.kb),mau:nhan('mauv',S.km),giong:ai?nhan('voice',ai.vby)+(ai.vby[0]=='v'?' (VieNeu)':''):g.length?'Tự thu':'Không giọng',giay:+total().toFixed(1),luc:Date.now()}};
const sp=p=>({...(MAUV[p.mauv]?{look:MAUV[p.mauv].look,music:MAUV[p.mauv].music}:{}),mauv:p.mauv||S.mauv,clip:'',name:p.name,price:p.price,sizes:p.sizes,points:p.points,tpl:p.tpl||S.tpl,voice:p.voice||S.voice,tag:S.tag=='VIDEO MẪU'?'':S.tag});
const slug=(n=S.name)=>(n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()||'san-pham').slice(0,50);
async function give2(name,blob){
  if(window.claude?.use){const d=await claude.use('downloads');if(d){await d.save({filename:name,data:blob});return}throw Error('trang này không cho tải file')}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
}
$('dl').onclick=()=>give2(slug()+'.mp4',lastBlob).then(()=>td?.them([{...lastInfo,ma:'v-'+lastInfo.luc}])).catch(()=>$('xmsg').textContent='Chưa tải được file. Bạn có thể bấm chuột phải vào video rồi chọn lưu.');
$('dlsrt').onclick=()=>give2(slug()+'.srt',new Blob(['\ufeff'+lastSrt.replace(/\n/g,'\r\n')],{type:'application/x-subrip'})).then(()=>$('xmsg').textContent='Đã tải phụ đề .srt, tải lên cùng video ở mục phụ đề của nền tảng.').catch(()=>$('xmsg').textContent='Chưa tải được file phụ đề.');
const caption=p=>[p.name.charAt(0).toUpperCase()+p.name.slice(1)+(p.price?' - '+p.price:''),...p.points.split('\n').filter(Boolean).map(x=>'• '+x),p.sizes&&'Size: '+p.sizes,p.link&&'Link: '+p.link,'Bài viết có link tiếp thị liên kết.'].filter(Boolean).join('\n');
$('cap').onclick=async()=>{const t=caption({...S,link:''});try{await navigator.clipboard.writeText(t);$('xmsg').textContent='Đã chép caption.'}catch{$('xmsg').textContent=t}};

/* ---------- file dự án ---------- */
const b64=b=>new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsDataURL(b)});
const used=()=>[...new Set([...S.pics,S.mkey,S.clip,...S.scenes.flatMap(s=>[s.img,s.voice])])].filter(k=>blobs.has(k));
$('savep').onclick=async()=>{const o={};for(const k of used()){const{kind,blob}=blobs.get(k);o[k]={kind,data:await b64(blob)}}give2(slug()+'.json',new Blob([JSON.stringify({v:1,S,files:o})],{type:'application/json'})).catch(()=>$('xmsg').textContent='Chưa lưu được dự án.')};
$('openp').onclick=()=>$('projfile').click();
const good=x=>x&&Array.isArray(x.scenes)&&x.scenes.length?{...first(),...x,pics:Array.isArray(x.pics)?x.pics:[],scenes:x.scenes.map(s=>mk(s))}:null;
$('projfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const d=JSON.parse(await f.text()),n=good(d.S);if(!n)throw 0;if(!/^[tw]:/.test(n.voice)&&!(local&&/^v:/.test(n.voice)))n.voice=GMD;for(const[k,x]of Object.entries(d.files||{})){const[h,q]=x.data.split(','),y=atob(q);await put(x.kind,new Blob([Uint8Array.from(y,c=>c.charCodeAt(0))],{type:h.slice(5).split(';')[0]}),k)}pause();mark(1);S=n;cur=0;T=.6;all()}catch{$('imgnote').textContent='File này không phải dự án của Xưởng video.'}};

/* ---------- khởi động ---------- */
const chuP=Promise.race([Promise.all([400,600,800].map(w=>document.fonts.load(w+' 60px "Be Vietnam Pro"','Áo sơ mi đẹp ưởng ệ'))).catch(()=>{}),new Promise(r=>setTimeout(r,8000))]); // không để phông chặn khởi động, nhưng chờ phông trước khi xuất
async function sampleVoice(){ // giọng thu sẵn cho kịch bản mẫu
  const lo={'t:ngoc_huyen':['mau-g',''],'w:Hải Đăng':['mau-v','v']}[S.voice];if(!lo)return;
  const want=first().scenes.map(s=>s.line);await Promise.all(want.map(async(t,i)=>{if(!auds.has(lo[0]+i))try{const r=await fetch(`mau/${lo[1]}${i}.mp3`);if(r.ok)auds.set(lo[0]+i,await new OfflineAudioContext(1,1,RATE).decodeAudioData(await r.arrayBuffer()))}catch{}}));
  for(const s of S.scenes){const i=want.indexOf(s.line);if(i>=0&&!s.voice&&!s.mute&&auds.has(lo[0]+i))Object.assign(s,{voice:lo[0]+i,vtext:s.line,vsrc:'ai',vby:S.voice})}
}
S=first();T=.9;all();
(async()=>{
  const tu=await idb('readonly',o=>o.get('tudien'));if(typeof tu=='string'){hieuTD(tu);$('tudien').value=tu}
  const old=good(await idb('readonly',o=>o.get('state')));
  if(old){const ks=new Set([...old.pics,old.mkey,old.clip,...old.scenes.flatMap(s=>[s.img,s.voice])]);
    for(const k of ks){if(!k||k.startsWith('mau-'))continue;const x=await idb('readonly',o=>o.get('b-'+k));if(x)try{await nap(x.kind,x.blob,k);blobs.set(k,x)}catch{}}
    if(!undo.length){old.pics=old.pics.filter(k=>imgs.has(k));if(!imgs.has(old.clip))old.clip='';old.scenes.forEach(s=>{if(!imgs.has(s.img))s.img='mau-full';if(!auds.has(s.voice))s.voice=''});if(!/^[tvw]:/.test(old.voice))old.voice=GMD;if(!local&&old.voice[0]=='v')old.voice=GMD;S=old}}
  await sampleVoice();T=Math.min(T,total()-.001);all();
  chuP.then(show);
  const khoaSua=b=>document.querySelectorAll('.stage,.work>.part:not(#lo)').forEach(p=>p.inert=b);
  td=await TheoDoi({$,idb,taiVe:give2});
  lo=await HangLoat({theoDoi:ds=>td.them(ds),$,idb,BAD,slug,caption,dungMot,taiVe:give2,ban:()=>busy,dung:()=>stopFlag,xinDung:()=>stopFlag=true,
    batDau(){pause();stopFlag=false;khoaSua(true);lock(true)},ketThuc(){khoaSua(false);lock(false);all()},
    async moDeSua(p,files,clip){const ks=[],kc=clip?await put('clip',clip):'';for(const f of files)ks.push(await put('img',f));pause();mark(1);S={...S,...sp(p),pics:ks,clip:kc,clipGiay:kc?+Math.min(8,imgs.get(kc).duration).toFixed(1):0};S.scenes=kichBan(S,ks);cur=0;T=.6;all();document.querySelector('.work').scrollIntoView()}});
})();
}
