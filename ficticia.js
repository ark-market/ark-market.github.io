// Conta de treino (DEC-079): 1.000 fictícios por conta, com preço de verdade e custo descontado. Nada aqui é dinheiro.
// Saldo, hora e quantidade são conferidos no banco (supabase/ficticia.sql). Não se mistura com a carteira de verdade.
// Usa h, $, reais, hora, janela, botao, campo, entrada, calcular, recebe, COTAS, lerMoedas e tudo, dos outros scripts.

// ---------- conta (pura: tests/test_ficticia.py roda isto no node) ----------
// c: {p: preço, caixa, taxa, rede}, tudo na moeda da conta. Caixa null = ação com preço digitado: a ordem não mexe no preço
const taxaF=(merc,mint,caixaUsd)=>!mint?.001:merc==="memecoins"&&!(caixaUsd>=1e6)?.015:.0055;
const compraF=(v,c)=>{const x=v*(1-c.taxa)-c.rede;return x>0&&c.p>0?recebe(x,c.caixa)/c.p:0};
const vendaF=(q,c)=>Math.max(0,recebe(q*c.p,c.caixa)*(1-c.taxa)-c.rede);
const cent=v=>Math.floor(v*100+1e-6)/100;
// por que comprou: o motivo volta na hora de vender e fica ao lado do resultado. Zerou a posição, começa de novo
function porqueF(pos){
  const venda=new Map();
  pos.forEach(p=>{let l=[],q=0;p.ops.forEach(o=>{
    if(o.tipo==="compra"){q+=o.quantidade;if(o.motivo&&!l.includes(o.motivo))l.push(o.motivo);return}
    venda.set(o.id,[...l]);q-=o.quantidade;if(q<=o.quantidade*1e-9){q=0;l=[]}});p.porque=l});
  return venda;
}
function resumoF(cta,ops,cota){
  const pos=calcular(ops.map(o=>({...o,valor_brl:o.valor,feita_em:o.criado_utc}))),abertas=pos.filter(p=>p.qtd),porque=porqueF(pos);
  const livre=Math.round(ops.reduce((s,o)=>s+(o.tipo==="venda"?1:-1)*Math.round(o.valor*100),cta.inicio*100))/100;
  const l=abertas.map(p=>{const c=cota(p),v=c?vendaF(p.qtd,c):null;return {p,v,g:v==null?null:v-p.custo}});  // vale o que se receberia vendendo agora
  const total=livre+l.reduce((s,x)=>s+(x.v??x.p.custo),0),lucros=new Map(pos.flatMap(p=>p.lucros));
  return {livre,l,total,ganho:total-cta.inicio,semPreco:l.filter(x=>x.v==null).length,lucros,porque,vendas:lucros.size,ganhou:[...lucros.values()].filter(g=>g>0).length};
}

