// Projeto Shadow: área de defesa, escondida. Abre e fecha com sete toques na marca (DEC-065).
// O segredo é brincadeira, não proteção: o código é público e a área só mostra dado público.
const DEFESA="ark.defesa",DEF_DADOS="ark.defesa.dados";
const temDefesa=()=>{try{return localStorage.getItem(DEFESA)==="1"}catch(e){return false}};
// nomes como aparecem nos contratos; a fonte também acha as subsidiárias de quem casa com o nome
const EMPRESAS_DEF=[
  ["LMT","Lockheed Martin","caças F-35 e mísseis",["LOCKHEED MARTIN"]],["RTX","RTX (Raytheon)","mísseis, radares e motores",["RAYTHEON","RTX CORPORATION","PRATT & WHITNEY","ROCKWELL COLLINS"]],
  ["GD","General Dynamics","submarinos e tanques",["GENERAL DYNAMICS","ELECTRIC BOAT","BATH IRON WORKS"]],["BA","Boeing","aviões e helicópteros",["BOEING"]],
  ["NOC","Northrop Grumman","bombardeiro B-21 e espaço",["NORTHROP GRUMMAN"]],["LHX","L3Harris","rádios, sensores e foguetes",["L3HARRIS","L3 TECHNOLOGIES","AEROJET ROCKETDYNE"]],
  ["PLTR","Palantir","programas que cruzam dados",["PALANTIR"]]];
const dia=t=>new Date(t).toISOString().slice(0,10),ddmmaa=d=>d.split("-").reverse().join("/");
// a Defesa publica cada contrato cerca de 90 dias depois: a janela de 12 meses termina nesse ponto
const janelaDef=agora=>({start_date:dia(agora-455*864e5),end_date:dia(agora-90*864e5)});
const bi=v=>"US$ "+(v>=1e9?(v/1e9).toLocaleString("pt-BR",{maximumFractionDigits:1})+" bi":Math.round(v/1e6).toLocaleString("pt-BR")+" mi");
const juntar=l=>{const m=new Map();l.forEach(x=>{if(Number.isFinite(x?.amount)&&typeof x.name==="string")m.set(x.name,(m.get(x.name)||0)+x.amount)});return [...m].sort((a,b)=>b[1]-a[1])};
async function gastos(per,agencia,nomes,limite){
  const r=await fetch("https://api.usaspending.gov/api/v2/search/spending_by_category/recipient/",{method:"POST",referrerPolicy:"no-referrer",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(6e4),
    body:JSON.stringify({filters:{award_type_codes:["A","B","C","D"],time_period:[per],agencies:[agencia],...(nomes?{recipient_search_text:nomes}:{})},limit:limite})});
  if(!r.ok)throw 0;
  const l=(await r.json()).results;if(!Array.isArray(l))throw 0;
  return juntar(l);
}
const PENTAGONO={type:"awarding",tier:"toptier",name:"Department of Defense"},DARPA={type:"awarding",tier:"subtier",toptier_name:"Department of Defense",name:"Defense Advanced Research Projects Agency"};
let defDados=null,defIndo=null;
try{const d=JSON.parse(localStorage.getItem(DEF_DADOS));  // guardado torto não pode derrubar a tela: lê de novo
  if([d.ini,d.fim].every(x=>typeof x==="string")&&Object.values(d.valores).every(Number.isFinite)&&d.darpa.every(x=>Array.isArray(x)&&typeof x[0]==="string"&&Number.isFinite(x[1])))defDados=d}catch(e){}
