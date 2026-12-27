// Perfil da pessoa (DEC-077): perguntas, enquadramento por regra escrita e o que olhar na carteira dela.
// Tudo é conta sobre o que a própria pessoa respondeu e anotou. Os limites são dela: a ARK só avisa quando passam. Nunca diz o que comprar ou vender.
const PERGUNTAS={
  exp:["Você já investe?",[["nunca","Ainda não"],["pouco","Comecei há menos de 2 anos"],["sim","Há mais de 2 anos"]]],
  reserva:["Se ficasse sem renda hoje, por quanto tempo se manteria?",[["nao","Menos de 1 mês"],["parte","De 1 a 6 meses"],["sim","Mais de 6 meses"]]],
  prazo:["Quando vai precisar deste dinheiro?",[["curto","Em menos de 1 ano"],["medio","Entre 1 e 5 anos"],["longo","Daqui a mais de 5 anos"]]],
  queda:["Seu investimento caiu 20% em um mês. O que você faz?",[["vende","Vendo tudo"],["espera","Espero"],["compra","Compro mais"]]],
  perda:["Quanto aceita perder em um ano para tentar ganhar mais?",[["nada","Quase nada"],["parte","Até 20%"],["muito","Mais de 20%"]]],
  aporte:["Quanto separa para investir por mês?",[["0","Nada por enquanto"],["500","Até R$ 500"],["2000","De R$ 500 a R$ 2 mil"],["mais","Mais de R$ 2 mil"]]]};
// risco: teto de memecoins e cripto juntas; maior: teto de um investimento só, em % do total. É o ponto de partida (Hipótese); a pessoa muda
const TIPOS={
  conservador:{n:"Conservador",r:"Proteger o que você já tem vem antes de ganhar mais.",risco:2,maior:20},
  moderado:{n:"Moderado",r:"Você aceita algum sobe e desce para o dinheiro crescer.",risco:5,maior:25},
  arrojado:{n:"Arrojado",r:"Você aguenta quedas grandes em troca da chance de ganhar mais.",risco:15,maior:35}};