// ---------- dados ----------
let FIC=null,ficErro="",ficIndo=null,ficPrecos=0;
const ERROS_F={"sem saldo":"O saldo livre não dá para essa compra.","sem quantidade":"Você não tem essa quantidade.","conta cheia":"O treino chegou a 1.000 ordens. Recomece para continuar.","limite do dia":"Você chegou ao limite de ordens de hoje. Continue amanhã.","sem conta":"A conta de treino mudou em outra aba. Feche e abra a ordem de novo."};
// preço que a pessoa digitou no treino, na moeda do ativo. Fica fora de ark.precos: a carteira de verdade não pode mudar por um treino
const PRECOS_F="ark.treino.precos",digitadosF=()=>{try{const d=JSON.parse(localStorage.getItem(PRECOS_F));return d&&typeof d==="object"?d:{}}catch(e){return {}}};
const guardaPreco=(k,v)=>{try{localStorage.setItem(PRECOS_F,JSON.stringify({...digitadosF(),[k]:{p:v,ts:new Date(agoraMs()).toISOString()}}))}catch(e){}};
const naConta=(v,us)=>us===emUsd()?v:DOLAR?us?v*DOLAR.v:v/DOLAR.v:null;  // da moeda do ativo para a da conta
function esquecerFic(){try{localStorage.removeItem(PRECOS_F)}catch(e){}FIC=null;ficErro="";ficIndo=null;ficPrecos=0}
function lerFic(){
  if(ficIndo)return ficIndo;
  const de_quem=conta,vai=(async()=>{
    try{
      const [c,o]=await Promise.all([nuvem().chamar("ficticia_conta?select=moeda,inicio,criado_utc"),nuvem().chamar("ficticia_ops?select=id,tipo,mercado,ativo,mint,quantidade,valor,preco_lido,motivo,criado_utc&order=criado_utc&limit=1000")]);
      if(!c.ok||!o.ok)throw 0;
      const [cta]=await c.json(),ops=await o.json();
      if(de_quem===conta){FIC={conta:cta?{moeda:cta.moeda,inicio:+cta.inicio}:null,ops:ops.map(x=>({...x,quantidade:+x.quantidade,valor:+x.valor}))};ficErro=""}
    }catch(e){if(de_quem===conta)ficErro="A conta de treino não carregou agora."}
  })().finally(()=>{if(ficIndo===vai)ficIndo=null});
  return ficIndo=vai;
}
async function mandaF(c,op){  // null: deu certo; texto: o que houve
  try{
    const r=await nuvem().chamar(c,op);if(r.ok)return null;
    const m=await r.text();if(/23505/.test(m))return null;  // já existe: a resposta da primeira vez se perdeu
    const k=Object.keys(ERROS_F).find(x=>m.includes(x));return k?ERROS_F[k]:"Não salvou. Tente de novo.";
  }catch(e){return "Sem conexão. Tente de novo."}
}
const emUsd=()=>FIC?.conta?.moeda==="USD",dinF=v=>emUsd()?dolar(v):reais(v);
const ganhoF=(v,p)=>h("span",Math.abs(v)<.005?"sec":v>0?"pos":"neg",(v>=.005?"+":v<=-.005?"−":"")+dinF(Math.abs(v)).replace(" ","\u00a0")+(p==null?"":" ("+(p>0?"+":p<0?"−":"")+(Math.abs(p)*100).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%)"));
const cadaF=v=>v>=1?dinF(v):(emUsd()?"US$ ":"R$ ")+v.toLocaleString("pt-BR",{minimumSignificantDigits:3,maximumSignificantDigits:3});
// preço de agora na moeda da conta; null: não há como saber. Moeda sem mercado vale zero
function cotaF(p){
  const f=emUsd()?1:DOLAR?.v;
  if(p.mint){
    const c=cotacao(p.mint);if(c===null)return p.mercado==="memecoins"?{p:0,caixa:0,taxa:0,rede:0}:null;  // ação e cripto não somem: é a fonte que falhou
    return c&&f?{p:c.usd*f,caixa:c.caixa==null?null:c.caixa*f,taxa:taxaF(p.mercado,p.mint,c.caixa),rede:.1*f,em:c.em}:null;
  }
  const a=(ramoDe(p.mercado)?.ativos||[]).find(x=>x.simbolo===p.ativo),d=digitadosF()[p.mercado+"|"+p.ativo],lido=typeof a?.preco==="number"&&!(d?.p>0&&Date.parse(d.ts)>Date.parse(a.horario_fonte)),v=lido?a.preco:d?.p>0?d.p:null,x=v?naConta(v,p.mercado==="acoes_eua"):null;
  return x?{p:x,caixa:null,taxa:taxaF(p.mercado),rede:0,...(lido?{}:{dia:hora(d.ts).slice(0,5)})}:null;
}
// uma vírgula esquecida não pode virar ganho de 3.000%, e ordem não se desfaz: preço muito longe do último pede um segundo toque
const longe=(v,ref)=>ref>0&&(v>ref*2||v<ref/2);
const ultimoF=p=>{const c=cotaF(p);return c?.p||(p.qtd>0?p.custo/p.qtd:0)};
const trava=()=>{let v=null,em=0;return x=>{if(v!==x){v=x;em=Date.now();return false}return Date.now()-em>700}};  // toque duplo não é confirmação
const confirma=(v,ref)=>"Antes o preço era "+cadaF(ref)+". Se "+cadaF(v)+" está certo, toque de novo.";
async function lerPrecosF(){
  if(!FIC?.conta||Date.now()-ficPrecos<55e3)return false;
  ficPrecos=Date.now();
  const mints=[...new Set(FIC.ops.map(o=>o.mint).filter(Boolean))];
  await Promise.allSettled([mints.length?lerMoedas(mints):0,lerDolar()]);return true;
}
const saldoF=()=>resumoF(FIC.conta,FIC.ops,cotaF);

// ---------- tela ----------
function abrirF(depois){
  const erro=h("p","neg"),b=(t,m)=>{const x=botao(t,"sim",async()=>{x.disabled=true;const e=await mandaF("ficticia_conta",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({moeda:m})});if(e){erro.textContent=e;x.disabled=false;return}
    const viva=x.isConnected;await ficIndo;await lerFic();if(!viva||!x.isConnected)return tudo();$("janela").close();tudo();depois?.()});return x};
  erro.setAttribute("role","alert");
  janela("Abra a sua conta de treino",h("p",null,"Você recebe 1.000 fictícios para comprar e vender com preço de verdade. Nenhum dinheiro real entra ou sai."),h("p",null,"Em qual moeda?"),h("div","acoes",null,b("R$ 1.000","BRL"),b("US$ 1.000","USD")),erro);
}
// o que a pessoa quer comprar: atalho, nome da empresa, código ou endereço da moeda
function escolherF(){
  const i=entrada("text","Petrobras, AAPL, Bitcoin ou uma moeda"),l=h("div","acoes cods"),abre=(t,o)=>botao(t,"",()=>ordemF(o));
  const mostra=()=>{
    const t=i.value.trim(),m=endereco(t),x=t.toUpperCase();
    if(m)return l.replaceChildren(abre("Comprar a moeda "+m.slice(0,4)+"…"+m.slice(-4),{mercado:"memecoins",mint:m}));
    const e=t.length<2?[]:[...procurar(t,empresasDe("b3")).slice(0,3),...procurar(t,empresasDe("acoes_eua")).slice(0,3)].flatMap(e=>e.c.slice(0,3).map(c=>[c,e.us?"acoes_eua":"b3",nomeEmp(e)]));
    e.unshift(...fundosDe(t).map(c=>[c,FUNDOS[c][0],FUNDOS[c][1]]));
    if(/^[A-Z][A-Z0-9]{3}(11|3[2-59])$/.test(x)&&!e.some(([c])=>c===x))e.unshift([x,"b3",x.endsWith("11")?"fundo da bolsa":"empresa de fora, pela B3"]);  // fundo e BDR não estão na lista de empresas
    const cr=nomeCripto(t),moedas=t.length<2?[]:moedasLidas(t).slice(0,4).map(a=>abre(comFim(a.simbolo,a.mint)+" · memecoin",{mercado:"memecoins",ativo:a.simbolo,mint:a.mint}));
    if(Object.hasOwn(CRIPTOS,cr))moedas.unshift(abre(cr,{mercado:"cripto",ativo:cr,mint:CRIPTOS[cr]}));
    l.replaceChildren(...moedas,...e.slice(0,8).map(([c,k,n])=>abre(c+" · "+n,{mercado:k,ativo:c})),...(t.length>1&&!e.length&&!moedas.length?[h("p","sec","Nada com esse nome.")]:[]));
  };
  i.oninput=mostra;lerEmpresas().then(()=>{mostra();return lerEUA()}).then(mostra);
  janela("Comprar no treino",h("div","acoes",null,...Object.entries(CRIPTOS).map(([n,m])=>abre(n,{mercado:"cripto",ativo:n,mint:m})),...["AAPL","NVDA","TSLA","SPY"].map(c=>abre(EMPRESA[c]||c,{mercado:"acoes_eua",ativo:c}))),campo("Ou procure outra",i,"procura"),l);
}
// compra ou venda. Com mint, o preço é lido na hora e de novo ao confirmar; sem mint, a pessoa digita o que vê no gráfico
async function ordemF({mercado,ativo,mint=null,pos=null}){
  const meu=++pedido,de_quem=conta,venda=!!pos;
  janela(venda?"Vender no treino":"Comprar no treino",h("p","sec","Lendo o preço de agora"));
  await Promise.all([FIC?0:lerFic(),meus()]);
  if(meu!==pedido)return;
  if(!FIC)return janela("Conta de treino",h("p","neg",ficErro));
  if(!FIC.conta)return abrirF(()=>ordemF({mercado,ativo,mint,pos}));
  if(!venda&&mercado==="acoes_eua"&&Object.hasOwn(XSTOCKS,ativo))mint=XSTOCKS[ativo];
  const ler=async()=>{const [m]=await Promise.allSettled([mint?lerMoedas([mint]):0,lerDolar(),mercado==="acoes_eua"&&!mint?lerEUA():0]);return m.status==="fulfilled"};
  const leu=await ler();
  if(meu!==pedido)return;
  if(!venda&&mint&&mercado==="acoes_eua"&&!(COTAS[mint]?.caixa>0))mint=null;  // o token dela está sem mercado: vale o preço do gráfico
  ativo=nomeLimpo(ativo)||nomeLimpo(COTAS[mint]?.nome)||mint?.slice(0,6);
  const nome=mercado==="memecoins"?comFim(ativo,mint):ativo,ct=mint&&cotacao(mint);
  if(mint&&(!leu||!DOLAR&&!emUsd()))return janela(nome,h("p",null,"O preço não carregou agora. Tente de novo em um minuto."));
  if(venda&&mint&&!ct&&mercado!=="memecoins")return janela(nome,h("p",null,"Sem preço agora. Tente de novo mais tarde."));
  if(!venda&&mint&&(!ct||ct.fora||!(ct.caixa>0)))return janela(nome,h("p","fim",!ct?ct===null?"Sem negociação agora: não há como comprar.":"O preço não carregou agora. Tente de novo em um minuto.":"A ARK não consegue ler o caixa dela, então o treino não sabe por quanto você conseguiria vender."));
  if(!mint&&!DOLAR&&emUsd()!==(mercado==="acoes_eua"))return janela(nome,h("p",null,"O dólar não carregou agora. Tente de novo em um minuto."));

  const s=saldoF(),tenho=s.l.find(x=>x.p.chave===mercado+"|"+(mint||ativo)),p=lerPerfil(),lim=limites(p,enquadrar(p)),id=crypto.randomUUID(),moeda=FIC.conta.moeda,us=mercado==="acoes_eua";
  const val=entrada("decimal","Exemplo: 100"),qtd=entrada("decimal","Exemplo: 10"),pr=entrada("decimal","Exemplo: 38,50"),por=entrada("text","Exemplo: caiu 20% e o caixa é grande"),f=h("form","anota"),aviso=h("p","nota"),passa=h("p","neg"),erro=h("p","neg"),b=h("button","btn sim",venda?"Vender no treino":"Comprar no treino");
  let exata=null;const certo=trava();por.maxLength=200;passa.setAttribute("role","status");b.type="submit";aviso.setAttribute("role","status");erro.setAttribute("role","alert");
  const lida=!mint&&(ramoDe(mercado)?.ativos||[]).find(x=>x.simbolo===ativo);if(typeof lida?.preco==="number")pr.value=lida.preco.toLocaleString("pt-BR",{useGrouping:false,maximumFractionDigits:2});
  const digitado=()=>lerNum(pr.value.replace(/R\$|US\$|\$/g,"")),cota=()=>{if(mint)return cotaF({mint,mercado});const v=digitado();return v>0&&v<1e7?{p:naConta(v,us),caixa:null,taxa:taxaF(mercado),rede:0}:null};
  const quer=()=>{const v=lerDin(val.value.replace(/US\$|\$/g,""));return v>0?cent(v):NaN},quanto=()=>exata??(venda?qtdDe(qtd.value,pos.qtd):lerQtd(qtd.value));
  const fatos=[];
  if(!venda&&mercado==="memecoins"){
    const r=ramoDe("memecoins"),a=[...(r?.ativos||[]),...(r?.leituras||[])].find(x=>x.mint===mint);
    fatos.push(a?leituraDe(a):["sec","A ARK não leu as primeiras compras dela, então não diz se é golpe."]);
    fatos.push([ct.caixa<CAIXA?"neg":"sec","Caixa agora: US$ "+Math.round(ct.caixa).toLocaleString("pt-BR")+(ct.caixa<CAIXA?". A ARK pede US$ "+CAIXA.toLocaleString("pt-BR")+".":".")]);
  }
  if(!venda&&perfilLido!==conta)fatos.push(["neg","O seu perfil não carregou: os seus limites não foram conferidos."]);
  if(venda&&pos.porque?.length)fatos.push(["sec","Você comprou porque: “"+pos.porque.slice(-3).join("”; “")+"”."]);
  if(us&&mint)fatos.push(["sec","Preço e custo da versão em token, que negocia o dia todo. Na corretora o custo costuma ser menor."]);
  const ver=()=>{
    erro.textContent=passa.textContent="";const c=cota();if(!c)return void(aviso.textContent=mint?"O preço não carregou.":"");
    if(venda){const q=quanto(),era="Pagou "+cadaF(pos.custo/pos.qtd)+" cada; agora "+cadaF(c.p)+". ";if(!(q>0))return void(aviso.textContent=duvida(qtd.value)||era);if(q>pos.qtd*(1+1e-9))return void(aviso.textContent=era+"Você tem "+qtdTxt(pos.qtd)+".");const r=cent(vendaF(q,c)),g=r-pos.custo*Math.min(q/pos.qtd,1);return void(aviso.textContent=era+"Você recebe perto de "+dinF(r)+", já com o custo: "+(Math.abs(g)<.005?"sai no zero a zero.":(g>0?"ganho de ":"perda de ")+dinF(Math.abs(g))+"."))}
    const v=quer(),q=compraF(v,c);if(!(q>0))return void(aviso.textContent=mint||us?"Preço agora: "+cadaF(c.p)+".":"");
    const w=((tenho?.v??tenho?.p.custo??0)+v)/s.total;
    aviso.textContent="Você recebe perto de "+qtdTxt(q)+" "+ativo+", a "+cadaF(c.p)+" cada. Vendendo logo em seguida, voltariam "+dinF(vendaF(q,c))+": a diferença é o custo.";
    const r=(s.l.filter(x=>ARRISCADO(x.p.mercado)).reduce((t,x)=>t+(x.v??x.p.custo),0)+v)/s.total;
    passa.textContent=[ARRISCADO(mercado)&&lim.risco!=null&&r>lim.risco/100+.005?"Memecoins e cripto seriam "+pc(r)+" da conta. O limite do seu perfil é "+lim.risco+"%.":"",lim.maior!=null&&!AMPLO(ativo,mercado)&&w>lim.maior/100+.005?ativo+" sozinho seria "+pc(w)+". O seu limite para um investimento só é "+lim.maior+"%.":""].filter(Boolean).join(" ");
  };
  const fatia=(t,k)=>botao(t,"",()=>{if(venda){exata=pos.qtd*k;qtd.value=qtdTxt(exata)}else val.value=cent(s.livre*k).toFixed(2).replace(".",",");ver()});
  qtd.oninput=()=>{exata=null};
  f.append(...(fatos.length?[h("ul","alertas",null,...fatos.map(([k,t])=>h("li",null,null,h("span","fato "+k,t))))]:[]),
    ...(mint?[]:[moldura({simbolo:ativo},mercado)||"",campo("Preço que o gráfico mostra ("+(us?"US$":"R$")+")",pr,"preco"),...(pr.value?[h("p","nota","Veio o último fechamento que a ARK leu. Troque pelo preço de agora.")]:[])]),
    venda?h("p","sec","Você tem "+qtdTxt(pos.qtd)+", por "+dinF(pos.custo)+"."):h("p","sec","Livre: "+dinF(s.livre)+"."),
    venda?campo("Quanto vender?",qtd,"qtd"):campo("Quanto usar? ("+(emUsd()?"US$":"R$")+")",val,"val"),
    h("div","acoes",null,...(venda?[fatia("Metade",.5),fatia("Tudo",1)]:[fatia("10%",.1),fatia("25%",.25),fatia("Tudo",1)])),
    campo("Por quê? (se quiser, para rever depois)",por,"motivo"),aviso,passa,erro,b);
  f.oninput=ver;
  f.onsubmit=async ev=>{
    ev.preventDefault();if(b.disabled)return;
    if(mint&&!cota()){  // venceu enquanto a pessoa escrevia: lê de novo e mostra antes de aceitar
      b.disabled=true;await ler();b.disabled=false;ver();erro.textContent=cota()?"Li o preço de novo. Confira e toque outra vez.":"O preço não carregou. Tente de novo em um minuto.";return}
    const v=quer(),q=quanto(),antes=cota();
    const falta=!antes?"Escreva o preço que aparece no gráfico.":venda?(!(q>0)?duvida(qtd.value)||"Escreva quanto quer vender.":q>pos.qtd*(1+1e-9)?"Você tem "+qtdTxt(pos.qtd)+".":""):!(v>0)?"Escreva quanto quer usar.":v>s.livre?"Você tem "+dinF(s.livre)+" livres.":!(compraF(v,antes)>0)?"Esse valor não cobre o custo da ordem.":"";
    if(falta){erro.textContent=falta;return}
    const ref=mint?0:ultimoF(pos||tenho?.p||{mercado,ativo});if(longe(antes.p,ref)&&!certo(antes.p)){erro.textContent=confirma(antes.p,ref);return}
    const rot=b.textContent,volta=x=>{b.disabled=false;b.textContent=rot;erro.textContent=x};b.disabled=true;b.textContent="Enviando";
    if(mint&&!await ler())return volta("O preço não carregou. Tente de novo.");
    const c=cota();if(!c||!venda&&!(c.p>0))return volta("O preço sumiu agora. Tente de novo.");
    if(antes.p>0&&Math.abs(c.p/antes.p-1)>.03){ver();return volta("O preço mudou mais de 3%. Confira e toque de novo.")}
    if(meu!==pedido||de_quem!==conta)return;  // fechou a janela ou saiu da conta enquanto o preço vinha
    const motivo=por.value.replace(/[<>\p{C}]/gu,"").trim().slice(0,200);
    const e=await mandaF("ficticia_ops",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({id,moeda,tipo:venda?"venda":"compra",mercado,ativo,mint,quantidade:venda?q:compraF(v,c),valor:venda?cent(vendaF(q,c)):v,preco_lido:!!mint,...(motivo?{motivo}:{})})});
    await ficIndo;await lerFic();
    if(e&&!FIC?.ops.some(o=>o.id===id))return volta(e);  // a resposta se perdeu, mas a ordem entrou
    if(!mint)guardaPreco(mercado+"|"+ativo,digitado());
    if(meu===pedido)$("janela").close();if(ativa==="simulacoes")tudo();else trocarAba("simulacoes");
  };
  janela((venda?"Vender ":"Comprar ")+nome+" no treino",f);ver();
}
function digitarF(p){
  if(p.mercado==="acoes_eua"&&!EUA())return depois(lerEUA(),()=>abreDigitarF(p));abreDigitarF(p)}
