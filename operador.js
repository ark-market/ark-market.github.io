// Operador fictício (DEC-067): US$ 1.000 de mentira com preço de verdade. Só a conta do dono recebe a linha (RLS);
// para as outras a leitura volta vazia e a aba não existe. Usa h, $, pct, hora, agoraMs, tudo, ativa e nuvem.
let OPER=null,operEm=0,ESC=null,operIndo=null;  // ESC: a Escolha da ARK das outras contas (linha 3 de estado)
const dolar=v=>v==null?"—":(v<0?"−":"")+"US$ "+Math.abs(v).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const comSinal=v=>h("span",v>0?"pos":v<0?"neg":"",(v>0?"+":"")+dolar(v));
const lerOperador=()=>{if(operIndo)return operIndo;const vai=buscarOperador().finally(()=>{if(operIndo===vai)operIndo=null});return operIndo=vai};
async function buscarOperador(){
  if(!nuvem()||window.LOGIN||Date.now()-operEm<55e3)return;
  operEm=Date.now();const de_quem=conta;
  try{
    const r=await nuvem().chamar("operador?select=conteudo,atualizado_utc");if(!r.ok)return;
    const l=await r.json(),novo=l[0]?{...l[0].conteudo,lido:l[0].atualizado_utc}:null;
    const q=novo?null:await nuvem().chamar("estado?id=eq.3&select=conteudo"),esc=q?.ok?(await q.json())[0]?.conteudo||null:q?ESC:null;  // falha passageira não apaga a seção
    if(de_quem!==conta||JSON.stringify([novo,esc])===JSON.stringify([OPER,ESC]))return;
    const aberto=$("janela").open||document.activeElement?.closest(".painel");OPER=novo;ESC=esc;if(aberto)desenhado="";else tudo();
  }catch(e){}  // sem rede: fica o que já estava na tela, com a hora dele
}
const SAIDAS={stop:"limite de perda",alvo:"alvo de ganho",prazo:"fim do prazo",piloto:"decisão do piloto",sumiu:"sem mercado",incerta:"preço sem confirmação, valeu o último"};
function linhaDiario(e){
  const nome=e.simbolo||(e.ativo||"").slice(0,6),q=h("span","sec tab",hora(e.ts)+" ");
  if(e.tipo==="venda")return h("li",null,null,q,"Vendeu "+nome+": ",comSinal(e.lucro),h("span","sec"," · "+(SAIDAS[e.saida]||e.saida)+(e.motivo?" · "+e.motivo:"")));
  if(e.tipo==="compra")return h("li",null,null,q,"Comprou "+dolar(e.usd)+" de "+nome,h("span","sec"," · "+e.estrategia+" · "+e.motivo));
  if(e.tipo==="recusa")return h("li",null,null,q,"Ordem recusada"+(nome?" em "+nome:""),h("span","sec"," · "+e.motivo));
  if(e.tipo==="nada")return h("li",null,null,q,"Preferiu não operar",h("span","sec"," · "+e.motivo));
  return null;  // a ordem aparece pela compra, venda ou recusa que ela gerou
}
function curva(pts,ini){
  const NS="http://www.w3.org/2000/svg",s=document.createElementNS(NS,"svg"),p=document.createElementNS(NS,"polyline"),b=document.createElementNS(NS,"line");
  const y=pts.map(x=>x[1]),lo=Math.min(ini,...y),hi=Math.max(ini,...y),am=Math.max(hi-lo,ini*.01),Y=v=>(94-(v-lo)/am*88).toFixed(1),t0=Date.parse(pts[0][0]),dt=Date.parse(pts.at(-1)[0])-t0||1;
  s.setAttribute("viewBox","0 0 600 100");s.setAttribute("preserveAspectRatio","none");s.setAttribute("role","img");s.setAttribute("aria-label","Patrimônio de "+dolar(y[0])+" a "+dolar(y.at(-1)));
  [["x1",0],["x2",600],["y1",Y(ini)],["y2",Y(ini)],["stroke","var(--linha)"],["stroke-dasharray","4 4"],["vector-effect","non-scaling-stroke"]].forEach(a=>b.setAttribute(...a));
  p.setAttribute("points",pts.map(x=>((Date.parse(x[0])-t0)/dt*600).toFixed(1)+","+Y(x[1])).join(" "));
  [["fill","none"],["stroke",y.at(-1)>=ini?"var(--verde)":"var(--carm)"],["stroke-width",2],["vector-effect","non-scaling-stroke"]].forEach(a=>p.setAttribute(...a));
  s.append(b,p);return h("div","linha curva",null,s,h("p","nota","Tracejado: os "+dolar(ini)+" do começo."));
}
// Escolha da ARK (DEC-081). As frases vêm de escolha.py, só para quem tem acesso: este arquivo é público e não pode trazer a recomendação
function escolhaArk(curta){
  const e=OPER?.escolha||ESC;if(!e)return null;
  const s=h("section","sep",null,h("h2",null,"Escolha da ARK"));
  if(e.erro)return s.append(h("p","sec","A leitura de hoje falhou. A ARK tenta de novo em 5 minutos.")),s;
  // a escolha é a mesma para todos; quem disse que não pode esperar vê isso no lugar da etiqueta (DEC-082)
  const p=lerPerfil(),nao=p.prazo==="curto"?"Você disse que vai usar o dinheiro em menos de 1 ano: esta escolha não serve para ele.":p.prazo==="medio"?"Você disse que vai usar o dinheiro antes do prazo desta escolha: ela só serve para o que puder ficar parado até o fim.":p.reserva==="nao"?"Você disse que se manteria menos de 1 mês sem renda. Se precisar vender às pressas, pode ser justo na queda.":"";
  s.append(h("p","fim",null,...(nao?[]:[chip("COMPRAR")," "]),e.titulo),...(nao?[h("p","neg",nao)]:[]),h("p",null,e.resumo));
  if(curta)return s.append(h("div","acoes",null,botao("Ver motivos, cenários e cada ação","",()=>{const x=escolhaArk();x.firstChild.remove();janela("Escolha da ARK",x)}))),s;
  s.append(h("div","acoes",null,botaoCompra({simbolo:e.simbolo},"acoes_eua",nao?"btn":"btn sim compra")),
    ...e.blocos.map(([q,x])=>q==="ul"?h("ul","alertas",null,...x.map(([n,t])=>h("li",null,null,h("b",null,n+": "),t))):h(q==="h3"?"h3":"p",q==="sec"?q:null,x)));
  e.leituras.forEach(l=>{
    const k="escolha-"+l.ativo,d=h("details",null,null,h("summary",null,l.titulo));
    d.open=abertos.has(k);d.ontoggle=()=>d.open?abertos.add(k):abertos.delete(k);
    d.append(h("ul","alertas",null,...l.fatos.map(([q,x])=>h("li",null,null,h("span","fato "+q,x))),
      ...l.noticias.map(n=>h("li",null,n.texto,...(n.assunto?[h("span","sec"," "+n.assunto[0].toUpperCase()+n.assunto.slice(1)+": "+n.mexe+".")]:[]),h("time",null,hora(n.ts),...(n.url&&n.fonte?[" · ",fora_(n.fonte,n.url)]:[])))),
      ...(l.noticias.length||!l.sem_noticia?[]:[h("li","sec",l.sem_noticia)])),botao("Ver a empresa","",()=>fichaDe(l.ativo,"acoes_eua")));
    s.append(d);
  });
  return s.append(h("p","nota",e.nota)),s;
}
function operador(){
  const el=$("ramo"),o=OPER;el.replaceChildren();el.setAttribute("aria-labelledby","t-operador");
  const hoje=o.dias.at(-1),bloco=(v,t)=>h("span","tab",null,h("b",null,null,v),t),min=o.marcado?(agoraMs()-Date.parse(o.marcado))/6e4:0;
  el.append(h("h1",null,"Operador"),h("p","fonte","Conta GOD, só você vê. Dinheiro fictício, preço de verdade e custo descontado."+(o.marcado?" Valores de "+hora(o.marcado)+".":"")));
  if(min>30)el.append(h("p","neg","O notebook não atualiza há "+(min>120?Math.round(min/60)+" h":Math.round(min)+" min")+". As vendas automáticas estão paradas."));
  if(!o.cadeia_ok)el.append(h("p","neg","O registro foi alterado por fora. Estes números não valem até conferir."));
  el.append(h("div","res",null,bloco(dolar(o.patrimonio),"patrimônio"),bloco(comSinal(o.lucro),"desde o começo"),bloco(comSinal(hoje?hoje.resultado:0),hoje?"no dia "+hoje.dia.slice(8)+"/"+hoje.dia.slice(5,7):"hoje"),
    bloco(comSinal(o.media_dia),"média por dia, meta "+dolar(o.meta_dia).replace(",00","")),...(o.vendas?[bloco(o.ganhou+" de "+o.vendas,"vendas com lucro")]:[])));
  if(o.curva.length>1)el.append(curva(o.curva,o.inicio_usd));
  el.append(h("h2","sep","Aberto agora"));
  if(!o.posicoes.length)el.append(h("p","sec","Nada comprado. "+dolar(o.livre)+" livres."));
  else el.append(h("ul","alertas",null,...o.posicoes.map(p=>h("li",null,null,h("b",null,p.simbolo+" "),"pagou "+dolar(p.usd)+(p.valor==null?"":", vale "+dolar(p.valor)+" "),...(p.valor==null?[]:[comSinal(p.valor-p.usd)]),p.sem_preco_desde?h("span","neg"," · sem preço confiável desde "+hora(p.sem_preco_desde)):"",
    h("span","sec"," · vende com "+pct(-p.stop,0)+", +"+pct(p.alvo,0)+" ou em "+hora(p.vence)+" · "+p.motivo)))),h("p","sec",dolar(o.livre)+" livres."));
  const es=Object.entries(o.estrategias);
  if(es.length)el.append(h("h2","sep","Resultado por estratégia"),h("ul","alertas",null,...es.sort((a,b)=>b[1].lucro-a[1].lucro).map(([n,s])=>h("li",null,null,h("b",null,n+" "),comSinal(s.lucro),h("span","sec"," · "+s.ganhou+" de "+s.operacoes+" com lucro"+(s.operacoes<30?", ainda pouco para provar":""))))));
  const d=o.diario.map(linhaDiario).filter(Boolean);
  el.append(h("h2","sep","Diário"),d.length?h("ul","alertas",null,...d):h("p","sec","A primeira decisão aparece aqui."));
  if(o.oficina.length)el.append(h("h2","sep","Oficina"),h("p","nota","Defeitos da ARK que o piloto encontrou operando."),h("ul","alertas",null,...o.oficina.map(x=>h("li",null,null,h("span","sec tab",hora(x.ts)+" "),x.texto))));
}
