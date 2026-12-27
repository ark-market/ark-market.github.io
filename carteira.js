// Minha carteira (DEC-063): o que a pessoa anotou que comprou e vendeu, com ganho e perda em reais.
// Fica na conta dela (tabela `carteira`, RLS por dono). A ARK não liga na carteira dela, não assina e não movimenta nada.
// Usa h, $, reais, pct, hora, endereco, janela, ramoDe, agoraMs e tudo, do script principal.

// ---------- conta (pura: tests/test_carteira.py roda isto no node) ----------
// BTC, bitcoin e Bitcoin são o mesmo investimento: sem isto, três linhas pequenas escapam do limite de um só
const NOME_CRIPTO={btc:"Bitcoin",xbt:"Bitcoin",bitcoin:"Bitcoin",eth:"Ethereum",ether:"Ethereum",ethereum:"Ethereum",sol:"SOL",solana:"SOL"};
const nomeCripto=t=>{const k=String(t).trim().toLowerCase();return Object.hasOwn(NOME_CRIPTO,k)?NOME_CRIPTO[k]:String(t).trim()};
const nomeOp=o=>o.mercado==="cripto"?nomeCripto(o.ativo):o.ativo;
const chaveOp=o=>o.mercado+"|"+(o.mint||nomeOp(o));
// Preço médio: a venda baixa a parte proporcional do que foi pago; o que sobra da venda é ganho ou perda realizado.
// Vendeu mais do que anotou ter comprado: a parte sem compra não tem custo conhecido e fica fora do ganho.
function calcular(ops){
  const pos=new Map(),feita=o=>Date.parse(o.feita_em),nova=o=>o.criado_utc||"9";  // no mesmo minuto vale a ordem em que foi anotada
  const fila=[...ops].sort((a,b)=>feita(a)-feita(b)||(nova(a)<nova(b)?-1:nova(a)>nova(b)?1:0));
  for(const o of fila){
    const k=chaveOp(o),p=pos.get(k)||{chave:k,mercado:o.mercado,ativo:nomeOp(o),mint:o.mint||null,qtd:0,custo:0,pago:0,recebido:0,baixado:0,realizado:0,falta:0,lucros:[],ops:[]};
    pos.set(k,p);p.ops.push(o);const q=+o.quantidade,v=+o.valor_brl;
    if(o.tipo==="compra"){p.qtd+=q;p.custo+=v;p.pago+=v;continue}
    const tem=Math.min(q,p.qtd),folga=Math.max(q,p.qtd)*1e-9;
    if(q-tem>folga)p.falta+=q-tem;                    // vendeu mais do que anotou ter comprado
    const baixa=p.qtd>0?p.custo*tem/p.qtd:0;
    p.recebido+=v;p.baixado+=baixa;p.realizado+=v*tem/q-baixa;p.lucros.push([o.id,v*tem/q-baixa]);p.qtd-=tem;p.custo-=baixa;
    if(p.qtd<=folga){p.qtd=0;p.custo=0}
  }
  return [...pos.values()];
}
// Soma da carteira. Posição sem preço agora fica fora do "vale agora" e é contada à parte: nunca vira zero nem ganho.
function somar(pos,valorDe){
  const t={pago:0,realizado:0,aberto:0,custoMedido:0,vale:0,semPreco:0,abertas:0};
  pos.forEach(p=>{t.pago+=p.pago;t.realizado+=p.realizado;if(!p.qtd)return;t.abertas++;t.aberto+=p.custo;const v=valorDe(p);if(v==null)t.semPreco++;else{t.vale+=v;t.custoMedido+=p.custo}});
  t.naMao=t.vale-t.custoMedido;t.total=t.realizado+t.naMao;
  const base=t.pago-(t.aberto-t.custoMedido);t.pct=base>0?t.total/base:null;  // só sobre o que tem resultado conhecido
  return t;
}
// O que se recebe vendendo tudo num par de produto constante (x·y=k): metade do caixa é o dinheiro que paga a venda.
// Preço × quantidade promete milhões em moeda de caixa vazio.
// shortcut: usa só o par principal que a DEX Screener devolve e ignora a taxa dele; par de liquidez concentrada foge um pouco da conta.
// Caixa zerado não paga nada; caixa não informado (null) fica no preço × quantidade e a tela avisa.
const recebe=(bruto,caixa)=>caixa==null?bruto:caixa>0?bruto/(1+bruto/(caixa/2)):0;
// Dinheiro em reais: 1.500 é mil e quinhentos. "1.234.567,89" (Brasil) e "1,234,567.89" (carteira em inglês): o último sinal é o decimal quando aparecem os dois
function lerNum(t){
  t=String(t).replace(/\s/g,"");if(!/^[\d.,]+$/.test(t))return NaN;
  const v=t.lastIndexOf(","),p=t.lastIndexOf(".");
  if(v>=0&&p>=0){const [mil,dec]=v>p?[".",","]:[",","."];if(t.split(dec).length>2)return NaN;return +t.split(mil).join("").replace(dec,".")}
  const s=v>=0?",":p>=0?".":"";if(!s)return +t;
  const n=t.split(s);if(n.length>2)return n.slice(1).every(x=>x.length===3)?+n.join(""):NaN;
  return s==="."&&/^[1-9]\d{0,2}\.\d{3}$/.test(t)?+n.join(""):+n.join(".");  // 1.000 é mil, como nos valores em reais
}
// Quantidade vem copiada de carteira em português ou inglês: "1.500" pode ser mil e quinhentas ou uma e meia. Aí a tela pergunta.
const duvida=t=>{const m=/^([1-9]\d{0,2})[.,](\d{3})$/.exec(String(t).replace(/\s/g,""));if(!m)return "";const d=m[2].replace(/0+$/,"");
  return m[0]+" é "+m[1]+m[2]+" ou "+m[1]+(d?","+d+(d.length===3?"0":""):"")+"? Escreva de um desses dois jeitos."};
const lerQtd=t=>duvida(t)?NaN:lerNum(t);
const lerDin=t=>lerNum(String(t).replace(/R\$/gi,""));
const qtdTxt=q=>q.toLocaleString("pt-BR",{maximumFractionDigits:q>=1e3?2:q>=1?4:9});
// quantidade para vender: quem copia o número arredondado que a tela mostra quer dizer tudo
const qtdDe=(t,tem)=>lerNum(t)===lerNum(qtdTxt(tem))&&(!duvida(t)||t.trim()===qtdTxt(tem))?tem:lerQtd(t);
const nomeLimpo=s=>[...String(s||"").replace(/[\p{C}<>,;]/gu,"").trim()].slice(0,24).join("");