const CLASSE={b3:"Bolsa brasileira",acoes_eua:"Ações dos EUA",memecoins:"Memecoins",cripto:"Cripto",renda_fixa:"Renda fixa",outros:"Outros"};
// o enquadramento e o motivo; falta de reserva e prazo curto mandam mais que a coragem. null enquanto faltar resposta
function enquadrar(p){
  const v=k=>PERGUNTAS[k][1].findIndex(([x])=>x===p[k]);
  if(["exp","reserva","prazo","queda","perda"].some(k=>v(k)<0))return null;
  const s=v("exp")+v("prazo")+v("queda")+v("perda"),ordem=["conservador","moderado","arrojado"],base=s<=2?0:s<=5?1:2;
  const tetos=[[p.reserva==="nao",0,"você ainda não tem dinheiro guardado para um aperto"],[p.prazo==="curto",0,"você vai precisar do dinheiro em menos de 1 ano"],[p.queda==="vende",1,"você venderia tudo em uma queda"],[p.exp==="nunca",1,"você está começando"]].filter(t=>t[0]&&t[1]<base);
  const teto=Math.min(base,...tetos.map(t=>t[1])),lista=l=>l.length>1?l.slice(0,-1).join(", ")+" e "+l.at(-1):l[0];
  const porque=tetos.length?lista(tetos.filter(t=>t[1]===teto).map(t=>t[2])):lista([{curto:"vai usar o dinheiro logo",medio:"pode esperar alguns anos",longo:"pode esperar mais de 5 anos"}[p.prazo],{vende:"venderia em uma queda",espera:"esperaria uma queda passar",compra:"compraria mais em uma queda"}[p.queda],{nada:"não quer perder quase nada",parte:"aceita perder até 20% em um ano",muito:"aceita perder mais de 20% em um ano"}[p.perda]]);
  return {k:ordem[teto],...TIPOS[ordem[teto]],porque:"Porque "+porque+"."};
}
const limites=(p,q)=>({risco:p.lim?.risco??q?.risco??null,maior:p.lim?.maior??q?.maior??null});
// fundo com o mercado inteiro dentro: o teto de um investimento só não vale para ele (DEC-082)
const AMPLO=(c,m)=>m==="b3"?c==="IVVB11"||c==="BOVA11":m==="acoes_eua"&&c==="SPY";  // com o mercado: memecoin pode se chamar SPY
const pc=v=>v<.01?"menos de 1%":Math.round(v*100)+"%";
// cada posição aberta com o peso dela. Sem preço de hoje, pesa pelo que foi pago
function pesos(pos,vale){
  const l=pos.filter(p=>p.qtd).map(p=>{const v=vale(p);return {p,v:v??p.custo,estimado:v==null}}),t=l.reduce((s,x)=>s+x.v,0);
  return {total:t,l:l.map(x=>({...x,w:t>0?x.v/t:0})).sort((a,b)=>b.v-a.v)};
}
function porClasse(l){const m=new Map();l.forEach(x=>m.set(x.p.mercado,(m.get(x.p.mercado)||0)+x.w));return [...m].sort((a,b)=>b[1]-a[1])}
const ARRISCADO=k=>k==="memecoins"||k==="cripto";
// [cor, frase]: o que está fora do que a pessoa definiu e o que os balanços dizem das empresas que ela tem
function achados(p,q,pos,vale,empresaDe){
  const {l}=pesos(pos,vale),out=[],lim=limites(p,q);if(!l.length)return out;
  const soma=f=>l.filter(x=>f(x.p.mercado)).reduce((s,x)=>s+x.w,0),risco=soma(ARRISCADO),oscila=soma(k=>k!=="renda_fixa"&&k!=="outros");
  if(lim.risco!=null&&risco>lim.risco/100+.005)out.push(["neg","Memecoins e cripto são "+pc(risco)+" do que você tem. O limite do seu perfil é "+lim.risco+"%."]);
  if(p.prazo==="curto"&&oscila>.3)out.push(["neg","Você disse que vai usar este dinheiro em menos de 1 ano, e "+pc(oscila)+" está em ações e moedas, que podem cair de um dia para o outro."]);
  if(p.reserva==="nao"&&oscila>0)out.push(["neg","Você disse que se manteria menos de 1 mês sem renda. Se precisar vender às pressas, pode ser justo na queda."]);
  if(l.length>1&&lim.maior!=null)l.filter(x=>x.w>lim.maior/100+.005&&x.p.mercado!=="renda_fixa"&&!AMPLO(x.p.ativo,x.p.mercado)).forEach(x=>out.push(["neg",x.p.ativo+" sozinho é "+pc(x.w)+" do que você tem. O limite do seu perfil para um investimento só é "+lim.maior+"%."]));
  const setor=new Map();
  l.forEach(x=>{
    const e=!x.p.mint&&empresaDe(x.p);if(!e)return;
    if(e.s)setor.set(e.s,[...(setor.get(e.s)||[]),x]);
    const u=e.parcial||e.ano,nome=x.p.ativo,mais=risco60(e)?" Empresas dos EUA assim chegaram a cair 20% ou mais em 3 meses em 22 de cada 100 vezes; as outras, em 10. Metade dessa diferença é de ações que já balançavam mais.":"";
    if(u?.luc<0)out.push(["neg",nome+" teve "+lucroTxt(u.luc,e).toLowerCase().replace(/r\$/g,"R$").replace(/us\$/g,"US$")+" nas contas até "+diaBr(u.fim)+"."+mais]);
    else if(u?.luc>0&&u.luc0>0&&u.luc<u.luc0*.7)out.push(["neg","O lucro de "+nome+" caiu "+pc(1-u.luc/u.luc0)+" nas contas até "+diaBr(u.fim)+"."]);
    if(u?.pl<0&&!recompra(e))out.push(["neg",nome+" deve mais do que tem, nas contas até "+diaBr(u.fim)+"."]);
  });
  setor.forEach((v,s)=>{const w=v.reduce((t,x)=>t+x.w,0);if(v.length>1&&w>.5)out.push(["neg",pc(w)+" do que você tem está em um setor só: "+s+"."])});
  const sem=l.filter(x=>x.estimado&&!x.p.mint);
  if(sem.length)out.push(["sec",(sem.length>1?sem.length+" investimentos estão":sem[0].p.ativo+" está")+" pelo valor que você pagou. Ponha o preço de hoje na aba Carteira para a conta ficar certa."]);
  return out;
}
// quanto dinheiro novo ainda cabe até o limite da própria pessoa: (já tem + x) / (total + x) = limite
const cabe=(tem,total,lim)=>lim>=100?null:Math.max(0,(lim/100*total-tem)/(1-lim/100));
// antes de uma compra: [cor, frase] com quanto a pessoa já tem disso, contra o limite dela; null se não há o que dizer
function jaTem(p,q,pos,vale,mercado,ativo,mint){
  const {l,total}=pesos(pos,vale),lim=limites(p,q);if(!l.length)return null;if(AMPLO(ativo,mercado))lim.maior=null;
  const falta=(tem,k)=>{const c=cabe(tem,total,k);return c>=1?" Até ele cabem "+reais(Math.floor(c))+"."+(l.some(x=>x.estimado)?" A conta usa o valor pago onde falta o preço de hoje.":""):""};
  const r=l.filter(x=>ARRISCADO(x.p.mercado)).reduce((s,x)=>s+x.w,0),x=l.find(x=>x.p.mercado===mercado&&(mint?x.p.mint===mint:x.p.ativo===ativo));  // símbolo de moeda se repete; o endereço não
  if(ARRISCADO(mercado)&&lim.risco!=null)return [r>=lim.risco/100?"neg":"sec","Memecoins e cripto já são "+(r?pc(r):"0%")+" do que você tem. O limite do seu perfil é "+lim.risco+"%."+falta(r*total,lim.risco)];
  if(!x)return null;
  return [lim.maior!=null&&x.w>=lim.maior/100?"neg":"sec","Você já tem "+ativo+": "+pc(x.w)+" da sua carteira"+(lim.maior!=null?", e o seu limite para um investimento só é "+lim.maior+"%":"")+"."+(lim.maior!=null?falta(x.v,lim.maior):"")];
}

