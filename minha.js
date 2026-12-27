// Início (DEC-076 e 077): a carteira da pessoa, o que olhar nela, as empresas que ela segue e a busca em todas as empresas.
// Os fatos vêm da CVM (empresas-b3.js) e da SEC (empresas-eua.js, em dólar). As frases saem de conta, sem opinião e sem indicar compra.
const PERFIL="ark.perfil",MAX_EMPRESAS=30;
const OBJETIVO={
  renda:["Receber parte do lucro","Lucro nos dois últimos anos e ao menos 25% dele distribuído",e=>e.ano?.luc>0&&e.ano.luc0>0&&e.ano.dist>=e.ano.luc*.25],
  crescer:["Empresa crescendo","Vendas 10% maiores no último ano e no ano atual, com lucro",e=>{const a=e.ano,p=e.parcial;return a?.luc>0&&p?.luc>0&&a.rec0>0&&p.rec0>0&&a.rec>=a.rec0*1.1&&p.rec>=p.rec0*1.1}],
  calma:["Pouca dívida","Lucro nos dois últimos anos e no atual, e dívida que um ano de operação paga",e=>{const a=e.ano,u=e.parcial?.dv!=null?e.parcial:a;return a?.luc>0&&a.luc0>0&&(e.parcial||a).luc>0&&u.dv!=null&&u.cx!=null&&a.ebit>0&&u.dv-u.cx<=a.ebit}]};