// ---------- dados ----------
let OPS=null,opsVelha=false,opsErro="",opsIndo=null,DOLAR=null,COTAS={},cotasEm=0,lidasEm=0,lidasAs="",precoFalhou=false,histAberto=false;
const nuvem=()=>window.ARK_NUVEM;
// Bitcoin e SOL têm preço lido na Solana (o Bitcoin pela versão em token, cbBTC)
const CRIPTOS={Bitcoin:"cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",SOL:"So11111111111111111111111111111111111111112"};
const mintDe=p=>p.mint||(p.mercado==="cripto"&&Object.hasOwn(CRIPTOS,p.ativo)?CRIPTOS[p.ativo]:null);
let conta=0;  // muda quando a sessão acaba: resposta que ainda vinha da conta anterior é descartada
function esquecerCarteira(){conta++;pedido++;if(typeof esquecerPerfil==="function")esquecerPerfil();if(typeof esquecerFic==="function")esquecerFic();OPS=null;OPER=null;ESC=null;operEm=0;operIndo=null;opsVelha=false;opsErro="";opsIndo=null;precosIndo=null;cotasEm=0;try{localStorage.removeItem(PRECOS)}catch(e){}const d=$("janela");if(d.open)d.close();if(["carteira","operador","minha","simulacoes"].includes(ativa)){$("ramo").replaceChildren();$("abas").replaceChildren()}}
function lerOps(){
  if(opsIndo)return opsIndo;
  const de_quem=conta,vai=(async()=>{
    try{
      const l=[];
      for(let de=0;;de+=1000){  // a API devolve até 1.000 por vez
        const r=await nuvem().chamar("carteira?select=id,tipo,mercado,ativo,mint,quantidade,valor_brl,feita_em,criado_utc&order=feita_em,id&limit=1000&offset="+de);
        if(!r.ok)throw 0;
        const p=await r.json();l.push(...p);if(p.length<1000)break;
      }
      if(de_quem===conta){OPS=l;opsVelha=false;opsErro=""}
    }catch(e){if(de_quem===conta){opsVelha=!!OPS;opsErro="A sua carteira não carregou agora. Nada foi perdido."}}
  })().finally(()=>{if(opsIndo===vai)opsIndo=null});
  return opsIndo=vai;
}
// depois de gravar ou apagar: a leitura que já vinha pode ser de antes da mudança
const reler=async()=>{await opsIndo;await lerOps()};
const pega=u=>fetch(u,{referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.json():Promise.reject());
// caixa só de pool em SOL/USDC/USDT, limitado ao lado cotado: pool contra moeda-lixo não infla e lado cotado zerado vale zero
const caixaPool=p=>{const u=p.liquidity?.usd,q=p.liquidity?.quote,k=p.priceUsd/p.priceNative;if(!["So11111111111111111111111111111111111111112","EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v","Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"].includes(p.quoteToken?.address)||!(typeof u==="number"&&u>=0))return null;return q===0?0:q>0&&k>0&&k<Infinity?Math.min(u,2*q*k):u};
const maiorCaixa=(a,b)=>(caixaPool(b)??-1)-(caixaPool(a)??-1)||(b.liquidity?.usd||0)-(a.liquidity?.usd||0);
// a fonte devolve o par principal de cada moeda (conferido em 22/12); se vier mais de um, vale o de maior caixa
// COTAS[m]: preço lido, ou {morta} = sem mercado, confirmado em duas consultas; ausente = não deu para saber, nunca zero.
// Toda tela lê por aqui: o preço vale 10 minutos; o "sem mercado" (null), 2 minutos, e depois precisa ser confirmado de novo
const cotacao=m=>{const c=COTAS[m],idade=c?agoraMs()-c.em:NaN;return idade>-12e4&&idade<(c.morta?12e4:6e5)?c.morta?null:c:undefined};
let leitura=0;const VEZ={};  // duas leituras juntas: só a mais nova de cada moeda pode apagar ou dizer que ela morreu
async function lerMoedas(mints){
  const vez=++leitura,inicio=agoraMs(),ultima=m=>VEZ[m]===vez;mints.forEach(m=>{VEZ[m]=vez});
  const cotar=(l,m)=>{
    const p=l.filter(x=>x.baseToken?.address===m&&+x.priceUsd>0).sort(maiorCaixa)[0];
    if(p)COTAS[m]={usd:+p.priceUsd,caixa:caixaPool(p)??p.liquidity?.usd??null,fora:caixaPool(p)==null&&typeof p.liquidity?.usd==="number"&&nomeLimpo(p.quoteToken?.symbol)||"",nome:nomeLimpo(p.baseToken.symbol),em:agoraMs()};
    return !!p;
  },faltou=[];
  for(let i=0;i<mints.length;i+=30){
    let l;
    try{l=await pega("https://api.dexscreener.com/tokens/v1/solana/"+mints.slice(i,i+30).join(","));if(!Array.isArray(l))throw 0}  // resposta estranha não é "moeda sem mercado"
    catch(e){mints.forEach(m=>{if(COTAS[m]?.morta&&ultima(m))delete COTAS[m]});throw e}  // o zero de antes não vale sem confirmar de novo
    mints.slice(i,i+30).forEach(m=>{if(!cotar(l,m)&&(ultima(m)||COTAS[m]?.em<inicio)){delete COTAS[m];faltou.push(m)}});
  }
  // a lista pode vir incompleta: só a consulta da própria moeda, também sem nenhum par dela, diz que ela não tem mercado
  await Promise.all([...new Set(faltou)].slice(0,60).map(async m=>{  // shortcut: 60 por leitura (a fonte aceita 300 por minuto); com mais moedas mortas que isso, o resto fica sem preço
    try{const l=await pega("https://api.dexscreener.com/token-pairs/v1/solana/"+m);if(Array.isArray(l)&&!cotar(l,m)&&ultima(m)&&!l.some(x=>x.baseToken?.address===m||x.quoteToken?.address===m))COTAS[m]={morta:true,em:agoraMs()}}catch(e){}}));
}
async function lerDolar(){
  if(DOLAR&&Date.now()-DOLAR.em<36e5)return;
  const l=await pega("https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados/ultimos/1?formato=json"),v=+l?.[0]?.valor;
  if(v>0)DOLAR={v,data:String(l[0].data).slice(0,5),em:Date.now()};
}
let precosIndo=null;
// quem pede no meio de uma leitura espera por ela; cotasEm=0 força outra
function lerPrecos(pos){
  if(precosIndo&&cotasEm)return precosIndo;
  if(Date.now()-cotasEm<55e3)return Promise.resolve(false);
  const vai=buscarPrecos(pos).finally(()=>{if(precosIndo===vai)precosIndo=null});return precosIndo=vai;
}
async function buscarPrecos(pos){
  cotasEm=Date.now();
  const mints=pos.filter(p=>p.qtd&&mintDe(p)).map(mintDe);
  const [m]=await Promise.allSettled([mints.length?lerMoedas(mints):0,pos.some(p=>p.qtd&&(emDolar(p.mercado)||mintDe(p)))?lerDolar():0]);
  if(mints.length){
    precoFalhou=m.status!=="fulfilled";
    if(!precoFalhou){lidasEm=Date.now();lidasAs=hora(new Date(agoraMs()).toISOString()).slice(-5)}else if(Date.now()-lidasEm>6e5)COTAS={};
  }
  return true;
}
// hora da última leitura quando ela não vale mais como "agora": a atualização falhou ou passou de 2 minutos
const velha=()=>lidasEm&&(precoFalhou||Date.now()-lidasEm>12e4)?lidasAs:"";
const PRECOS="ark.precos",digitados=()=>{try{const d=JSON.parse(localStorage.getItem(PRECOS));return d&&typeof d==="object"?d:{}}catch(e){return {}}};
// preço de hoje em reais. Moeda que a fonte leu e não tem mercado vale zero: sem isso a perda sumiria do total. Vem de onde houver: DEX Screener (moeda), leitura da ARK (ação) ou o que a pessoa digitou
function precoDe(p){
  if(p.mint){const c=cotacao(p.mint);return c===null?{v:0}:c&&DOLAR?{v:c.usd*DOLAR.v}:null}
  const m=mintDe(p),lido=m&&cotacao(m);if(lido&&DOLAR)return {v:lido.usd*DOLAR.v};  // sem leitura, vale o que a pessoa digitou
  const a=(ramoDe(p.mercado)?.ativos||[]).find(x=>x.simbolo===p.ativo);
  if(typeof a?.preco==="number"&&(p.mercado==="b3"||DOLAR))return {v:p.mercado==="b3"?a.preco:a.preco*DOLAR.v};
  const D=digitados(),d=D[p.chave]||(p.ops||[]).map(o=>D[o.mercado+"|"+o.ativo]).find(Boolean);return d&&d.p>0?{v:d.p,dia:hora(d.ts).slice(0,5)}:null;
}
const valorDe=(p,q=p.qtd)=>{const c=precoDe(p);if(!c)return null;const x=p.mint&&c.v?COTAS[p.mint].caixa:null;return recebe(c.v*q,x==null?null:x*DOLAR.v)};
const cada=v=>v>=1?reais(v):"R$\u00a0"+v.toLocaleString("pt-BR",{minimumSignificantDigits:3,maximumSignificantDigits:3});

// ---------- tela ----------
let escondido=false;try{escondido=localStorage.getItem("ark.esconder")==="1"}catch(e){}
const din=v=>escondido?"R$ ••••":reais(v);
const ganho=(v,p)=>h("span",Math.abs(v)<.005?"sec":v>0?"pos":"neg",escondido?"••••":(v>=.005?"+":v<=-.005?"−":"")+reais(Math.abs(v))+(p==null?"":" ("+(p>0?"+":p<0?"−":"")+(Math.abs(p)*100).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%)"));
const botao=(t,c,f)=>{const b=h("button","btn"+(c?" "+c:""),t);b.type="button";b.onclick=f;return b};
const MERCADOS={b3:"Bolsa brasileira: ação, fundo ou BDR",acoes_eua:"Ação ou fundo dos EUA",memecoins:"Memecoin",cripto:"Bitcoin ou outra cripto",renda_fixa:"Renda fixa: CDB, Tesouro, poupança",outros:"Outro investimento"};
const O_QUE="Ações, fundos, renda fixa, cripto e memecoins";
const emDolar=m=>m==="memecoins"||m==="acoes_eua";

function carteira(){
  const el=$("ramo");el.replaceChildren();el.setAttribute("aria-labelledby","t-carteira");
  el.append(h("h1",null,"Minha carteira"));
  if(!nuvem()){
    const a=h("a",null,"Abrir o site da ARK");a.href="https://ark-market.github.io/#carteira";
    return el.append(h("div","vazio",null,h("b",null,"A carteira fica na sua conta"),h("span",null,"Entre pelo site para ver e anotar. "),a));
  }
  const priv=h("p","fonte","Anote o que comprou e vendeu. Outros usuários não veem; só quem administra a ARK tem acesso técnico ao banco. Os preços vêm da DEX Screener, que recebe quais moedas consultar, nunca os seus valores. A ARK nunca pede a senha nem as palavras secretas da sua carteira.");
  if(OPS?.length)el.append(h("details",null,null,h("summary",null,"Quem vê a sua carteira"),priv));else el.append(priv);
  if(!OPS){
    if(opsErro)return el.append(h("div","vazio",null,h("b",null,opsErro),botao("Tentar de novo","",()=>{opsErro="";tudo()})));
    el.append(h("p","sec","Carregando a sua carteira"));
    return void lerOps().then(()=>{if(ativa==="carteira")tudo()});
  }
  if(opsVelha)el.append(h("p","neg","A lista pode estar desatualizada. Tentando de novo."));
  if(opsVelha)lerOps().then(()=>{if(!opsVelha&&ativa==="carteira"&&!$("janela").open)tudo()});  // o que está na tela pode não ser o que está no banco: relê até conseguir
  const pos=calcular(OPS);
  if(!OPS.length)return el.append(h("div","vazio",null,h("b",null,"Traga o que você já tem"),h("span",null,O_QUE+". Se investe pela bolsa brasileira, a planilha da B3 traz tudo de uma vez."),h("div","acoes",null,botao("Adicionar investimento","sim",()=>anotar()),botao("Importar da B3","",importar))));
  lerPrecos(pos).then(novo=>{if(novo&&ativa==="carteira"&&!$("janela").open)tudo()});
  const t=somar(pos,valorDe),abertas=pos.filter(p=>p.qtd),fechadas=pos.filter(p=>!p.qtd),bloco=(v,txt)=>h("span","tab",null,h("b",null,null,v),txt);
  el.append(h("div","acoes",null,botao("Adicionar investimento","sim",()=>anotar()),botao("Importar da B3","",importar),botao(escondido?"Mostrar valores":"Esconder valores","",()=>{escondido=!escondido;try{localStorage.setItem("ark.esconder",escondido?"1":"0")}catch(e){}tudo()})));
  const as=abertas.some(p=>mintDe(p)&&valorDe(p)!=null)?velha():"";
  const total=pesos(pos,valorDe).total,com=t.abertas-t.semPreco;  // o mesmo total do Início: sem preço de hoje, conta pelo que foi pago
  el.append(h("div","res carteira",null,
    ...(t.abertas&&!com?[bloco(din(t.aberto),"você pagou")]:t.abertas?[bloco(din(total),(as?"valia às "+as:"vale agora")+(t.semPreco?", "+t.semPreco+" pelo valor que você pagou":"")),bloco(din(t.aberto),"você pagou"),...(com?[bloco(ganho(t.naMao,!t.semPreco&&t.custoMedido>0?t.naMao/t.custoMedido:null),(t.semPreco?"no que tem preço de hoje: "+com+" de "+t.abertas:"se vendesse tudo "+(as?"às "+as:"agora")))]:[])]:[]),
    ...(pos.some(p=>p.recebido)?[bloco(ganho(t.realizado),"já realizado nas vendas"),...(t.semPreco||!t.abertas?[]:[bloco(ganho(t.total,t.pct),"resultado de tudo, com as vendas")])]:[])));
  const ruins=pos.filter(p=>p.falta);
  if(ruins.length)el.append(h("p","neg","As vendas de "+ruins.map(p=>p.ativo).join(", ")+" passam do que você anotou como compra. A parte sem compra fica fora do ganho. Falta anotar uma compra ou há uma venda a mais. Se anotou a venda antes da compra, apague a venda e anote de novo."));
  if(abertas.length)el.append(h("h2","sep","O que você tem"),tabela(abertas.sort((a,b)=>(valorDe(b)??b.custo)-(valorDe(a)??a.custo)),false));
  if(DOLAR&&abertas.some(p=>emDolar(p.mercado)))el.append(h("p","nota","Moedas: estimativa do que você receberia vendendo tudo "+(as?"às "+as+", porque o preço não atualizou":"agora")+", sem contar taxas; na venda de verdade pode sair diferente. Ações: último fechamento lido. Dólar de "+DOLAR.data+": "+reais(DOLAR.v)+", do Banco Central."));
  if(fechadas.length)el.append(h("h2","sep","O que você já vendeu"),tabela(fechadas,true));
  const d=h("details","sep",null,h("summary",null,"Todas as anotações ("+OPS.length+")"),h("ul","alertas",null,...[...OPS].reverse().map(linhaOp)),
    h("div","acoes",null,botao("Baixar planilha","",baixar),botao("Apagar tudo","",apagarTudo)));
  d.open=histAberto;d.ontoggle=()=>{histAberto=d.open};el.append(d);
}
function tabela(pos,fim){
  const t=h("table"),hd=h("tr"),tb=h("tbody");
  (fim?[["Ativo",""],["Mercado",""],["",""],["Valores","d"],["Resultado","d"],["",""]]:[["Ativo",""],["Quantidade",""],["Preço médio",""],["Valores","d"],["Resultado","d"],["",""]]).forEach(([x,c])=>hd.append(h("th",c,x)));
  pos.forEach(p=>{
    const c=precoDe(p),v=valorDe(p),queda=p.mint&&v?1-v/(c.v*p.qtd):0;
    const res=fim?ganho(p.realizado,p.baixado>0?p.realizado/p.baixado:null):v==null?h("span","sec","sem preço agora"):ganho(v-p.custo,p.custo>0?v/p.custo-1:null);
    tb.append(h("tr",null,null,h("td",null,null,nomeAtivo(p.ativo,p)),h("td","sec tab",fim?CLASSE[p.mercado]:p.mercado==="renda_fixa"?"":qtdTxt(p.qtd)),h("td","sec tab",fim||p.mercado==="renda_fixa"?"":"a "+(escondido?"R$ ••••":cada(p.custo/p.qtd))),
      h("td","d tab","pagou "+din(fim?p.baixado:p.custo)+(fim?", recebeu "+din(p.recebido):v==null?"":(mintDe(p)&&!c.dia&&velha()?", valia ":", vale ")+din(v))),
      h("td","d tab",null,res,...(!fim&&v&&p.mint&&COTAS[p.mint].fora?[h("small","sec"," mercado em "+COTAS[p.mint].fora+", caixa que a ARK não conta: pode receber menos")]:!fim&&queda>.05?[h("small","sec"," vender tudo derruba o preço em "+pct(queda,0))]:!fim&&v===0?[h("small","sec"," sem mercado agora: conta como zero")]:!fim&&p.mint&&v!=null&&v&&COTAS[p.mint].caixa==null?[h("small","sec"," caixa não informado: pode receber menos")]:c?.dia?[h("small","sec"," preço digitado em "+c.dia)]:[])),
      h("td","d",null,...(fim?[]:[...(!p.mint&&(!c||c.dia)?[botao("Preço de hoje","",()=>digitar(p))]:[]),p.mint?botao("Comprar","",()=>conferir(p.mint)):p.mercado==="renda_fixa"||p.mercado==="outros"?null:botaoCompra({simbolo:p.ativo},p.mercado,"btn"),botao(p.mercado==="renda_fixa"?"Resgatei":"Vendi","",()=>vender(p))].filter(Boolean)))));
  });
  t.append(h("thead",null,null,hd),tb);return h("div","rolar minha",null,t);
}
function linhaOp(o){
  return h("li","op",null,h("span",null,o.mercado==="renda_fixa"?(o.tipo==="compra"?"Aplicou ":"Resgatou ")+din(+o.valor_brl)+(o.tipo==="compra"?" em ":" de ")+o.ativo:(o.tipo==="compra"?"Comprou ":"Vendeu ")+qtdTxt(+o.quantidade)+" "+o.ativo+" por "+din(+o.valor_brl)),h("time",null,semData(o)?"sem data":hora(o.feita_em)),
    botao("Apagar","",async e=>{
      if(!confirm("Apagar esta "+(o.tipo==="compra"?"compra":"venda")+" de "+o.ativo+"? Não dá para desfazer."))return;
      const b=e.target;b.disabled=true;
      if(await manda("carteira?id=eq."+o.id,{method:"DELETE"})){await reler();tudo()}else{b.disabled=false;b.textContent="Não apagou"}
    }));
}
const manda=async(c,op)=>{try{const r=await nuvem().chamar(c,op);if(r.ok||r.status===409)return r.status;const m=await r.text();opsErroMsg=/carteira cheia/.test(m)?"A carteira chegou ao limite de 2.000 anotações.":/limite do dia/.test(m)?"Você chegou ao limite de anotações de hoje. Continue amanhã.":"Não salvou. Tente de novo.";return false}catch(e){opsErroMsg="Sem conexão. Tente de novo.";return false}};
let opsErroMsg="";

// ---------- anotar ----------
const SEM_DATA="2009-01-03T00:00:00.000Z";  // a compra que a pessoa não lembra quando foi vem antes de tudo, para a venda dela caber em qualquer dia
const semData=o=>Date.parse(o.feita_em)===Date.parse(SEM_DATA);
const agoraLocal=()=>{const d=new Date(agoraMs());return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16)};
function campo(txt,el,id){el.id="c-"+id;const l=h("label","campo",null,h("span",null,txt),el);return l}
function entrada(modo,dica){const i=h("input");i.type="text";i.inputMode=modo;i.autocomplete="off";i.spellcheck=false;i.placeholder=dica||"";return i}
function quando(){const i=h("input");i.type="datetime-local";i.value=i.max=agoraLocal();i.required=true;return i}
const mesma=(a,b)=>chaveOp(a)===chaveOp(b)&&a.tipo===b.tipo&&+a.quantidade===b.quantidade&&+a.valor_brl===b.valor_brl&&Date.parse(a.feita_em)===Date.parse(b.feita_em);
// monta o formulário na janela; `montar` devolve a operação pronta ou o texto do que falta
function formulario(titulo,campos,rotulo,montar,previa,salvou){
  const f=h("form","anota"),aviso=h("p","nota"),erro=h("p","neg"),b=h("button","btn sim",rotulo),id=crypto.randomUUID();  // reenviar com o mesmo id não duplica
  aviso.setAttribute("role","status");erro.setAttribute("role","alert");b.type="submit";
  const ver=()=>{erro.textContent="";aviso.textContent=previa()||""};
  f.append(...campos,aviso,erro,b);f.oninput=ver;
  f.onsubmit=async e=>{
    e.preventDefault();if(b.disabled)return;
    const o=montar(),de_quem=conta;
    if(typeof o==="string"){erro.textContent=o;return}
    const outras=(OPS||[]).filter(x=>x.id!==id),p=calcular([...outras,{...o,id}]).find(p=>p.chave===chaveOp(o)),antes=calcular(outras).find(x=>x.chave===p.chave)?.falta||0;
    if(o.tipo==="venda"&&p.falta>antes){erro.textContent="Nessa data você ainda não tinha essa quantidade. Se a data da compra é que está errada, apague a compra em Todas as anotações e anote de novo com “Não lembro a data”.";return}
    b.disabled=true;b.textContent="Salvando";
    const para=x=>{if(!f.isConnected||!$("janela").open)return alert(titulo+": "+x);erro.textContent=x;b.disabled=false;b.textContent=rotulo};
    const foi=await manda("carteira",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({id,...o})}),msg=opsErroMsg;
    await reler();
    const g=OPS?.find(x=>x.id===id);  // a resposta pode se perder depois de gravar: o que vale é o que está no banco
    if(g?!mesma(g,o):!foi||foi===409){
      if(ativa==="carteira")tudo();
      return para(g?"Já estava salvo com outros valores. Feche, apague em Todas as anotações e anote de novo.":foi?"Sem conexão. Tente de novo.":msg);
    }
    if(de_quem===conta)salvou?.();
    cotasEm=0;if(!g&&OPS)OPS.push({id,...o});  // salvou mas não releu: sem isto a pessoa anotaria de novo
    const aberta=f.isConnected;if(aberta)$("janela").close();  // fechou e abriu outra enquanto salvava: não mexe na outra
    if(ativa==="carteira"||ativa==="minha")tudo();else if(aberta)trocarAba("carteira");
  };
  janela(titulo,f);ver();return {f,ver};
}
const LIMITE=1e12,numOk=v=>v>0&&v<LIMITE;
const diaOk=i=>{const t=Date.parse(i.value);return t>1230768e6&&t<=agoraMs()+36e5?new Date(t).toISOString():null};
function anotar(pre={}){
  const merc=h("select"),end=entrada("text","Cole o endereço ou o link"),cod=entrada("text","Código ou nome da empresa"),val=entrada("decimal","Exemplo: 100"),qtd=entrada("decimal","Exemplo: 1500 ou 0,25"),dia=quando();
  Object.entries(MERCADOS).forEach(([k,t])=>{const o=h("option",null,t);o.value=k;merc.append(o)});merc.value=pre.mercado||(pre.mint?"memecoins":"b3");
  // o app da corretora mostra o preço médio de cada; na moeda e na renda fixa a pessoa sabe o total
  const modo=h("select");[["cada","de cada uma"],["todo","ao todo"]].forEach(([k,t])=>{const o=h("option",null,t);o.value=k;modo.append(o)});
  const nomes=h("div","acoes cods"),semDia=h("input");nomes.setAttribute("role","group");nomes.setAttribute("aria-label","Códigos");semDia.type="checkbox";let sim="";
  if(pre.mint)end.value=pre.mint;else if(pre.ativo)cod.value=pre.ativo;
  let mexeu=false,mint=null,lendo=false,exata=null,nomeLido="";
  const cEnd=campo("Endereço da moeda",end,"end"),cCod=campo("Código",cod,"cod"),cModo=campo("Esse valor é",modo,"modo"),cQtd=campo("Quantas você tem?",qtd,"qtd"),fixa=()=>merc.value==="renda_fixa",acao=()=>merc.value==="b3"||merc.value==="acoes_eua",meme=()=>merc.value==="memecoins",cota=()=>mint&&cotacao(mint);
  const quanto=()=>fixa()?lerDin(val.value):exata??lerQtd(qtd.value),  // na renda fixa a quantidade é o valor aplicado: dois depósitos somam certo
    pago=()=>{const v=lerDin(val.value);return !fixa()&&!meme()&&modo.value==="cada"?Math.round(v*quanto()*100)/100:v},unit=()=>{const v=pago(),q=quanto();return numOk(v)&&q>0?v/q:null};
  const quandoLi=()=>{const em=COTAS[mint]?.em;return agoraMs()-em>12e4?"às "+hora(new Date(em).toISOString()).slice(-5):"agora"};  // janela aberta há tempo: o preço já não é de agora
  const sugere=()=>{  // compra de agora: a quantidade sai do preço; a pessoa troca pelo número da carteira dela
    if(mexeu)return;exata=null;if(!meme()){qtd.value="";return}
    const v=lerDin(val.value),c=cota();if(c&&DOLAR&&numOk(v)&&!semDia.checked&&agoraMs()-Date.parse(dia.value)<6e5)exata=v/(c.usd*DOLAR.v);qtd.value=exata?qtdTxt(exata):"";
  };
  const {ver}=formulario("Adicionar investimento",[campo("O que é?",merc,"merc"),cEnd,cCod,nomes,cQtd,campo("Quanto pagou? (R$)",val,"val"),cModo,campo("Quando comprou?",dia,"dia"),h("label","marca",null,semDia,h("span",null,"Não lembro a data"))],"Salvar",()=>{
    const v=pago(),q=quanto(),t=semDia.checked?SEM_DATA:diaOk(dia);
    const m=endereco(end.value);
    if(meme()&&!m)return "Cole o endereço da moeda. É um código com 32 a 44 letras e números.";
    if(meme()&&(m!==mint||lendo)){clearTimeout(espera);busca();return "Buscando a moeda. Salve de novo em instantes."}  // nome e quantidade ainda são da anterior
    const a=meme()?nomeLido||mint===pre.mint&&nomeLimpo(pre.ativo)||mint.slice(0,6):acao()?(lerCodigo(cod.value,merc.value,sim).c||""):(merc.value==="cripto"?nomeCripto(cod.value):cod.value).trim().replace(/[<>\x00-\x1f\x7f]/g,"").slice(0,24);
    if(acao()&&!a){const t0=cod.value,x=lerCodigo(cod.value,merc.value);mostra();setTimeout(()=>{if(cod.value===t0)sim=x.pede||""},700);return x.erro}  // toque duplo não confirma
    if(!a)return "Escreva o nome, como "+(merc.value==="cripto"?"Bitcoin":"CDB do Inter")+".";
    if(!fixa()&&!(q>0&&q<1e18))return duvida(qtd.value)||"Escreva quantas moedas ou ações recebeu.";
    if(!numOk(v))return "Escreva quanto pagou, em reais.";
    if(!t)return "Confira o dia e a hora da compra.";
    return {tipo:"compra",mercado:merc.value,ativo:a,...(meme()?{mint}:{}),quantidade:q,valor_brl:v,feita_em:t};
  },()=>{
    if(meme()&&mint&&!lendo&&COTAS[mint]&&cota()===undefined)setTimeout(lePreco);  // venceu com a janela aberta
    sugere();const c=cota(),u=unit(),q=quanto();if(c)nomeLido=c.nome;
    return [meme()&&mint?(lendo?"Buscando a moeda.":c?c.nome+" ("+mint.slice(0,4)+"…"+mint.slice(-4)+")"+(DOLAR?", "+cada(c.usd*DOLAR.v)+" cada "+quandoLi()+".":"."):(c===null?"Sem negociação agora.":"O preço não carregou.")+" Dá para anotar mesmo assim."):"",
      u&&!fixa()?qtdTxt(q)+" a "+cada(u)+" cada: "+reais(pago())+" ao todo."+(!mexeu&&meme()?" Calculei pelo preço "+(quandoLi()==="agora"?"de agora":"das "+quandoLi().slice(3))+": se a sua carteira mostra outro número, troque.":""):exata==null&&!fixa()?duvida(qtd.value):""].filter(Boolean).join(" ");
  });
  const troca=()=>{
    cEnd.hidden=!meme();cCod.hidden=meme();cQtd.hidden=fixa();cModo.hidden=meme()||fixa();modo.value=acao()?"cada":"todo";
    cCod.firstChild.textContent=acao()?"Código":"Nome";cod.placeholder={b3:"Código ou nome, como PETR4",acoes_eua:"Código ou nome, como AAPL",cripto:"Exemplo: Bitcoin",renda_fixa:"Exemplo: CDB do Inter"}[merc.value]||"Exemplo: Consórcio";
    mostra();
  };
  // digitou o nome: toca no código certo
  const mostra=()=>{const t=cod.value.trim(),x=acao()&&t.length>1?lerCodigo(t,merc.value):{l:[]};
    if(merc.value==="cripto"&&!t){nomes.replaceChildren(...["Bitcoin","Ethereum","SOL"].map(c=>botao(c,"",()=>{cod.value=c;mostra();ver();qtd.focus()})));nomes.hidden=false;return}
    nomes.replaceChildren(...x.l.map(c=>botao(c+tipoCod(c),"",()=>{cod.value=c;mostra();ver();qtd.focus()})));nomes.hidden=!x.l.length};
  cod.oninput=()=>{sim="";mostra()};semDia.onchange=()=>{dia.disabled=semDia.checked;ver()};
  lerEmpresas().then(()=>{if(cod.isConnected)troca()});
  const busca=async()=>{
    const m=endereco(end.value)||null;if(m===mint&&m)return;mint=m;nomeLido="";lendo=false;ver();if(m)await lePreco();
  };
  const lePreco=async()=>{
    const m=mint;if(!m||lendo===m)return;lendo=m;delete COTAS[m];ver();await Promise.allSettled([lerMoedas([m]),lerDolar()]);if(mint===m){lendo=false;ver()}
  };
  let espera;end.oninput=()=>{clearTimeout(espera);espera=setTimeout(busca,400)};merc.onchange=()=>{troca();ver()};modo.onchange=ver;qtd.oninput=()=>{mexeu=true;exata=null};
  troca();if(pre.mint)busca();
}
function vender(p){
  const qtd=entrada("decimal","Exemplo: 1500 ou 0,25"),val=entrada("decimal","Exemplo: 100"),dia=quando(),fixa=p.mercado==="renda_fixa",zerou=h("input"),ficou=entrada("decimal","Exemplo: 1200");zerou.type="checkbox";let exata=null;
  const parte=(t,k)=>botao(t,"",()=>{exata=p.qtd*k;qtd.value=qtdTxt(exata);ver()}),sobra=()=>ficou.value.trim()?lerDin(ficou.value):null,tirou=()=>zerou.checked||sobra()===0,resto=()=>fixa&&!tirou()?sobra()??NaN:NaN,q=()=>fixa?tirou()?p.qtd:resto()>0?p.qtd*lerDin(val.value)/(lerDin(val.value)+resto()):Math.min(p.qtd,lerDin(val.value)/(precoDe(p)?.v||p.custo/p.qtd)):exata??qtdDe(qtd.value,p.qtd);
  qtd.oninput=()=>{exata=null};
  const {ver}=formulario((fixa?"Resgatei ":"Vendi ")+p.ativo,[...(fixa?[]:[h("p","sec","Você tem "+qtdTxt(p.qtd)+"."),campo("Quantas vendeu?",qtd,"qtd"),h("div","acoes",null,parte("Tudo",1),parte("Metade",.5))]),campo(fixa?"Quanto caiu na conta? (R$)":"Quanto recebeu ao todo, já sem as taxas? (R$)",val,"val"),...(fixa?[h("label","marca",null,zerou,h("span",null,"Tirei tudo")),campo("Quanto ainda ficou lá? (R$, se souber)",ficou,"ficou")]:[]),campo("Quando?",dia,"dia")],fixa?"Salvar resgate":"Salvar venda",()=>{
    const v=lerDin(val.value),t=diaOk(dia);
    if(!fixa&&!(q()>0))return duvida(qtd.value)||"Escreva quantas vendeu.";
    if(fixa&&!zerou.checked&&sobra()!=null&&!(sobra()>=0))return "Escreva só o número do que ainda ficou lá, como 1200.";
    if(fixa&&!(q()>0))return "Escreva quanto recebeu, em reais.";
    if(!(v>=0&&v<LIMITE)||!val.value.trim())return "Escreva quanto recebeu, em reais. Se perdeu tudo, escreva 0.";
    if(!t)return "Confira o dia e a hora da venda.";
    if(fixa&&!tirou()&&!(resto()>0)&&q()>=p.qtd*(1-1e-9))return "Isso já cobre tudo o que você aplicou. Ainda ficou dinheiro lá? Escreva quanto, ou marque Tirei tudo.";
    return {tipo:"venda",mercado:p.mercado,ativo:p.ativo,...(p.mint?{mint:p.mint}:{}),quantidade:q(),valor_brl:v,feita_em:t};
  },()=>{
    const n=q(),v=lerDin(val.value),c=precoDe(p),t=diaOk(dia);
    if(!(n>0)||!t)return duvida(qtd.value);
    const la=calcular(p.ops.filter(o=>Date.parse(o.feita_em)<=Date.parse(t)))[0],tinha=la?.qtd||0;  // o que tinha e quanto custava no dia da venda
    if(n>tinha*(1+1e-9))return "Nessa data você tinha "+(fixa?reais(tinha)+" aplicados":qtdTxt(tinha))+".";
    const custo=la.custo*n/tinha;
    if(val.value.trim()&&v>=0){const g=v-custo;return "Pagou "+reais(custo)+" por essa parte: "+(Math.abs(g)<.005?"saiu no zero a zero.":(g>0?"ganho de ":"perda de ")+reais(Math.abs(g))+".")}
    return c?.v&&!fixa?"Pelo preço "+(c.dia?"que você digitou em "+c.dia:mintDe(p)&&velha()?"das "+velha():"de agora")+" você receberia perto de "+reais(valorDe(p,n))+", sem contar taxas.":"";
  },()=>{  // o que saiu mais o que ficou é quanto valia hoje
    if(resto()>0&&agoraMs()-Date.parse(diaOk(dia))<864e5)try{localStorage.setItem(PRECOS,JSON.stringify({...digitados(),[p.chave]:{p:(lerDin(val.value)+resto())/p.qtd,ts:new Date(agoraMs()).toISOString()}}))}catch(e){}
  });
}
function digitar(p){
  const i=entrada("decimal","Exemplo: 38,50"),f=h("form","anota"),erro=h("p","neg"),b=h("button","btn sim","Salvar preço");b.type="submit";erro.setAttribute("role","alert");
  f.append(campo(p.mercado==="renda_fixa"?"Quanto vale hoje? (R$)":"Quanto vale uma "+p.ativo+" hoje? (R$)",i,"preco"),erro,b);
  f.onsubmit=e=>{e.preventDefault();const v=lerDin(i.value);if(!numOk(v)){erro.textContent="Escreva o preço em reais.";return}
    try{localStorage.setItem(PRECOS,JSON.stringify({...digitados(),[p.chave]:{p:p.mercado==="renda_fixa"?v/p.qtd:v,ts:new Date(agoraMs()).toISOString()}}))}catch(e){}$("janela").close();tudo()};
  janela("Preço de hoje",f);
}