// a fonte leva até 20 s e muda uma vez por dia: guarda a leitura completa por 24 h
function lerDefesa(){
  const per=janelaDef(agoraMs());
  if(defDados?.fim===per.end_date&&!defDados.falhas)return Promise.resolve(false);
  if(defIndo)return defIndo;
  const novo={ini:per.start_date,fim:per.end_date,valores:{},darpa:null,falhas:0},falhou=()=>{novo.falhas++};
  return defIndo=Promise.all([...EMPRESAS_DEF.map(([s,,,n])=>gastos(per,PENTAGONO,n,100).then(l=>{novo.valores[s]=l.reduce((t,x)=>t+x[1],0)}).catch(falhou)),gastos(per,DARPA,null,30).then(l=>{novo.darpa=l.slice(0,6)}).catch(falhou)])
    .then(()=>{if(novo.falhas&&defDados&&!defDados.falhas)return false;defDados=novo;try{if(!novo.falhas&&temDefesa())localStorage.setItem(DEF_DADOS,JSON.stringify(novo))}catch(e){}return true}).finally(()=>{defIndo=null});
}
let defTentou=0;
function defesa(){
  const el=$("ramo"),d=defDados,v=d?.valores||{},maior=Math.max(1,...Object.values(v)),total=Object.values(v).reduce((s,x)=>s+x,0),graf=(s,ch)=>verGrafico({simbolo:s},ch,"lk");
  el.replaceChildren();el.setAttribute("aria-labelledby","t-defesa");
  const linhaDef=(nome,faz,valor,larg,bt)=>h("li",null,null,h("b",null,nome),h("span","val",valor),h("small","sec",faz),bt||h("span"),larg==null?h("span"):barraDef(larg));
  el.append(h("h1",null,total&&EMPRESAS_DEF.every(([s])=>v[s]!=null)?bi(total)+" em contratos de defesa":"Projeto Shadow"),
    h("p","fonte",d?"Quanto o Pentágono contratou de cada empresa, de "+ddmmaa(d.ini)+" a "+ddmmaa(d.fim)+". Os contratos saem com 90 dias de atraso. Fonte: USAspending, governo dos EUA.":"Quanto o Pentágono contrata de cada empresa. Fonte: USAspending, governo dos EUA."));
  if(!d)el.append(h("p","sec",defTentou&&!defIndo?"A fonte não respondeu.":"Buscando os contratos. Pode levar 20 segundos."));
  const ord=[...EMPRESAS_DEF].sort((a,b)=>(v[b[0]]||0)-(v[a[0]]||0));
  el.append(h("ul","def",null,...ord.map(([s,n,f])=>linhaDef(n,f,v[s]==null?(d?"não respondeu":""):bi(v[s]),v[s]==null?null:v[s]/maior,graf(s,"acoes_eua"))),
    linhaDef("Embraer","cargueiro militar KC-390 e montagem do caça Gripen","na B3",null,graf("EMBJ3","b3"))));
  if(d?.darpa?.length)el.append(h("h2","sep","Para quem a DARPA paga"),h("p","fonte","A agência que banca a tecnologia militar do futuro. A internet nasceu de uma rede dela."),
    h("ul","def",null,...d.darpa.map(([n,x])=>linhaDef(n.slice(0,60),"",bi(x),x/d.darpa[0][1]))));
  if(d?.falhas)el.append(h("p","nota","Parte dos contratos não carregou agora."));
  if(Date.now()-defTentou>6e4||defIndo){defTentou=defIndo?defTentou:Date.now();lerDefesa().then(novo=>{if(ativa==="defesa"&&(novo||!defDados))tudo()})}
}
const barraDef=p=>{const b=h("i");b.style.width=Math.max(1,Math.min(100,p*100))+"%";return b};
function trocarDefesa(){
  const abre=!temDefesa();
  try{abre?localStorage.setItem(DEFESA,"1"):[DEFESA,DEF_DADOS].forEach(k=>localStorage.removeItem(k))}catch(e){return}
  if(abre)trocarAba("defesa");else{if(ativa==="defesa")ativa="";tudo()}
}
// Raios vermelhos do easter egg: saem da marca e cortam a tela em dois golpes. Só dois clarões em três segundos,
// para não incomodar quem é sensível a luz piscando. Devolve pintar(ms), que desenha qualquer instante.
const GOLPES=[[280,620],[1500,900]];
function raios(tela,x,y,W=innerWidth,H=innerHeight){
  const c=h("canvas"),k=Math.min(devicePixelRatio||1,1.5),g=c.getContext("2d"),az=Math.random,R=Math.hypot(W,H);
  c.width=W*k;c.height=H*k;tela.prepend(c);g.scale(k,k);g.lineCap=g.lineJoin="round";
  // parte a reta ao meio várias vezes e desloca cada meio para o lado: vira raio
  const quebra=(a,b)=>{let p=[a,b];for(let d=Math.hypot(b[0]-a[0],b[1]-a[1])*.24;d>3;d/=2){const n=[p[0]];for(let i=1;i<p.length;i++){const [px,py]=p[i-1],[qx,qy]=p[i],l=Math.hypot(qx-px,qy-py)||1,s=(az()-.5)*d;n.push([(px+qx)/2-(qy-py)/l*s,(py+qy)/2+(qx-px)/l*s],p[i])}p=n}return p};
  const traco=(p,ate,f,g1)=>{const n=Math.max(2,Math.ceil(p.length*ate));
    for(const [w,cor,al] of [[26,"#a00000",.16],[9,"#e80000",.5],[3.4,"#ff4a3a",.9],[1.3,"#fff1ee",1]]){g.lineWidth=w*g1;g.strokeStyle=cor;g.globalAlpha=al*f;g.beginPath();g.moveTo(...p[0]);for(let i=1;i<n;i++)g.lineTo(...p[i]);g.stroke()}};
  const N=W<720?5:7,alvos=Array.from({length:N},(_,i)=>{const t=(i+.35)/N*(H+W);return t<H?[W+20,t]:[W+H-t,H+20]});  // a marca fica no alto à esquerda: os alvos vão pela direita e por baixo
  let feixe=[],fios=[],nasceu=-1e3;
  const nascer=()=>{
    feixe=alvos.map((b,i)=>{const p=quebra([x,y],[b[0]+(az()-.5)*60,b[1]+(az()-.5)*60]),galhos=[];
      for(let j=0;j<3;j++){const m=Math.floor(p.length*(.2+az()*.55)),q=p[m],an=Math.atan2(b[1]-y,b[0]-x)+(az()<.5?-1:1)*(.35+az()*.5),l=R*(.08+az()*.14);galhos.push([m/p.length,quebra(q,[q[0]+Math.cos(an)*l,q[1]+Math.sin(an)*l])])}
      return [p,galhos,i%2?.75:1.25]});
    fios=Array.from({length:4},()=>{const an=az()*6.28,l=34+az()*60;return quebra([x+Math.cos(an)*14,y+Math.sin(an)*14],[x+Math.cos(an)*l,y+Math.sin(an)*l])});
  };
  return t=>{
    if(t-nasceu>60||t<nasceu){nascer();nasceu=t}  // o caminho muda 16 vezes por segundo: é o que faz crepitar
    g.globalAlpha=1;g.globalCompositeOperation="source-over";g.clearRect(0,0,W,H);g.globalCompositeOperation="lighter";
    GOLPES.forEach(([ini,dur],i)=>{const u=(t-ini)/dur;if(u<0||u>1)return;
      const ate=Math.min(1,(t-ini)/130),f=(1-u)**1.4,v=g.createRadialGradient(x,y,0,x,y,R*(.5+.3*i));
      v.addColorStop(0,"rgba(232,0,0,.55)");v.addColorStop(1,"rgba(232,0,0,0)");g.globalAlpha=f;g.fillStyle=v;g.fillRect(0,0,W,H);
      feixe.forEach(([p,gs,w])=>{traco(p,ate,f,w*(1+.35*i));gs.forEach(([m,q])=>ate>m&&traco(q,1,f*.7,w*.5))})});
    if(t>200&&t<2700)fios.forEach(p=>traco(p,1,.75,.45));
  };
}