// ---------- telas ----------
const PASSOS=[["Você",["exp","reserva","aporte"]],["Risco",["prazo","queda","perda"]],["O que procura",["objetivo"]],["Onde investe",["corretoras"]],["Setores",["setores"]]];
let rascunho=null;  // fechou no meio: o que já respondeu continua marcado
function editarPerfil(passos=PASSOS.slice(0,2)){
  const p=lerPerfil(),r=rascunho||(rascunho={...p,corretoras:[...p.corretoras],setores:[...p.setores]});let n=0;
  const grupo=(t,...x)=>h("fieldset","perfil",null,h("legend",null,t),...x);
  const op=(tipo,k,v,t,det)=>{const i=h("input"),l=Array.isArray(r[k]);i.type=tipo;i.name=k;i.value=v;i.checked=l?r[k].includes(v):r[k]===v;
    i.onchange=()=>{if(l)r[k]=i.checked?[...r[k],v]:r[k].filter(x=>x!==v);else r[k]=v};return h("label",null,null,i,h("span",null,null,t,...(det?[h("small","sec",det)]:[])))};
  const campos=k=>k==="objetivo"?grupo("O que você procura em uma empresa?",...Object.entries(OBJETIVO).map(([v,[t,d]])=>op("radio",k,v,t,d)))
    :k==="corretoras"?grupo("Em quais você tem conta? O botão Comprar abre essas primeiro",...Object.entries(CORRETORAS).map(([v,[t]])=>op("checkbox",k,v,t)))
    :k==="setores"?grupo("Em quais setores você trabalha ou entende? Até 10",...setoresTodos().map(s=>op("checkbox",k,s,s)))
    :grupo(PERGUNTAS[k][0],...PERGUNTAS[k][1].map(([v,t])=>op("radio",k,v,t)));
  const tela=()=>{
    const [t,ks]=passos[n],fim=n===passos.length-1,f=h("form"),ok=h("button","btn sim",fim?"Salvar":"Próximo"),volta=botao("Voltar","",()=>{n--;tela()});volta.hidden=!n;
    ok.type="submit";f.append(h("p","nota",(n+1)+" de "+passos.length+" · outros usuários não veem"),...ks.map(campos),h("nav",null,null,volta,ok));
    f.onsubmit=ev=>{ev.preventDefault();
      const falta=ks.filter(k=>PERGUNTAS[k]&&!r[k]);if(falta.length){f.querySelector("[name="+falta[0]+"]").focus();ok.textContent="Falta responder";return}
      if(!fim){n++;return tela()}
      ok.disabled=true;ok.textContent="Salvando";
      const so=Object.fromEntries(passos.flatMap(x=>x[1]).map(k=>[k,r[k]]));  // só o que foi perguntado agora: resposta largada no meio não vai junto
      mudarPerfil(q=>{const antes=enquadrar(q)?.k;Object.assign(q,so);if(enquadrar(q)?.k!==antes)delete q.lim}).then(()=>{if(perfilErro){ok.disabled=false;ok.textContent=perfilErro}else{rascunho=null;verPerfil()}})};
    janela(t,f);
  };tela();
}
function verPerfil(){
  const p=lerPerfil(),q=enquadrar(p);if(!q)return $("janela").close();
  const lim=limites(p,q),f=h("form","anota"),risco=entrada("numeric"),maior=entrada("numeric"),erro=h("p","neg"),b=h("button","btn sim","Salvar limites");
  risco.value=lim.risco;maior.value=lim.maior;b.type="submit";erro.setAttribute("role","alert");
  f.append(campo("Memecoins e cripto, no máximo (% do que você tem)",risco,"risco"),campo("Um investimento sozinho, no máximo (%)",maior,"maior"),erro,h("div","acoes",null,b,botao("Refazer as perguntas","",()=>editarPerfil())));
  f.onsubmit=e=>{e.preventDefault();const a=+risco.value,c=+maior.value;if(!(Number.isInteger(a)&&a>=0&&a<=100&&Number.isInteger(c)&&c>=1&&c<=100)){erro.textContent="Escreva números inteiros de 0 a 100.";return}
    b.disabled=true;mudarPerfil(x=>{if(a===q.risco&&c===q.maior)delete x.lim;else x.lim={risco:a,maior:c}}).then(()=>{if(perfilErro){erro.textContent=perfilErro;b.disabled=false}else $("janela").close()})};
  janela("Seu perfil: "+q.n,h("p",null,q.r),h("p","nota",q.porque),h("h3",null,"Os seus limites"),h("p",null,"A ARK avisa quando a sua carteira passar deles. Começam no valor do seu perfil; mude como quiser."),f,
    h("h3",null,"O que você procura"),h("p",null,p.objetivo||p.setores.length||p.corretoras.length?"Objetivo, corretoras e setores já respondidos.":"Diga o seu objetivo, as suas corretoras e os setores que conhece. A ARK separa as empresas que passam nesse filtro."),botao(p.objetivo?"Mudar":"Responder","",()=>editarPerfil(PASSOS.slice(2))));
}