// ---------- acompanhar até 3 moedas (só neste aparelho) ----------
const SEGUE="ark.segue",MAX_SEGUE=3;
const lerSegue=()=>{try{const l=JSON.parse(localStorage.getItem(SEGUE));return Array.isArray(l)?l.filter(x=>x&&B58.test(x.mint||"")).slice(0,MAX_SEGUE):[]}catch(e){return []}};
const gravarSegue=l=>{try{localStorage.setItem(SEGUE,JSON.stringify(l));return true}catch(e){return false}};
// visita nova = mais de 30 minutos sem ler: a leitura anterior vira a base da comparação
const lida=(x,n)=>({...x,base:!x.ult?n:n.ts-x.ult.ts>18e5?x.ult:x.base||x.ult,ult:n});
function mudanca(x){  // [cor, texto]
  const a=x.base,b=x.ult;if(!b)return ["sec","ainda sem leitura"];
  if(b.fora)return ["neg","sem mercado agora: pode não haver como vender"];
  if(!a||a.ts===b.ts)return ["sec","acompanhando desde "+hora(new Date(b.ts).toISOString())+": volte depois para ver o que mudou"];
  const usd=v=>"US$ "+Math.round(v).toLocaleString("pt-BR"),l=[],k=a.caixa>0&&b.caixa!=null?b.caixa/a.caixa-1:0,p=a.usd>0&&b.usd>0?b.usd/a.usd-1:0;
  if(a.fora)l.push("voltou a ter mercado");
  if(Math.abs(k)>=.05)l.push("caixa "+(k<0?"caiu":"subiu")+" de "+usd(a.caixa)+" para "+usd(b.caixa));
  if(a.caixa>0&&b.caixa==null)l.push("a ARK não consegue mais contar o caixa");
  if(Math.abs(p)>=.01)l.push("preço "+(p<0?"caiu ":"subiu ")+pct(Math.abs(p),0));
  const pouco=b.caixa!=null&&b.caixa<CAIXA;  // sem mudança não quer dizer que está bem
  return [pouco||k<=-.05||p<=-.01||a.caixa>0&&b.caixa==null?"neg":l.length?"pos":"sec","desde "+hora(new Date(a.ts).toISOString())+": "+(l.join("; ")||"quase nada mudou")+(pouco?". "+usd(b.caixa)+" no caixa, abaixo do que a ARK pede":"")];
}
// soma todos os mercados, como a conferência: olhar só o maior daria "caixa caiu" quando o dinheiro muda de um para outro
function lerTodos(m,r){
  const l=r.filter(p=>p.baseToken?.address===m&&+p.priceUsd>0),cx=l.map(caixaPool).filter(v=>typeof v==="number");
  if(!l.length)return {ts:agoraMs(),fora:true};
  return {ts:agoraMs(),usd:+l.sort(maiorCaixa)[0].priceUsd,caixa:cx.length?cx.reduce((s,v)=>s+v,0):null};
}
let segueEm=0,segueFalhou=false,segueIndo=null;
const lerSeguidas=()=>segueIndo||(segueIndo=buscarSeguidas().finally(()=>{segueIndo=null}));  // a tela pode ser refeita no meio: as duas esperam a mesma resposta
async function buscarSeguidas(){
  const l=lerSegue();if(!l.length||document.hidden||Date.now()-segueEm<55e3)return false;  // aba escondida não conta como visita
  segueEm=Date.now();
  const lidas={};
  await Promise.all(l.map(({mint:m})=>pega("https://api.dexscreener.com/token-pairs/v1/solana/"+m).then(r=>{if(Array.isArray(r))lidas[m]=lerTodos(m,r)}).catch(()=>{})));
  segueFalhou=l.some(x=>!lidas[x.mint]);
  // relê o aparelho: outra aba pode ter mudado a lista enquanto a resposta vinha
  gravarSegue(lerSegue().map(x=>lidas[x.mint]?lida(x,lidas[x.mint]):x));
  return true;
}
function seguidas(){
  const l=lerSegue();if(!l.length)return null;
  const s=h("section","sep",null,h("h2",null,"Moedas que você acompanha"),h("ul","alertas",null,...l.map(x=>{const [c,t]=mudanca(x),ver=h("button","lk",nomeLimpo(x.nome)||x.mint.slice(0,6)),fora=h("button","lk","Parar");
    ver.type=fora.type="button";ver.onclick=()=>conferir(x.mint);fora.ariaLabel="Parar de acompanhar "+(nomeLimpo(x.nome)||x.mint.slice(0,6));fora.onclick=()=>{gravarSegue(lerSegue().filter(y=>y.mint!==x.mint));tudo()};
    return h("li","segue",null,ver,fora,h("span",c,t))})),
    h("p","nota",(segueFalhou?"Não atualizou agora. ":"")+"A lista fica neste aparelho. Preço e caixa: DEX Screener."));
  lerSeguidas().then(novo=>{if(novo&&s.isConnected){const n=seguidas();n?s.replaceWith(n):s.remove()}});
  return s;
}
function botaoSeguir(mint,nome){
  const tem=()=>lerSegue().some(x=>x.mint===mint),txt=()=>tem()?"Parar de acompanhar":"Acompanhar";
  const b=botao(txt(),"",()=>{
    const l=lerSegue();
    if(tem())gravarSegue(l.filter(x=>x.mint!==mint));
    else if(l.length>=MAX_SEGUE){b.textContent="Você já acompanha "+MAX_SEGUE;return}
    else if(!gravarSegue([...l,{mint,nome:nomeLimpo(nome)}])){b.textContent="Falhou ao salvar";return}
    segueEm=0;b.textContent=txt();if(ativa==="memecoins")tudo();
  });
  return b;
}