// como as pessoas chamam, quando o nome oficial é outro
const APELIDO={PETR3:"petro",VIVT3:"vivo",MGLU3:"magalu",BHIA3:"casas bahia ponto frio",B3SA3:"bolsa de valores",ITUB4:"itau unibanco",BBDC4:"bradesco",BBAS3:"bb banco do brasil",SBSP3:"sabesp",ABEV3:"ambev brahma skol",AXIA3:"eletrobras",ELET3:"eletrobras",LREN3:"renner",ASAI3:"assai",PCAR3:"pao de acucar",NATU3:"natura",RDOR3:"rede dor sao luiz",RADL3:"droga raia drogasil",TIMS3:"tim",EMBJ3:"embraer",EMBR3:"embraer",
  GOOGL:"google youtube",META:"facebook instagram whatsapp",KO:"coca cola",AMZN:"amazon","BRK-B":"berkshire buffett",JNJ:"johnson",MCD:"mcdonalds mac donalds",JPM:"jp morgan",PG:"procter gamble",DIS:"disney",MELI:"mercado livre",V:"visa",MA:"mastercard"};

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
  // código dos EUA é palavra curta e comum (OI, CAT, ALL): perde para a empresa brasileira de nome igual e ganha do resto
  if(i.cod.includes(p)||p.length>4&&i.cod.includes(p.replace(/f$/,"")))return e.us?i.nome.some(([a])=>a===p)?83:82:100;
  if(i.nome.some(([a])=>a===p))return e.us?70:84;
  if(p.length>=3&&i.cod.some(c=>c.startsWith(p)))return e.us?45:80;
  if(i.nome.some(([a])=>a.startsWith(p)))return 60;
  if(p.length>=3&&i.nome.some(([,b])=>b.startsWith(s)))return 50;
  if(p.length>=5&&i.nome.some(([a,b])=>umErro(p,a)||umErro(s,b)))return 40;
  if(p.length>=3&&i.resto.some(([a,b])=>a.startsWith(p)||b.startsWith(s)))return 30;
  return 0;
}
function procurar(t,l){
  const q=palavras(t).filter(p=>!VAZIAS.has(p));
  const cod=t.trim().toUpperCase().replace(".","-");  // BRK.B, F e DE: código que a busca por palavras não acha
  if(/^[A-Z]{4}\d{2,}$/.test(cod)&&!/^.{4}(11|3[2-59])$/.test(cod)&&!l.some(e=>e.c.includes(cod)))return l.filter(e=>!e.us&&e.c.some(c=>c.startsWith(cod.slice(0,4))));  // PETR44: um algarismo a mais
  if(!q.length||q.join("").length<2||/^[A-Z]{1,4}-[A-Z]$/.test(cod))return l.filter(e=>e.us&&e.c.includes(cod));
  return l.map((e,i)=>{const n=q.map(p=>nota(p,e));return [Math.min(...n)?n.reduce((a,b)=>a+b)/n.length:0,i,e]}).filter(x=>x[0]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(x=>x[2]);
}

// ---------- fatos ----------
const cifrao=e=>e?.us?"US$ ":"R$ ";
const reaisB=(v,e)=>{const a=Math.abs(v),[d,u]=a>=1e9?[1e9," bi"]:a>=1e6?[1e6," mi"]:[1e3," mil"];return cifrao(e)+(a/d).toLocaleString("pt-BR",{maximumFractionDigits:a/d<100?1:0})+u};
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const mesDe=d=>MESES[+d.slice(5,7)-1],diaBr=d=>d.split("-").reverse().join("/");
const diaCurto=d=>d.slice(0,4)===new Date(agoraMs()).toISOString().slice(0,4)?diaBr(d).slice(0,5):diaBr(d);  // o ano só aparece quando não é este
// "R$ 100,00 por ano" não: porcentagem só entre dois números positivos; com prejuízo no meio, os dois valores aparecem
function compara(v,a,era,e,que="lucro de "){
  if(a==null)return "";
  if(!(v>0&&a>0))return "; "+era+", "+(a<0?"prejuízo":"lucro")+" de "+reaisB(a,e);
  const g=v/a-1;
  if(g<-.9)return "; "+era+", "+que+reaisB(a,e);  // "100% a menos" com lucro positivo não diz nada
  return Math.abs(g)<.01?", quase o mesmo que "+era:g>=2?", "+(v/a).toLocaleString("pt-BR",{maximumFractionDigits:1})+" vezes o valor "+era:", "+pct(Math.abs(g),0)+(g>0?" a mais":" a menos")+" que "+era;
}
const lucroTxt=(v,e)=>(v<0?"Prejuízo de ":"Lucro de ")+reaisB(v,e);
// empresa dos EUA que dá lucro e compra as próprias ações fica com patrimônio negativo sem estar quebrada (McDonald's, Philip Morris)
const recompra=e=>!!e.us&&e.ano?.luc>0&&!(e.parcial?.luc<0);
// [cor, frase]. Cor só onde o fato é bom ou ruim por si: lucro ou prejuízo, subiu ou caiu
function fatos(e,setores={}){
  const a=e.ano,p=e.parcial,l=[],cor=(v,b)=>v<0?"neg":b==null||Math.abs(v-b)<.01*Math.abs(b)?"sec":v>b?"pos":"neg";
  if(a){
    const inteiro=a.ini.endsWith("-01-01")&&a.fim.endsWith("-12-31"),q=inteiro?"em "+a.fim.slice(0,4):"no ano terminado em "+diaBr(a.fim);
    l.push([cor(a.luc,a.luc0),lucroTxt(a.luc,e)+" "+q+compara(a.luc,a.luc0,inteiro?"em "+(a.fim.slice(0,4)-1):"no ano anterior",e)+"."]);
  }
  if(p){
    const de=mesDe(p.ini),ate=mesDe(p.fim);
    if(e.us)l.push([cor(p.luc,p.luc0),lucroTxt(p.luc,e)+" no trimestre terminado em "+diaBr(p.fim)+compara(p.luc,p.luc0,"no mesmo trimestre do ano anterior",e)+"."]);
    else l.push([cor(p.luc,p.luc0),lucroTxt(p.luc)+" "+(de===ate?"em "+ate:"de "+de+(p.ini.slice(0,4)===p.fim.slice(0,4)?"":" de "+p.ini.slice(0,4))+" a "+ate)+" de "+p.fim.slice(0,4)+compara(p.luc,p.luc0,"no mesmo período do ano anterior")+"."]);
  }
  if(e.hist?.length>2){const n=e.hist.filter(x=>x[1]>0).length,t=e.hist.length;
    l.push([n===t?"pos":n<t/2?"neg":"sec",(n===t?"Deu lucro em todos os últimos "+t+" anos":n?"Deu lucro em "+n+" dos últimos "+t+" anos":"Não deu lucro em nenhum dos últimos "+t+" anos")+": "+e.hist.map(([y,v])=>y+", "+(v<0?"prejuízo de ":"")+reaisB(v,e)).join("; ")+"."])}
  if(a?.rec>0&&a.rec0>0){const g=a.rec/a.rec0-1;l.push([Math.abs(g)<.01?"sec":g>0?"pos":"neg",(a.comum?"Vendeu ":"Teve receita de ")+reaisB(a.rec,e)+compara(a.rec,a.rec0,"no ano anterior",e,"")+"."])}
  if(a?.dist>0&&a.luc>0)l.push(["sec",(e.us?"Pagou ":"Destinou ")+reaisB(a.dist,e)+(e.us?" em dividendos":" aos acionistas")+(a.dist>2*a.luc?", bem mais que o lucro do ano, de "+reaisB(a.luc,e)+".":", "+pct(a.dist/a.luc,0)+" do lucro do ano.")]);
  const u=p?.dv!=null&&p.cx!=null?p:a;
  if(u?.dv!=null&&u.cx!=null){
    const d=u.dv-u.cx,anos=a?.ebit>0?d/a.ebit:null;
    l.push([!e.us&&d>0&&(anos==null||anos>4)?"neg":"sec","Em "+diaBr(u.fim)+", devia "+reaisB(u.dv,e)+(e.us?" em dívidas de longo prazo":" em empréstimos")+" e tinha "+reaisB(u.cx,e)+" em caixa"+(d<=0?e.us?": o caixa cobre essa parte.":": o caixa cobre a dívida.":anos==null?".":anos<.1?": falta pouco para o caixa cobrir.":": o que falta equivale a "+anos.toLocaleString("pt-BR",{maximumFractionDigits:1})+(anos<1.95?" ano":" anos")+" do que a operação rende.")]);
  }
  const pl=(p||a)?.pl;
  if(pl<0)l.push(recompra(e)?["sec","O patrimônio contábil está negativo em "+reaisB(pl,e)+". Em empresa com lucro, pode vir de recompra de ações."]:["neg","Deve mais do que tem: patrimônio negativo em "+reaisB(pl,e)+"."]);
  const s=setores[e.s];
  if(s&&a?.comum&&a.rec>=a.luc&&a.luc>0){const m=a.luc/a.rec;l.push([Math.abs(m-s[0])<.01?"sec":m>s[0]?"pos":"neg","De cada "+cifrao(e)+"100 em vendas, sobraram "+cifrao(e)+Math.round(m*100)+" de lucro. Metade das "+s[1]+" empresas do setor "+(s[0]<0?"perdeu mais de ":"ficou com menos de ")+cifrao(e)+Math.abs(Math.round(s[0]*100))+"."])}
  return l;
}

// ---------- perfil: no aparelho e, com conta, na nuvem ----------
const perfilLimpo=d=>({objetivo:Object.hasOwn(OBJETIVO,d?.objetivo)?d.objetivo:"",setores:[...new Set((Array.isArray(d?.setores)?d.setores:[]).filter(s=>typeof s==="string"&&s.length<=60))].slice(0,10),
  ...Object.fromEntries(Object.entries(PERGUNTAS).map(([k,[,l]])=>[k,l.some(([v])=>v===d?.[k])?d[k]:""])),
  corretoras:Object.keys(CORRETORAS).filter(k=>Array.isArray(d?.corretoras)&&d.corretoras.includes(k)),
  ...([d?.lim?.risco,d?.lim?.maior].every(v=>Number.isInteger(v)&&v>=0&&v<=100)?{lim:{risco:d.lim.risco,maior:d.lim.maior}}:{}),
  segue:[...new Set((Array.isArray(d?.segue)?d.segue:[]).filter(c=>/^([A-Z][A-Z0-9]{3}\d{1,2}|[A-Z]{1,5}(-[A-Z])?)$/.test(c)))].slice(0,MAX_EMPRESAS),visto:/^\d{4}-\d\d-\d\d$/.test(d?.visto)?d.visto:""});
// o perfil guardado por outra conta neste aparelho não aparece nem sobe para a conta de agora
const lerPerfil=()=>{try{const d=JSON.parse(localStorage.getItem(PERFIL));return perfilLimpo(!d?.u||d.u===nuvem()?.quem()?d:null)}catch(e){return perfilLimpo()}};
const guardarPerfil=p=>localStorage.setItem(PERFIL,JSON.stringify({...p,u:nuvem()?.quem()}));
const temPerfil=()=>{const p=lerPerfil();return !!(p.objetivo||p.segue.length||p.setores.length||p.corretoras.length||enquadrar(p))};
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
function esquecerPerfil(){rascunho=null;$("b-t").value="";$("achou").hidden=true;$("achou").replaceChildren();empTodas=false;perfilErro="";perfilLido=-1;semTabela=false;perfilIndo=null;vistoAntes=null}

// ---------- telas ----------
let empIndo=null,euaIndo=null,empTodas=false,pronta=-1;
const EMP=()=>window.EMPRESAS_B3;
const trazer=a=>new Promise(ok=>{const s=h("script");s.src=a+"?d="+new Date().toISOString().slice(0,10);s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.append(s)});
// a lista dos EUA é grande e vem depois: se falhar, a brasileira continua valendo
const lerEmpresas=()=>EMP()?Promise.resolve(true):empIndo||(empIndo=trazer("empresas-b3.js").then(()=>{const v=!!EMP();if(!v)empIndo=null;else euaIndo=trazer("empresas-eua.js").then(()=>{if(EUA()){EUA().empresas.forEach(e=>{e.us=true});procurarNoTopo();if(ativa==="minha"&&!$("janela").open)minha()}});return v}));
const lerEUA=()=>lerEmpresas().then(()=>euaIndo);
// a CVM e a SEC mandam tudo em maiúsculas; sigla (até 3 letras, sem vogal ou com número) fica como está
const MIUDAS=/^(D[EAO]S?|E|EM|OF|THE|AND|FOR|IN|BY)$/,CURTAS=/^(AÇO|GÁS|PÃO|SÃO|SUL|RIO|BOA|SER|TEC|LOG|CAR|CIA|INC|CO|LE|EL|LAS|DEL|AIR|ALL|KEY|GAP|GAS|FOX|BOX|BAR|BUY|DOW|DOT|ELI|JOE|LAB|LAM|SUN|SEA|DR|OWL|SIX|IND|COM|LIS|DEI|NEW|OLD|ONE|TWO|RED|BIG|BAY|OIL|WAY)$/;
const caixa=n=>n.split(" ").map((p,i)=>MIUDAS.test(p)?i?p.toLowerCase():p[0]+p.slice(1).toLowerCase():!CURTAS.test(p)&&!/^\p{L}{2,}\.$/u.test(p)&&(p.length<4||/[\d&.]/.test(p)||!/[AEIOUYÁÉÍÓÚÂÊÔÃÕ]/.test(p))?p:p.toLowerCase().replace(/(^|[-/(,])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase())).join(" ");
const nomeEmp=e=>{if(e.c?.includes("BHIA3"))return "Casas Bahia";  /* a CVM ainda manda "Ponto Frio" */ const n=(e.f&&e.f.length>1?e.f:e.n).replace(/\s*[\\/]\s*([A-Z]{2,3}|DELAWARE)?\s*[\\/]?$/,"").replace(/ COM$/,""),s=n.replace(/\s*[-–]?\s*\b(S\.?\s?\/?A\.?|SA)$/i,"").trim()||n;return s===s.toUpperCase()?caixa(s):s};
const EUA=()=>window.EMPRESAS_EUA,todas=()=>[...(EMP()?.empresas||[]),...(EUA()?.empresas||[])];
const empresasDe=m=>(m==="b3"?EMP():m==="acoes_eua"?EUA():null)?.empresas||[];
const porCodigo=c=>todas().find(e=>e.c.includes(c)),setoresDe=e=>(e.us?EUA():EMP())?.setores;
const setoresTodos=()=>[...new Set(todas().map(e=>e.s).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt"));
const TIPO_DOC={fato:"Fato relevante",comunicado:"Comunicado",aviso:"Aviso aos acionistas"};
const linkDoc=d=>"https://www.rad.cvm.gov.br/ENET/frmDownloadDocumento.aspx?Tela=ext&descTipo=IPE&CodigoInstituicao=1&numProtocolo="+(+d[3])+"&numSequencia="+(+d[4])+"&numVersao="+(+d[5]);
// comunicado à SEC (8-K): o número do assunto vira texto; 9.01 é só o aviso de que há anexo
const ATO={"1.01":"Contrato importante","1.02":"Fim de contrato importante","1.03":"Pedido de falência ou recuperação","1.05":"Ataque a sistemas","2.01":"Compra ou venda de negócio concluída","2.02":"Resultado do período","2.03":"Nova dívida","2.04":"Dívida cobrada antes do prazo","2.05":"Corte de custos ou demissões","2.06":"Perda de valor de um bem","3.01":"Risco de sair da bolsa","3.02":"Venda de ações fora da bolsa","3.03":"Mudança nos direitos dos acionistas","4.01":"Troca de auditor","4.02":"Balanço antigo não vale mais","5.01":"Mudança de controle","5.02":"Troca de diretor ou conselheiro","5.03":"Mudança no estatuto","5.07":"Votação dos acionistas","7.01":"Informação ao mercado","8.01":"Outro fato"};
const itemAto=(e,d,quem)=>{const t=String(d[1]).split(",").map(x=>ATO[x]).filter(Boolean).join("; ")||"Comunicado",u="https://www.sec.gov/Archives/edgar/data/"+(+e.k)+"/"+String(d[2]).replace(/\D/g,"")+"/"+encodeURIComponent(d[3]);
  return h("li",null,null,h("time","tab",diaCurto(d[0])+" "),...(quem?[h("b",null,quem)," "]:[]),fora_(t,u),h("span","sec"," em inglês"))};
const itemDe=(e,d,quem)=>e.us?itemAto(e,d,quem):itemDoc(d,quem);
const itemDoc=(d,quem)=>h("li",null,null,h("time","tab",diaCurto(d[0])+" "),...(quem?[h("b",null,quem)," "]:[]),fora_(d[2],linkDoc(d)),h("span","sec"," "+(TIPO_DOC[d[1]]||"")));
const codDe=e=>e.c.find(x=>/4$/.test(x))||e.c.find(x=>/11$/.test(x))||e.c[0];
// fundo e empresa de fora que a lista de balanços não tem: [mercado, nome, como as pessoas procuram]
const FUNDOS={SPY:["acoes_eua","Fundo das 500 maiores dos EUA",["spy","sp500","s&p500","s&p 500","sp 500","bolsa americana"]],IVVB11:["b3","Fundo das 500 maiores dos EUA, em reais",["ivvb11","ivvb","sp500","s&p500","s&p 500","sp 500","bolsa americana"]],
  QQQ:["acoes_eua","Fundo de tecnologia dos EUA",["qqq","nasdaq","nasdaq 100"]],BOVA11:["b3","Fundo das maiores empresas do Brasil",["bova11","bova","ibovespa","ibov","bovespa","bolsa brasileira"]],ROXO34:["b3","Nubank, pela B3",["roxo34","nubank","nu bank","nu holdings"]]};
const fundosDe=t=>{const q=semAcento(t.trim());return Object.keys(FUNDOS).filter(c=>FUNDOS[c][2].includes(q))};
const semMeus=()=>!!nuvem()&&!(perfilLido===conta&&OPS);
// perfil e carteira só eram lidos no Início: aberto em outra aba, o limite da pessoa sumia da compra. Espera até 3 s
const meus=()=>!semMeus()?Promise.resolve():Promise.race([Promise.all([buscarPerfil(),OPS?0:lerOps()]),new Promise(ok=>setTimeout(ok,3000))]);
// o que a pessoa digitou vira um código de verdade: {c} ou {erro, l: códigos para tocar}. Fundo e BDR (final 11, 32 a 35 e 39) entram direto; o resto que a lista não tem, só depois de confirmar
function lerCodigo(t,merc,sim=""){
  const b3=merc==="b3",lista=empresasDe(merc),x=String(t).trim().toUpperCase().replace(b3?/^([A-Z][A-Z0-9]{3}\d{1,2})F$/:/\.(?=[A-Z]$)/,b3?"$1":"-"),tem=lista.some(e=>e.c.includes(x))||Object.hasOwn(FUNDOS,x)&&FUNDOS[x][0]===merc;
  if(tem)return {c:x,l:[]};
  const l=[...fundosDe(t).filter(c=>FUNDOS[c][0]===merc),...procurar(t,lista).slice(0,3).flatMap(e=>e.c)].slice(0,6);
  if(b3?!/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(x):!/^[A-Z]{1,5}(-[A-Z])?$/.test(x))return {erro:l.length?"Escolha o código da sua ação.":b3?"Escreva o código, como PETR4 ou HGLG11.":"Escreva o código, como AAPL.",l};
  if(sim===x||b3&&/(11|3[2-59])$/.test(x))return {c:x,l};
  return {erro:x+(lista.length?" não está na lista da ARK.":" não pôde ser conferido agora.")+" Se o código está certo, salve de novo.",pede:x,l};
}
const tipoCod=c=>/[A-Z0-9]{4}3$/.test(c)?" ordinária":/^[A-Z0-9]{4}[4-8]$/.test(c)?" preferencial":/^[A-Z0-9]{4}11$/.test(c)?" unit":"";
// o nome do ativo abre a ficha em qualquer lista; sem ficha, abre o gráfico
const fichaDe=(ativo,merc,mint)=>merc==="cripto"?abreCompra({simbolo:ativo},merc):mint&&merc==="memecoins"?conferir(mint):depois(merc==="acoes_eua"?lerEUA():lerEmpresas(),()=>{const e=porCodigo(String(ativo).replace(".","-"));if(e)empresa(e);else if(Object.hasOwn(FUNDOS,ativo))janela(FUNDOS[ativo][1],h("p","nota",ativo),h("div","acoes",null,botaoCompra({simbolo:ativo},merc,"btn sim compra")),moldura({simbolo:ativo},merc)||"");else janela(ativo,h("p",null,"A ARK não tem o balanço de "+ativo+"."),moldura({simbolo:ativo},merc)||"")});
const nomeAtivo=(txt,p)=>{if(!mintDe(p)&&p.mercado!=="b3"&&p.mercado!=="acoes_eua")return txt;const b=h("button","lk",txt);b.type="button";b.onclick=()=>fichaDe(p.ativo,p.mercado,p.mint);return b};
function linhaEmp(e){
  const b=h("button","lk",nomeEmp(e)),l=fatos(e),f=e.parcial&&e.ano&&e.parcial.fim>e.ano.fim?l[1]:l[0],bc=botaoCompra({simbolo:codDe(e)},e.us?"acoes_eua":"b3","lk cp");b.type="button";b.onclick=()=>{fecharBusca();empresa(e)};  // o período mais novo, como no aviso
  return h("li","emp",null,b,h("span","sec",e.c.join(", ")+(e.s?" · "+e.s:"")),...(f?[h("span","fato "+f[0],f[1])]:[]),...(bc?[bc]:[]),...(e.hist?.length>2?[mini(e.hist)]:[]));
}
// poucos números no topo, cada um com o período (como Stock Analysis e Yahoo); o que falta some, nada de parede de "—"
function numeros(e){
  const a=e.ano,p=e.parcial,u=p?.dv!=null&&p.cx!=null?p:a,l=[];
  if(a){
    const per=a.ini.endsWith("-01-01")&&a.fim.endsWith("-12-31")?"em "+a.fim.slice(0,4):"12 meses até "+diaBr(a.fim);
    if(a.luc!=null)l.push([a.luc<0?"Prejuízo":"Lucro",reaisB(a.luc,e),per,a.luc<0?"neg":""]);
    if(a.rec>0)l.push([a.comum?"Vendas":"Receita",reaisB(a.rec,e),per,""]);
    if(a.dist>0&&a.luc>0)l.push(a.dist>2*a.luc?["Aos acionistas",reaisB(a.dist,e),per,""]:["Aos acionistas",pct(a.dist/a.luc,0),"do lucro, "+per,""]);  // margem e setor ficam na frase: 4 cabem numa linha
  }
  if(u?.dv!=null&&u.cx!=null)l.splice(Math.min(2,l.length),0,u.dv>u.cx?[e.us?"Dívida longa menos caixa":"Dívida menos caixa",reaisB(u.dv-u.cx,e),"em "+diaBr(u.fim),""]:[e.us?"Caixa cobre a dívida longa":"Caixa cobre a dívida","sobram "+reaisB(u.cx-u.dv,e),"em "+diaBr(u.fim),""]);
  return l;
}
// [ano, valor, onde a barra começa, altura], em % da altura do quadro; o zero fica onde o prejuízo começa a descer
function escala(hist){
  const v=hist.map(x=>x[1]),max=Math.max(0,...v),min=Math.min(0,...v),t=max-min||1;
  return hist.map(([y,x])=>[y,x,(Math.min(x,0)-min)/t*100,Math.abs(x)/t*100]);
}
// lucro de cada ano em barras; prejuízo desce abaixo da linha do zero, para a diferença não ser só a cor
function barras(hist,e){
  const l=escala(hist),zero=Math.max(0,...l.map(([,x,b,a])=>x<0?b+a:0));
  const g=h("div","barras");g.ariaHidden="true";  // a frase dos 5 anos, logo acima, já diz o mesmo para leitor de tela
  g.append(...l.map(([y,x,b,a])=>{const c=h("i",x<0?"neg":null);c.style.bottom=b+"%";c.style.height=Math.max(a,.5)+"%";
    const q=h("div","quadro",null,c);q.style.setProperty("--zero",zero+"%");
    return h("div",null,null,h("b","tab",(x<0?"−":"")+reaisB(x,e).slice(cifrao(e).length)),q,h("small","tab",String(y)))}));
  return g;
}
// BALANCO-001 (DEC-083): prejuízo no balanço de trimestre mais novo. Só empresa dos EUA do porte testado (patrimônio mais dívida longa já passa de US$ 1 bi) e enquanto o balanço vale
function risco60(e){
  const p=e?.parcial;
  return !!(e?.us&&p?.fim&&p.luc<0&&(p.pl||0)+(p.dv||0)>=1e9&&!(e.ano?.fim>=p.fim)&&Math.floor((agoraMs()-Date.parse(p.fim))/864e5)<=160);
}
const aviso60=e=>risco60(e)?[["neg","Risco de queda: em 264 empresas grandes dos EUA, as que fecharam o trimestre no prejuízo chegaram a cair 20% ou mais em 3 meses em 22 de cada 100 vezes, contra 10 das outras. Metade dessa diferença é de ações que já balançavam mais."]]:[];
// recuperação ou falência no título do comunicado mais novo sobre isso; a ARK mostra o título, não interpreta
const crise=e=>/recupera[çc][ãa]o (extra)?judicial|massa falida/i.test(e.n||"")?[["neg","Nome oficial na CVM: “"+e.n+"”."]]:(e.docs||[]).filter(d=>e.us?/1\.03/.test(d[1]):/recupera[çc][ãa]o (extra)?judicial|fal[êe]ncia/i.test(d[2])&&!/encerramento|indeferi/i.test(d[2])).slice(0,1).map(d=>["neg","Comunicado de "+diaCurto(d[0])+": "+(e.us?"pedido de falência ou recuperação":"“"+d[2]+"”")+"."]);
// o mesmo desenho das barras da ficha, em miniatura, para a lista
function mini(hist){
  const g=h("span","mini",null,...escala(hist).map(([,x,b,a])=>{const c=h("i",x<0?"neg":null);c.style.setProperty("--b",b+"%");c.style.setProperty("--a",Math.max(a,3)+"%");return c}));
  g.title="Lucro de cada ano, de "+hist[0][0]+" a "+hist.at(-1)[0];g.ariaHidden="true";return g;
}
function empresa(e){
  const c=codDe(e),l=[...aviso60(e),...fatos(e,setoresDe(e))],merc=e.us?"acoes_eua":"b3",seg=()=>lerPerfil().segue.some(x=>e.c.includes(x));
  const rotSeg=()=>seg()?"Parar de seguir":"Seguir",b=botao(rotSeg(),"",()=>{const tem=seg(),p=lerPerfil();
    if(!tem&&p.segue.length>=MAX_EMPRESAS){b.textContent="Você já segue "+MAX_EMPRESAS;return}
    b.disabled=true;mudarPerfil(p=>{p.segue=tem?p.segue.filter(x=>!e.c.includes(x)):[c,...p.segue]}).then(()=>{b.disabled=false;b.textContent=seg()!==tem?rotSeg():perfilErro});});
  const u=e.parcial||e.ano,graf=e.x||e.us&&!e.b?null:moldura({simbolo:c,bolsa:e.b},merc);  // x: nenhum código negocia hoje
  const n=numeros(e),docs=e.docs||[],lista=h("ul","alertas",null,...docs.slice(0,5).map(d=>itemDe(e,d)));
  const todos=docs.length>5?botao("Ver os "+docs.length+" comunicados","",()=>{lista.replaceChildren(...docs.map(d=>itemDe(e,d)));todos.remove()}):null;
  janela(nomeEmp(e),h("p","nota",[e.c.join(", "),e.s,e.l?.replace(/ (D[eao]s?) /g,x=>x.toLowerCase())].filter(Boolean).join(" · ")),h("div","acoes",null,...[botaoCompra({simbolo:c},merc,"btn sim compra"),b,nuvem()&&botao("Já tenho","",()=>anotar({mercado:merc,ativo:c}))].filter(Boolean)),
    ...(n.length?[h("div","res",null,...n.map(([t,v,per,k])=>h("div",null,t,h("b",k||null,v),h("small",null,per))))]:[]),
    ...(l.length?[h("ul","alertas",null,...l.map(([k,t])=>h("li",null,null,h("span","fato "+k,t))))]:[h("p",null,e.us?"A ARK não leu o balanço desta empresa.":"A CVM não tem balanço recente desta empresa em reais.")]),
    ...(e.hist?.length>2?[h("h3",null,"Lucro ano a ano, em "+(e.us?"dólares":"reais")),barras(e.hist,e)]:[]),
    ...(graf?[h("h3",null,c+" no último mês"),graf]:[]),
    ...(docs.length?[h("h3",null,"O que a empresa comunicou"),lista,...(todos?[todos]:[])]:[]),
    ...(e.us&&e.prox>=new Date(agoraMs()).toISOString().slice(0,10)?[h("p",null,"O próximo resultado costuma sair por volta de "+diaBr(e.prox)+". É uma estimativa pela data do ano passado.")]:[]),
    h("p","nota",(e.us?"Balanços e comunicados: SEC, a comissão de valores dos EUA, lidos em "+diaBr(EUA().gerado):"Balanços e comunicados: dados abertos da CVM, lidos em "+diaBr(EMP().gerado))+(u?". Contas até "+diaBr(u.fim):"")+". Gráfico: TradingView, com atraso."));
}
// moedas que a ARK leu, pelo começo do nome
const moedasLidas=t=>{const r=ramoDe("memecoins"),visto=new Set(),q=semAcento(t.replace(/^\$/,""));return !q?[]:[...(r?.ativos||[]),...(r?.leituras||[])].filter(a=>B58.test(a.mint||"")&&!visto.has(a.mint)&&visto.add(a.mint)&&semAcento(String(a.simbolo||"").replace(/^\$/,"")).startsWith(q))};
// a busca mora no topo e não é refeita com a tela: quem digita não perde o foco
function procurarNoTopo(){
  const i=$("b-t"),out=$("achou"),t=i.value.trim();if(!t||window.LOGIN){out.hidden=true;return []}
  if(!EMP()){out.hidden=false;out.replaceChildren(h("p","sec","Carregando as empresas"));lerEmpresas().then(ok=>{if(ok)procurarNoTopo();else out.replaceChildren(h("p",null,"A lista não carregou. Tente de novo em um minuto."))});return []}
  const mint=endereco(t),moedas=t.length>1?moedasLidas(t).slice(0,3):[],cr=nomeCripto(t),cod=t.toUpperCase(),r=mint?[]:procurar(t,todas()),fs=mint?[]:fundosDe(t);
  const abre=(m,txt,det)=>{const b=h("button","lk",txt);b.type="button";b.onclick=()=>{fecharBusca();conferir(m)};return h("li","emp",null,b,h("span","sec",det))};
  const solto=(txt,det,a,k)=>{const b=h("button","lk",txt);b.type="button";b.onclick=()=>{fecharBusca();abreCompra(a,k)};return h("li","emp",null,b,h("span","sec",det))};
  const itens=[...(Object.hasOwn(CRIPTOS,cr)?[solto(cr,"cripto, com preço de agora",{simbolo:cr},"cripto")]:cr==="Ethereum"&&nuvem()?[h("li","emp",null,(b=>{b.type="button";b.onclick=()=>{fecharBusca();anotar({mercado:"cripto",ativo:cr})};return b})(h("button","lk","Ethereum")),h("span","sec","cripto. A ARK ainda não lê o preço dela; toque para anotar na carteira"))]:[]),...fs.map(c=>solto(FUNDOS[c][1],c,{simbolo:c},FUNDOS[c][0])),...(/^[A-Z][A-Z0-9]{3}(11|3[2-59])$/.test(cod)&&!fs.includes(cod)&&!r.some(e=>e.c.includes(cod))?[solto(cod,cod.endsWith("11")?"fundo da bolsa brasileira":"empresa de fora, pela B3",{simbolo:cod},"b3")]:[]),...(mint?[abre(mint,"Conferir esta moeda","memecoin")]:[]),...r.slice(0,8).map(linhaEmp),...moedas.map(a=>abre(a.mint,comFim(a.simbolo,a.mint),"memecoin que a ARK leu"))];
  out.hidden=false;out.replaceChildren(...(itens.length?[h("ul","alertas",null,...itens)]:[h("p",null,"Nada com esse nome. Procure pelo nome da empresa, pelo código ou cole o endereço da moeda.")]),...(r.length>8?[h("p","nota","Mais "+(r.length-8)+". Escreva mais para achar a sua.")]:[]));
  return mint?[{mint}]:r;
}
const fecharBusca=()=>{$("achou").hidden=true};
function ligarBusca(){
  const f=$("busca"),i=$("b-t");let espera;
  i.oninput=()=>{clearTimeout(espera);espera=setTimeout(procurarNoTopo,120)};i.onfocus=()=>{lerEmpresas();if(i.value.trim())procurarNoTopo()};
  f.onsubmit=e=>{e.preventDefault();procurarNoTopo();if(!$("achou").hidden)$("achou").querySelector("button.lk")?.click()};  // Enter abre o primeiro da lista, seja o que for
  f.onkeydown=e=>{if(e.key==="Escape"){fecharBusca();i.focus()}};
  document.addEventListener("click",e=>{if(!f.contains(e.target))fecharBusca()});
}

// ---------- Início ----------
function minha(){
  const el=$("ramo");el.setAttribute("aria-labelledby","t-minha");$("radar").replaceChildren();
  // com conta, espera até 3 s pela carteira com os preços, pelo perfil, pelo treino e pela Escolha: senão a tela monta vazia e pula quando eles chegam
  if(!EMP()||nuvem()&&pronta!==conta){
    const de_quem=conta;el.replaceChildren(h("h1",null,"Início"),h("p","sec","Carregando"));
    Promise.all([lerEmpresas(),nuvem()&&Promise.race([Promise.all([lerOps().then(()=>OPS?.length&&lerPrecos(calcular(OPS))),buscarPerfil(),lerOperador(),lerFic()]),new Promise(ok=>setTimeout(ok,3000))])]).then(([ok])=>{if(de_quem!==conta)return;pronta=conta;if(ativa!=="minha")return;if(ok)return minha();
      el.replaceChildren(h("h1",null,"Início"),h("div","vazio",null,h("b",null,"A lista de empresas não carregou"),botao("Tentar de novo","",minha)))});return;
  }
  if(nuvem()&&perfilLido!==conta){const antes=JSON.stringify(lerPerfil());buscarPerfil().then(ok=>{if(ok&&ativa==="minha"&&(JSON.stringify(lerPerfil())!==antes||vistoAntes===null))minha()})}
  if(nuvem()&&!OPS&&!opsErro)lerOps().then(()=>{if(ativa==="minha")minha()});
  const p=lerPerfil(),q=enquadrar(p),hoje=new Date(agoraMs()).toISOString().slice(0,10),pos=calcular(OPS||[]),abertas=pos.filter(x=>x.qtd);
  if(abertas.length)lerPrecos(pos).then(novo=>{if(novo&&ativa==="minha"&&!$("janela").open)tudo()});
  if(vistoAntes===null&&(!nuvem()||perfilLido===conta)){vistoAntes=p.visto;if(p.visto!==hoje&&temPerfil())gravarPerfil({...p,visto:hoje})}  // a visita de hoje compara com a anterior
  const empresaDe=x=>x.mercado==="b3"||x.mercado==="acoes_eua"?porCodigo(String(x.ativo).replace(".","-")):null;
  const minhas=[...new Set([...p.segue.map(porCodigo),...abertas.map(empresaDe)].filter(Boolean))];
  const docs=minhas.flatMap(e=>(e.docs||[]).map(d=>[e,d])).sort((a,b)=>a[1][0]<b[1][0]?1:-1),novos=vistoAntes?docs.filter(([,d])=>d[0]>=vistoAntes):docs;
  const {total,l}=pesos(pos,valorDe),t=somar(pos,valorDe),bl=(...x)=>h("section",null,null,...x);

  // 1. quanto a pessoa tem, ou os dois passos para começar
  if(abertas.length){
    el.replaceChildren(h("h1",null,din(total)),h("p","fonte",null,"em "+abertas.length+(abertas.length>1?" investimentos":" investimento")+(t.semPreco?", "+t.semPreco+" pelo valor pago":"")+(t.semPreco<t.abertas?" · ":""),...(t.semPreco<t.abertas?[ganho(t.naMao,!t.semPreco&&t.custoMedido>0?t.naMao/t.custoMedido:null),t.semPreco?" em "+(t.abertas-t.semPreco)+" com preço de hoje":""]:[])),
      h("div","acoes",null,botao("Adicionar investimento","sim",()=>anotar()),botao("Ver a carteira","",()=>trocarAba("carteira"))));
  }else el.replaceChildren(h("h1",null,"A sua área"),h("p","fonte","A ARK mostra o risco antes de você comprar: sinal de golpe em memecoin, balanço de empresa e o que passa do seu limite."));

  const esc=typeof escolhaArk==="function"&&escolhaArk(true);if(esc)el.append(esc);  // só quem a nuvem deixa ler recebe

  // 2. o que pede atenção | o perfil
  const lidas=abertas.filter(x=>{const e=empresaDe(x);return (e?.parcial||e?.ano)?.luc!=null}).length,duas=h("div","duas"),ach=achados(p,q,pos,valorDe,empresaDe);
  if(abertas.length)duas.append(bl(h("h2",null,"O que pede a sua atenção"),ach.length?h("ul","achado",null,...ach.slice(0,8).map(([c,x])=>h("li",null,null,h("span","fato "+c,x)))):h("p",null,(q?"Nada fora dos seus limites. ":"")+(lidas?"A ARK leu o balanço de "+lidas+" dos seus "+abertas.length+" investimentos: nenhum no prejuízo.":"")+(q?"":" Responda o perfil para a ARK olhar também os seus limites."))));
  else duas.append(bl(h("h2",null,"Traga o que você já tem"),h("p",null,O_QUE+". A ARK soma tudo e mostra onde está o risco."),opsErro?h("p","neg",opsErro):"",
    nuvem()?h("div","acoes",null,botao("Adicionar investimento",q?"sim":"",()=>anotar()),botao("Importar da B3","",importar)):h("p","nota","A carteira fica na sua conta, no site da ARK.")));
  const ob=OBJETIVO[p.objetivo],lim=limites(p,q);
  duas.append(q?bl(h("h2",null,"Seu perfil: "+q.n),h("p",null,q.r),h("p","nota",q.porque),h("p","nota","Limites: memecoins e cripto até "+lim.risco+"%; um investimento só até "+lim.maior+"%."),h("div","acoes",null,botao("Ver e mudar","",verPerfil)))
    :bl(h("h2",null,"Qual é o seu perfil?"),h("p",null,"Seis perguntas rápidas. Com elas a ARK avisa quando a carteira passar do que você aceita arriscar."),h("div","acoes",null,botao(rascunho?"Continuar":"Responder agora","sim",()=>editarPerfil()))));
  if(perfilErro)duas.lastChild.append(h("p","nota",perfilErro));
  el.append(duas);const treina=blocoF();if(treina)el.append(treina);

  // 3. onde está o dinheiro | novidades
  if(abertas.length){
    const parte=(n,w,alto)=>{const i=h("i"),d=h("div","parte"+(alto?" alto":""),null,h("span",null,null,n),h("b","tab",pc(w)),i);i.style.setProperty("--w",Math.max(w*100,1)+"%");return d};
    el.append(h("div","duas",null,bl(h("h2",null,"Onde está o seu dinheiro"),...porClasse(l).map(([k,w])=>parte(CLASSE[k]||k,w,q&&ARRISCADO(k)&&w>lim.risco/100+.005))),
      bl(h("h2",null,"Os maiores"),...l.slice(0,5).map(x=>parte(nomeAtivo(x.p.ativo,x.p),x.w,q&&x.p.mercado!=="renda_fixa"&&l.length>1&&!AMPLO(x.p.ativo,x.p.mercado)&&x.w>lim.maior/100+.005)))));
  }
  if(minhas.length){
    const n=(novos.length?novos:docs).slice(0,6),tem=novos.length&&vistoAntes;
    el.append(h("section","sep",null,h("h2",null,tem?"Novidades desde "+diaBr(vistoAntes).slice(0,5):"O que as suas empresas comunicaram"),n.length?h("ul","alertas",null,...n.map(([e,d])=>itemDe(e,d,nomeEmp(e)))):h("p",null,"Nenhum comunicado delas neste ano.")),
      h("section","sep",null,h("h2",null,"As suas empresas"),h("ul","alertas",null,...minhas.map(linhaEmp))));
  }

  // 4. empresas que passam no critério da pessoa, uma lista por bolsa: real e dólar não se misturam
  if(ob||p.setores.length){
    const s=h("section","sep",null,h("h2",null,"Empresas que combinam com o que você procura"));
    s.append(h("p",null,(ob?ob[0]+": "+ob[1].toLowerCase()+".":"")+(p.setores.length?" Setores: "+p.setores.join(", ")+".":"")));
    [["Bolsa brasileira",EMP().empresas],["Estados Unidos",EUA()?.empresas||[]]].forEach(([nome,lista])=>{
      if(!lista.length||nome!=="Bolsa brasileira"&&ob===OBJETIVO.calma)return;  // o balanço dos EUA não traz o resultado da operação
      const todos=lista.filter(e=>(!p.setores.length||p.setores.includes(e.s))&&(!ob||ob[2](e))),r=todos.filter(e=>!minhas.includes(e));
      s.append(h("h3",null,nome+": "+(r.length?r.length+(r.length>1?" empresas":" empresa"):todos.length?"só as que já são suas":"nenhuma hoje")),...(r.length?[h("ul","alertas",null,...r.slice(0,empTodas?50:2).map(linhaEmp))]:[]),...(empTodas&&r.length>50?[h("p","nota","As 50 que mais vendem.")]:[]));
    });
    s.append(botao(empTodas?"Mostrar menos":"Mostrar mais","",()=>{empTodas=!empTodas;minha()}),h("p","nota","Da que mais vende para a que menos vende. É um filtro de balanço, não uma indicação de compra."));
    el.append(s);
  }
  if(minhas.length||ob||p.setores.length)el.append(h("p","nota","Fonte dos balanços: CVM, lidos em "+diaBr(EMP().gerado)+(EUA()?", e SEC, lidos em "+diaBr(EUA().gerado):"")+"."));
}