function abreDigitarF(p){
  const certo=trava();
  const us=p.mercado==="acoes_eua",i=entrada("decimal","Exemplo: 38,50"),f=h("form","anota"),erro=h("p","neg"),b=h("button","btn sim","Salvar preço");b.type="submit";erro.setAttribute("role","alert");
  f.append(moldura({simbolo:p.ativo},p.mercado)||"",campo("Preço que o gráfico mostra ("+(us?"US$":"R$")+")",i,"preco"),erro,b);
  f.onsubmit=e=>{e.preventDefault();const v=lerNum(i.value.replace(/R\$|US\$|\$/g,""));if(!(v>0&&v<1e7)){erro.textContent="Escreva o preço que aparece no gráfico.";return}
    const c=naConta(v,us),ref=ultimoF(p);if(c&&longe(c,ref)&&!certo(v)){erro.textContent=confirma(c,ref);return}
    guardaPreco(p.chave,v);$("janela").close();tudo()};
  janela(p.ativo+": preço de hoje",f);
}
const linhaF=(o,g,pq)=>h("li","op",null,h("span",null,(o.tipo==="compra"?"Comprou ":"Vendeu ")+qtdTxt(o.quantidade)+" "+o.ativo+" por "+dinF(o.valor),...(g==null?[]:[": ",ganhoF(g)]),h("small","sec",(o.preco_lido?"":" preço digitado")+(o.motivo?" “"+o.motivo+"”":"")+(pq?.length?" Comprou porque: “"+pq.slice(-3).join("”; “")+"”":""))),h("time",null,hora(o.criado_utc)));
function treino(){
  const el=$("ramo"),bloco=(v,t)=>h("span","tab",null,h("b",null,null,v),t);el.replaceChildren();el.setAttribute("aria-labelledby","t-simulacoes");
  el.append(h("h1",null,"Conta de treino"),h("p","fonte","Dinheiro fictício, preço de verdade. O custo de comprar e vender já está descontado."));
  const antigas=()=>{if(lerSims().length||simRuim){const d=h("section","sep");sims(d);el.append(d)}};
  if(!FIC){
    if(ficErro)el.append(h("div","vazio",null,h("b",null,ficErro),botao("Tentar de novo","",()=>{ficErro="";tudo()})));
    else{el.append(h("p","sec","Carregando a conta"));lerFic().then(()=>{if(ativa==="simulacoes"&&!$("janela").open)tudo()})}
    return antigas();
  }
  if(!FIC.conta){
    el.append(h("div","vazio",null,h("b",null,"Comece com 1.000 fictícios"),h("span",null,"Compre e venda ações, Bitcoin e memecoins usando as ferramentas da ARK, sem arriscar dinheiro."),botao("Abrir a conta de treino","sim",()=>abrirF())));
    return antigas();
  }
  lerPrecosF().then(novo=>{if(novo&&ativa==="simulacoes"&&!$("janela").open)tudo()});
  const s=saldoF(),cta=FIC.conta;
  el.append(h("div","res",null,bloco(dinF(s.total),"você tem"+(s.semPreco?", "+s.semPreco+" pelo valor pago":"")),bloco(dinF(s.livre),"livres para usar"),bloco(ganhoF(s.ganho,s.ganho/cta.inicio),"desde os "+dinF(cta.inicio).replace(",00","")),...(s.vendas?[bloco(s.ganhou+" de "+s.vendas,s.vendas>1?"vendas com lucro":"venda com lucro")]:[])),
    h("div","acoes",null,botao("Comprar no treino","sim",escolherF)));
  if(s.l.length)el.append(h("h2","sep","O que você tem no treino"),h("ul","alertas",null,...s.l.sort((a,b)=>(b.v??b.p.custo)-(a.v??a.p.custo)).map(({p,v,g})=>{
    const c=cotaF(p),x=h("li","op",null,h("span",null,null,h("b",null,null,nomeAtivo(p.ativo,p))," ",qtdTxt(p.qtd)+", pagou "+dinF(p.custo)+(v==null?"":", vale "+dinF(v)+" "),...(v==null?[h("span","sec"," sem preço agora")]:[ganhoF(g,p.custo>0?g/p.custo:null)]),
      c?.dia?h("small","sec"," preço digitado em "+c.dia):c&&c.p===0?h("small","neg"," sem mercado agora"):c?.em&&agoraMs()-c.em>12e4?h("small","sec"," preço das "+hora(new Date(c.em).toISOString()).slice(-5)):""),
      h("span","acoes",null,...(!p.mint&&(!c||c.dia)?[botao("Preço de hoje","",()=>digitarF(p))]:[]),botao("Vender","",()=>ordemF({mercado:p.mercado,ativo:p.ativo,mint:p.mint,pos:p}))));return x})));
  if(FIC.ops.length){
    const l=[...FIC.ops].reverse().map(o=>linhaF(o,s.lucros.get(o.id),s.porque.get(o.id)));
    el.append(h("h2","sep","Diário"),h("ul","alertas",null,...l.slice(0,15)),...(l.length>15?[h("details",null,null,h("summary",null,"Mais "+(l.length-15)+" ordens"),h("ul","alertas",null,...l.slice(15)))]:[]));
    const r=botao("Recomeçar do zero","",async()=>{
      if(!confirm("Apagar "+(l.length>1?"as "+l.length+" ordens":"a ordem")+" e voltar para 1.000? Não dá para desfazer."))return;
      r.disabled=true;const e=await mandaF("ficticia_conta?moeda=not.is.null",{method:"DELETE"});if(e){r.disabled=false;r.textContent=e;return}
      await ficIndo;await lerFic();tudo();if(FIC&&!FIC.conta)abrirF()});
    el.append(h("div","acoes",null,r));
  }
  antigas();
}
// o resumo que aparece no Início
function blocoF(){
  if(!nuvem())return null;
  if(!FIC){if(!ficErro)lerFic().then(()=>{if(FIC&&ativa==="minha"&&!$("janela").open)tudo()});return null}
  if(FIC.conta)lerPrecosF().then(novo=>{if(novo&&ativa==="minha"&&!$("janela").open)tudo()});
  const s=FIC.conta&&saldoF();
  return h("section","sep",null,h("h2",null,"Conta de treino"),s?h("p",null,null,h("b","tab",dinF(s.total))," ",ganhoF(s.ganho,s.ganho/FIC.conta.inicio)," · "+dinF(s.livre)+" livres"):h("p",null,"Receba 1.000 fictícios e opere com preço de verdade, sem arriscar dinheiro."),
    h("div","acoes",null,...(s?[botao("Comprar no treino","",escolherF),botao("Ver a conta","",()=>trocarAba("simulacoes"))]:[botao("Abrir a conta de treino","",()=>abrirF(()=>trocarAba("simulacoes")))])));
}
