// Minha área (DEC-076): perfil da pessoa, empresas que ela segue e busca em todas as empresas da B3.
// Os fatos vêm da CVM (empresas-b3.js, gerado por empresas_b3.py). As frases saem de conta, sem opinião e sem indicar compra.
const PERFIL="ark.perfil",MAX_EMPRESAS=30;
const OBJETIVO={
  renda:["Receber parte do lucro","Lucro nos dois últimos anos e ao menos 25% dele distribuído",e=>e.ano?.luc>0&&e.ano.luc0>0&&e.ano.dist>=e.ano.luc*.25],
  crescer:["Empresa crescendo","Vendas 10% maiores no último ano e no ano atual, com lucro",e=>{const a=e.ano,p=e.parcial;return a?.luc>0&&p?.luc>0&&a.rec0>0&&p.rec0>0&&a.rec>=a.rec0*1.1&&p.rec>=p.rec0*1.1}],
  calma:["Pouca dívida","Lucro nos dois últimos anos e no atual, e dívida que um ano de operação paga",e=>{const a=e.ano,u=e.parcial?.dv!=null?e.parcial:a;return a?.luc>0&&a.luc0>0&&(e.parcial||a).luc>0&&u.dv!=null&&u.cx!=null&&a.ebit>0&&u.dv-u.cx<=a.ebit}]};
// como as pessoas chamam, quando o nome oficial é outro
const APELIDO={VIVT3:"vivo",MGLU3:"magalu",BHIA3:"casas bahia ponto frio",B3SA3:"bolsa de valores",ITUB4:"itau unibanco",BBDC4:"bradesco",BBAS3:"bb banco do brasil",SBSP3:"sabesp",ABEV3:"ambev brahma skol",AXIA3:"eletrobras",ELET3:"eletrobras",LREN3:"renner",ASAI3:"assai",PCAR3:"pao de acucar",NATU3:"natura",RDOR3:"rede dor sao luiz",RADL3:"droga raia drogasil",TIMS3:"tim",EMBJ3:"embraer",EMBR3:"embraer"};

// ---------- busca ----------
const semAcento=t=>String(t||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
// escreve do jeito que se fala: "semig", "cemig" e "ssemig" viram a mesma coisa
const somDe=t=>t.replace(/ph/g,"f").replace(/[sc]h/g,"x").replace(/h/g,"").replace(/c(?=[eiy])/g,"s").replace(/qu(?=[ei])/g,"k").replace(/[cq]/g,"k").replace(/g(?=[eiy])/g,"j").replace(/z/g,"s").replace(/w/g,"v").replace(/y/g,"i").replace(/n(?=[pb])/g,"m").replace(/(.)\1+/g,"$1");
function umErro(a,b){  // no máximo uma letra trocada, a mais, a menos ou invertida
  if(Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  const x=a.slice(i),y=b.slice(i);
  return x.slice(1)===y.slice(1)||x.slice(1)===y||x===y.slice(1)||x[0]===y[1]&&x[1]===y[0]&&x.slice(2)===y.slice(2);
}
const VAZIAS=new Set(["de","do","da","dos","das","e","o","a","sa","cia","empresa","acao","acoes"]);
const palavras=t=>semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);
function indice(e){
  if(!e.idx)Object.defineProperty(e,"idx",{value:{cod:e.c.map(c=>c.toLowerCase()),nome:palavras(e.f+" "+e.n+" "+e.c.map(c=>APELIDO[c]||"").join(" ")).map(p=>[p,somDe(p)]),resto:palavras((e.s||"")+" "+(e.l||"")).map(p=>[p,somDe(p)])}});
  return e.idx;
}
function nota(p,e){
  const i=indice(e),s=somDe(p);
  if(i.cod.includes(p)||i.cod.includes(p.replace(/f$/,"")))return 100;
  if(p.length>=3&&i.cod.some(c=>c.startsWith(p)))return 80;
  if(i.nome.some(([a])=>a===p))return 70;
  if(i.nome.some(([a])=>a.startsWith(p)))return 60;
  if(p.length>=3&&i.nome.some(([,b])=>b.startsWith(s)))return 50;
  if(p.length>=5&&i.nome.some(([a,b])=>umErro(p,a)||umErro(s,b)))return 40;
  if(p.length>=3&&i.resto.some(([a,b])=>a.startsWith(p)||b.startsWith(s)))return 30;
  return 0;
}
function procurar(t,l){
  const q=palavras(t).filter(p=>!VAZIAS.has(p));
  if(!q.length||q.join("").length<2)return [];
  return l.map((e,i)=>{const n=q.map(p=>nota(p,e));return [Math.min(...n)?n.reduce((a,b)=>a+b)/n.length:0,i,e]}).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[2]);
}