// ---------- levar embora ou apagar ----------
// célula que começa com = + - @ viraria fórmula ao abrir na planilha
const celula=v=>{v=String(v??"");if(/^[=+\-@\t]/.test(v))v="'"+v;return /[;,"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const planilha=ops=>["Data;Tipo;Mercado;Ativo;Endereço;Quantidade;Valor em reais",...ops.map(o=>[semData(o)?"sem data":new Date(o.feita_em).toLocaleString("pt-BR"),o.tipo,MERCADOS[o.mercado],o.ativo,o.mint,String(o.quantidade).replace(".",","),String(o.valor_brl).replace(".",",")].map(celula).join(";"))].join("\r\n");
function baixar(){
  const a=h("a"),u=URL.createObjectURL(new Blob(["\ufeff"+planilha(OPS)],{type:"text/csv"}));
  a.href=u;a.download="minha-carteira-ark.csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1e4);
}
async function apagarTudo(e){
  if(!confirm("Apagar as "+OPS.length+" anotações da sua carteira? Não dá para desfazer. Se quiser guardar, baixe a planilha antes."))return;
  const b=e.target;b.disabled=true;
  if(await manda("carteira?id=not.is.null",{method:"DELETE"})){try{localStorage.removeItem(PRECOS)}catch(e){}await reler();tudo()}else{b.disabled=false;b.textContent="Não apagou"}
}