// ---------- fatos ----------
const reaisB=v=>{const a=Math.abs(v),[d,u]=a>=1e9?[1e9," bi"]:a>=1e6?[1e6," mi"]:[1e3," mil"];return "R$ "+(a/d).toLocaleString("pt-BR",{maximumFractionDigits:a/d<100?1:0})+u};
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const mesDe=d=>MESES[+d.slice(5,7)-1],diaBr=d=>d.split("-").reverse().join("/");
// "R$ 100,00 por ano" não: porcentagem só entre dois números positivos; com prejuízo no meio, os dois valores aparecem
function compara(v,a,era){
  if(a==null)return "";
  if(!(v>0&&a>0))return "; "+era+", "+(a<0?"prejuízo":"lucro")+" de "+reaisB(a);
  const g=v/a-1;
  return Math.abs(g)<.01?", quase o mesmo que "+era:g>=2?", "+(v/a).toLocaleString("pt-BR",{maximumFractionDigits:1})+" vezes o valor "+era:", "+pct(Math.abs(g),0)+(g>0?" a mais":" a menos")+" que "+era;
}
const lucroTxt=v=>(v<0?"Prejuízo de ":"Lucro de ")+reaisB(v);
// [cor, frase]. Cor só onde o fato é bom ou ruim por si: lucro ou prejuízo, subiu ou caiu
function fatos(e,setores={}){
  const a=e.ano,p=e.parcial,l=[],cor=(v,b)=>v<0?"neg":b==null||Math.abs(v-b)<.01*Math.abs(b)?"sec":v>b?"pos":"neg";
  if(a){
    const inteiro=a.ini.endsWith("-01-01")&&a.fim.endsWith("-12-31"),q=inteiro?"em "+a.fim.slice(0,4):"no ano terminado em "+diaBr(a.fim);
    l.push([cor(a.luc,a.luc0),lucroTxt(a.luc)+" "+q+compara(a.luc,a.luc0,inteiro?"em "+(a.fim.slice(0,4)-1):"no ano anterior")+"."]);
  }
  if(p){
    const de=mesDe(p.ini),ate=mesDe(p.fim);
    l.push([cor(p.luc,p.luc0),lucroTxt(p.luc)+" "+(de===ate?"em "+ate:"de "+de+(p.ini.slice(0,4)===p.fim.slice(0,4)?"":" de "+p.ini.slice(0,4))+" a "+ate)+" de "+p.fim.slice(0,4)+compara(p.luc,p.luc0,"no mesmo período do ano anterior")+"."]);
  }
  if(e.hist?.length>2){const n=e.hist.filter(x=>x[1]>0).length,t=e.hist.length;
    l.push([n===t?"pos":n<t/2?"neg":"sec",(n===t?"Deu lucro em todos os últimos "+t+" anos":n?"Deu lucro em "+n+" dos últimos "+t+" anos":"Não deu lucro em nenhum dos últimos "+t+" anos")+": "+e.hist.map(([y,v])=>y+", "+(v<0?"prejuízo de ":"")+reaisB(v)).join("; ")+"."])}
  if(a?.rec>0&&a.rec0>0){const g=a.rec/a.rec0-1;l.push([Math.abs(g)<.01?"sec":g>0?"pos":"neg",(a.comum?"Vendeu ":"Teve receita de ")+reaisB(a.rec)+compara(a.rec,a.rec0,"no ano anterior")+"."])}
  if(a?.dist>0&&a.luc>0)l.push(["sec","Destinou "+reaisB(a.dist)+" aos acionistas, "+pct(a.dist/a.luc,0)+" do lucro do ano."]);
  const u=p?.dv!=null&&p.cx!=null?p:a;
  if(u?.dv!=null&&u.cx!=null){
    const d=u.dv-u.cx,anos=a?.ebit>0?d/a.ebit:null;
    l.push([d>0&&(anos==null||anos>4)?"neg":"sec","Em "+diaBr(u.fim)+", devia "+reaisB(u.dv)+" em empréstimos e tinha "+reaisB(u.cx)+" em caixa"+(d<=0?": o caixa cobre a dívida.":anos==null?".":anos<.1?": falta pouco para o caixa cobrir.":": o que falta equivale a "+anos.toLocaleString("pt-BR",{maximumFractionDigits:1})+(anos<1.95?" ano":" anos")+" do resultado da operação.")]);
  }
  const pl=(p||a)?.pl;
  if(pl<0)l.push(["neg","Deve mais do que tem: patrimônio negativo em "+reaisB(pl)+"."]);
  const s=setores[e.s];
  if(s&&a?.comum&&a.rec>=a.luc&&a.luc>0){const m=a.luc/a.rec;l.push([Math.abs(m-s[0])<.01?"sec":m>s[0]?"pos":"neg","De cada R$ 100 em vendas, sobraram R$ "+Math.round(m*100)+" de lucro. No meio das "+s[1]+" empresas do setor, "+(s[0]<0?"faltaram":"sobraram")+" R$ "+Math.abs(Math.round(s[0]*100))+"."])}
  return l;
}

// ---------- perfil: no aparelho e, com conta, na nuvem ----------
const perfilLimpo=d=>({objetivo:Object.hasOwn(OBJETIVO,d?.objetivo)?d.objetivo:"",setores:[...new Set((Array.isArray(d?.setores)?d.setores:[]).filter(s=>typeof s==="string"&&s.length<=60))].slice(0,10),
  segue:[...new Set((Array.isArray(d?.segue)?d.segue:[]).filter(c=>/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(c)))].slice(0,MAX_EMPRESAS),visto:/^\d{4}-\d\d-\d\d$/.test(d?.visto)?d.visto:""});
// o perfil guardado por outra conta neste aparelho não aparece nem sobe para a conta de agora
const lerPerfil=()=>{try{const d=JSON.parse(localStorage.getItem(PERFIL));return perfilLimpo(!d?.u||d.u===nuvem()?.quem()?d:null)}catch(e){return perfilLimpo()}};
const guardarPerfil=p=>localStorage.setItem(PERFIL,JSON.stringify({...p,u:nuvem()?.quem()}));
const temPerfil=()=>{const p=lerPerfil();return !!(p.objetivo||p.segue.length||p.setores.length)};
let perfilErro="",perfilLido=-1,semTabela=false,perfilIndo=null,vistoAntes=null;
// com conta, a nuvem manda: nada é gravado antes de ler, senão um aparelho parado há dias apagaria o que foi seguido em outro
function buscarPerfil(){  // true se dá para gravar
  if(!nuvem()||perfilLido===conta)return Promise.resolve(true);
  if(perfilIndo)return perfilIndo;
  const de_quem=conta,vai=(async()=>{
    try{
      const r=await nuvem().chamar("perfil?select=dados");if(de_quem!==conta)return false;
      semTabela=r.status===404;if(!r.ok&&!semTabela)return false;
      const l=semTabela?[]:await r.json();if(de_quem!==conta)return false;
      perfilLido=conta;
      if(l[0])guardarPerfil(perfilLimpo(l[0].dados));else if(!semTabela&&temPerfil())await gravarPerfil(lerPerfil());
      return true;
    }catch(e){return false}
  })().finally(()=>{if(perfilIndo===vai)perfilIndo=null});
  return perfilIndo=vai;
}
async function gravarPerfil(p){
  const de_quem=conta;
  try{
    if(nuvem()&&!semTabela){
      const r=await nuvem().chamar("perfil?on_conflict=user_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({dados:p})});
      if(de_quem!==conta)return false;if(!r.ok)throw 0;
    }
    guardarPerfil(p);perfilErro="";return true;
  }catch(e){if(de_quem===conta)perfilErro="Não salvou agora. Tente de novo.";return false}
}
async function mudarPerfil(f){
  perfilLido=-1;  // outro aparelho pode ter mudado o perfil enquanto esta aba estava aberta
  const de_quem=conta,ok=await buscarPerfil();if(de_quem!==conta)return;
  if(ok){const p=lerPerfil();f(p);await gravarPerfil(perfilLimpo(p))}else perfilErro="Sem conexão agora. Nada mudou no seu perfil.";
  if(de_quem===conta&&ativa==="minha")minha();
}
// a sessão acabou: quem entrar depois na mesma aba não vê a busca nem a visita de quem saiu
function esquecerPerfil(){empBusca="";empTodas=false;perfilErro="";perfilLido=-1;semTabela=false;perfilIndo=null;vistoAntes=null}

// ---------- telas ----------
let empIndo=null,empBusca="",empTodas=false;
const EMP=()=>window.EMPRESAS_B3;
const lerEmpresas=()=>EMP()?Promise.resolve(true):empIndo||(empIndo=new Promise(ok=>{const s=h("script");s.src="empresas-b3.js?d="+new Date().toISOString().slice(0,10);s.onload=()=>ok(!!EMP());s.onerror=()=>ok(false);document.head.append(s)}).then(v=>{if(!v)empIndo=null;return v}));
const nomeEmp=e=>{const n=e.f&&e.f.length>1?e.f:e.n;return n.replace(/\s*[-–]?\s*\b(S\.?\s?\/?A\.?|SA)$/i,"").trim()||n};
const porCodigo=c=>EMP()?.empresas.find(e=>e.c.includes(c));
const TIPO_DOC={fato:"Fato relevante",comunicado:"Comunicado",aviso:"Aviso aos acionistas"};
const linkDoc=d=>"https://www.rad.cvm.gov.br/ENET/frmDownloadDocumento.aspx?Tela=ext&descTipo=IPE&CodigoInstituicao=1&numProtocolo="+(+d[3])+"&numSequencia="+(+d[4])+"&numVersao="+(+d[5]);
const itemDoc=(d,quem)=>h("li",null,null,h("time","tab",diaBr(d[0]).slice(0,5)+" "),...(quem?[h("b",null,quem)," "]:[]),fora_(d[2],linkDoc(d)),h("span","sec"," "+(TIPO_DOC[d[1]]||"")));
function linhaEmp(e){
  const b=h("button","lk",nomeEmp(e)),f=fatos(e)[0];b.type="button";b.onclick=()=>empresa(e);
  return h("li","emp",null,b,h("span","sec",e.c.join(", ")+(e.s?" · "+e.s:"")),...(f?[h("span","fato "+f[0],f[1])]:[]),...(e.hist?.length>2?[mini(e.hist)]:[]));
}
// poucos números no topo, cada um com o período (como Stock Analysis e Yahoo); o que falta some, nada de parede de "—"
function numeros(e){
  const a=e.ano,p=e.parcial,u=p?.dv!=null&&p.cx!=null?p:a,l=[];
  if(a){
    const per=a.ini.endsWith("-01-01")&&a.fim.endsWith("-12-31")?"em "+a.fim.slice(0,4):"12 meses até "+diaBr(a.fim);
    if(a.luc!=null)l.push([a.luc<0?"Prejuízo":"Lucro",reaisB(a.luc),per,a.luc<0?"neg":""]);
    if(a.rec>0)l.push([a.comum?"Vendas":"Receita",reaisB(a.rec),per,""]);
    if(a.dist>0&&a.luc>0)l.push(["Aos acionistas",pct(a.dist/a.luc,0),"do lucro, "+per,""]);  // margem e setor ficam na frase: 4 cabem numa linha
  }
  if(u?.dv!=null&&u.cx!=null)l.splice(Math.min(2,l.length),0,u.dv>u.cx?["Dívida menos caixa",reaisB(u.dv-u.cx),"em "+diaBr(u.fim),""]:["Caixa cobre a dívida","sobram "+reaisB(u.cx-u.dv),"em "+diaBr(u.fim),""]);
  return l;
}
// [ano, valor, onde a barra começa, altura], em % da altura do quadro; o zero fica onde o prejuízo começa a descer
function escala(hist){
  const v=hist.map(x=>x[1]),max=Math.max(0,...v),min=Math.min(0,...v),t=max-min||1;
  return hist.map(([y,x])=>[y,x,(Math.min(x,0)-min)/t*100,Math.abs(x)/t*100]);
}
// lucro de cada ano em barras; prejuízo desce abaixo da linha do zero, para a diferença não ser só a cor
function barras(hist){
  const l=escala(hist),zero=Math.max(0,...l.map(([,x,b,a])=>x<0?b+a:0));
  const g=h("div","barras");g.ariaHidden="true";  // a frase dos 5 anos, logo acima, já diz o mesmo para leitor de tela
  g.append(...l.map(([y,x,b,a])=>{const c=h("i",x<0?"neg":null);c.style.bottom=b+"%";c.style.height=Math.max(a,.5)+"%";
    const q=h("div","quadro",null,c);q.style.setProperty("--zero",zero+"%");
    return h("div",null,null,h("b","tab",(x<0?"−":"")+reaisB(x).slice(3)),q,h("small","tab",String(y)))}));
  return g;
}
// o mesmo desenho das barras da ficha, em miniatura, para a lista
function mini(hist){
  const g=h("span","mini",null,...escala(hist).map(([,x,b,a])=>{const c=h("i",x<0?"neg":null);c.style.setProperty("--b",b+"%");c.style.setProperty("--a",Math.max(a,3)+"%");return c}));
  g.title="Lucro de cada ano, de "+hist[0][0]+" a "+hist.at(-1)[0];g.ariaHidden="true";return g;
}
function empresa(e){
  const c=e.c.find(x=>/4$/.test(x))||e.c.find(x=>/11$/.test(x))||e.c[0],l=fatos(e,EMP()?.setores),seg=()=>lerPerfil().segue.some(x=>e.c.includes(x));
  const rotSeg=()=>seg()?"Parar de seguir":"Seguir",b=botao(rotSeg(),"sim",()=>{const tem=seg(),p=lerPerfil();
    if(!tem&&p.segue.length>=MAX_EMPRESAS){b.textContent="Você já segue "+MAX_EMPRESAS;return}
    b.disabled=true;mudarPerfil(p=>{p.segue=tem?p.segue.filter(x=>!e.c.includes(x)):[c,...p.segue]}).then(()=>{b.disabled=false;b.textContent=seg()!==tem?rotSeg():perfilErro});});
  const u=e.parcial||e.ano,graf=e.x?null:moldura({simbolo:c},"b3");  // x: nenhum código negocia hoje
  const n=numeros(e),docs=e.docs||[],lista=h("ul","alertas",null,...docs.slice(0,5).map(d=>itemDoc(d)));
  const todos=docs.length>5?botao("Ver os "+docs.length+" comunicados","",()=>{lista.replaceChildren(...docs.map(d=>itemDoc(d)));todos.remove()}):null;
  janela(nomeEmp(e),h("p","nota",[e.c.join(", "),e.s,e.l].filter(Boolean).join(" · ")),h("p",null,null,b),
    ...(n.length?[h("div","res",null,...n.map(([t,v,per,k])=>h("div",null,t,h("b",k||null,v),h("small",null,per))))]:[]),
    ...(l.length?[h("ul","alertas",null,...l.map(([k,t])=>h("li",null,null,h("span","fato "+k,t))))]:[h("p",null,"A CVM não tem balanço recente desta empresa em reais.")]),
    ...(e.hist?.length>2?[h("h3",null,"Lucro ano a ano, em reais"),barras(e.hist)]:[]),
    ...(graf?[h("h3",null,c+" no último mês"),graf]:[]),
    ...(docs.length?[h("h3",null,"O que a empresa comunicou"),lista,...(todos?[todos]:[])]:[]),
    h("p","nota","Balanços e comunicados: dados abertos da CVM, lidos em "+diaBr(EMP().gerado)+(u?". Contas até "+diaBr(u.fim):"")+". Gráfico: TradingView, com atraso."));
}
function campoEmpresas(){
  const f=h("form","conferir painel"),i=h("input"),out=h("div");i.id="empresa";i.type="search";i.autocomplete="off";i.spellcheck=false;i.placeholder="Nome, código ou setor";i.value=empBusca;out.ariaLive="polite";
  const mostrar=()=>{empBusca=i.value;const t=i.value.trim(),r=t.length<2?[]:procurar(t,EMP().empresas);
    out.replaceChildren(...(t.length<2?[]:r.length?[h("ul","alertas",null,...r.slice(0,8).map(linhaEmp)),...(r.length>8?[h("p","nota","Mais "+(r.length-8)+". Escreva mais para achar a sua.")]:[])]:[h("p",null,"Nenhuma empresa da B3 com esse nome. Fundos, BDRs e empresas dos EUA ainda não estão aqui.")]))};
  i.oninput=mostrar;f.onsubmit=e=>{e.preventDefault();const r=procurar(i.value,EMP().empresas);if(r.length)empresa(r[0])};
  const rot=h("label",null,"Procure entre "+EMP().empresas.length+" empresas da bolsa brasileira"),b=h("button","btn sim","Abrir");rot.htmlFor=i.id;b.type="submit";f.append(rot,i,b);mostrar();
  return h("section",null,null,f,out);
}
function editarPerfil(){
  const p=lerPerfil(),nomes=[...new Set(EMP().empresas.map(e=>e.s).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt")),f=h("form"),grupo=(t,...x)=>h("fieldset","perfil",null,h("legend",null,t),...x);
  const op=(tipo,nome,v,t,sel,det)=>{const i=h("input");i.type=tipo;i.name=nome;i.value=v;i.checked=sel;return h("label",null,null,i,h("span",null,null,t,...(det?[h("small","sec",det)]:[])))};
  f.append(grupo("O que você procura?",...Object.entries(OBJETIVO).map(([k,[t,d]])=>op("radio","objetivo",k,t,p.objetivo===k,d))),
    grupo("Em quais setores você trabalha ou entende? Até 10",...nomes.map(s=>op("checkbox","setor",s,s,p.setores.includes(s)))));
  const ok=h("button","btn sim","Salvar");ok.type="submit";f.append(ok);
  f.onsubmit=ev=>{ev.preventDefault();const d=new FormData(f);mudarPerfil(q=>{q.objetivo=d.get("objetivo")||"";q.setores=d.getAll("setor")});$("janela").close()};
  janela("Meu perfil",f);
}
function minha(){
  const el=$("ramo");el.setAttribute("aria-labelledby","t-minha");$("radar").replaceChildren();
  if(!EMP()){
    el.replaceChildren(h("h1",null,"Minha área"),h("p","sec","Carregando as empresas"));
    lerEmpresas().then(ok=>{if(ativa!=="minha")return;if(ok)return minha();
      el.replaceChildren(h("h1",null,"Minha área"),h("div","vazio",null,h("b",null,"A lista de empresas não carregou"),botao("Tentar de novo","",minha)))});return;
  }
  if(nuvem()&&perfilLido!==conta&&!perfilIndo){const antes=JSON.stringify(lerPerfil());buscarPerfil().then(ok=>{if(ok&&ativa==="minha"&&(JSON.stringify(lerPerfil())!==antes||vistoAntes===null))minha()})}
  if(nuvem()&&!OPS&&!opsErro)lerOps().then(()=>{if(ativa==="minha"&&OPS?.length)minha()});
  const foco=document.activeElement?.id==="empresa",p=lerPerfil(),hoje=new Date(agoraMs()).toISOString().slice(0,10);
  if(vistoAntes===null&&(!nuvem()||perfilLido===conta)){vistoAntes=p.visto;if(p.visto!==hoje&&temPerfil())gravarPerfil({...p,visto:hoje})}  // a visita de hoje compara com a anterior
  const naCarteira=(OPS||[]).filter(o=>o.mercado==="b3").map(o=>String(o.ativo).toUpperCase().replace(/F$/,"")),minhas=[...new Set([...p.segue,...naCarteira].map(porCodigo).filter(Boolean))];
  const docs=minhas.flatMap(e=>(e.docs||[]).map(d=>[e,d])).sort((a,b)=>a[1][0]<b[1][0]?1:-1),novos=vistoAntes?docs.filter(([,d])=>d[0]>=vistoAntes):docs;
  el.replaceChildren(h("h1",null,!minhas.length?"Minha área":novos.length&&vistoAntes?novos.length+(novos.length>1?" novidades nas suas empresas":" novidade nas suas empresas"):"Suas empresas"),campoEmpresas());
  if(minhas.length){
    const l=(novos.length?novos:docs).slice(0,6);
    el.append(h("section","sep",null,h("h2",null,novos.length&&vistoAntes?"Desde a sua última visita, em "+diaBr(vistoAntes).slice(0,5):"Últimos comunicados"),l.length?h("ul","alertas",null,...l.map(([e,d])=>itemDoc(d,nomeEmp(e)))):h("p",null,"Nenhum comunicado delas neste ano.")),
      h("section","sep",null,h("h2",null,"As que você segue ou tem na carteira"),h("ul","alertas",null,...minhas.map(linhaEmp))));
  }
  const ob=OBJETIVO[p.objetivo],b=botao(ob||p.setores.length?"Mudar meu perfil":"Montar meu perfil",ob?"":"sim",editarPerfil),s=h("section","sep",null,h("h2",null,"Meu perfil"));
  if(ob||p.setores.length){
    const r=EMP().empresas.filter(e=>(!p.setores.length||p.setores.includes(e.s))&&(!ob||ob[2](e))),n=empTodas?r.length:6;
    s.append(h("p",null,(ob?ob[0]:"Todas as empresas")+(p.setores.length?" · "+p.setores.join(", "):"")),h("p","nota",(ob?ob[1]+". ":"")+(r.length?r.length+(r.length>1?" empresas cumprem":" empresa cumpre")+", da que mais vende para a que menos vende. É um filtro de balanço, não uma indicação.":"Nenhuma empresa cumpre hoje.")),
      h("ul","alertas",null,...r.slice(0,n).map(linhaEmp)),...(r.length>6?[botao(empTodas?"Mostrar menos":"Ver as "+r.length,"",()=>{empTodas=!empTodas;minha()})," "]:[]));
  }else s.append(h("p",null,"Diga o que você procura e em que setor trabalha. A ARK separa as empresas que combinam e avisa o que mudou nas suas."));
  if(!minhas.length&&!ob&&!p.setores.length)el.append(h("section","sep",null,h("h2",null,"As que mais vendem na bolsa brasileira"),h("ul","alertas",null,...EMP().empresas.slice(0,6).map(linhaEmp))));
  s.append(b);if(perfilErro)s.append(h("p","nota",perfilErro));
  el.append(s,h("p","nota","Fonte: dados abertos da CVM, lidos em "+diaBr(EMP().gerado)+"."));
  if(foco){const i=$("empresa");i.focus();i.setSelectionRange(i.value.length,i.value.length)}
}
