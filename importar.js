// Importar da B3 (DEC-077): lê, no aparelho, a planilha "Negociação" da Área do Investidor e anota cada compra e venda na carteira da pessoa.
// O arquivo não sai do aparelho; só as anotações vão para a conta dela. Usa manda, lerOps, OPS, janela, botao e h dos outros arquivos.

// ---------- planilha ----------
// .xlsx é um zip de XML: o navegador já sabe descomprimir (DecompressionStream), sem biblioteca
async function abrirZip(buf){
  const d=new DataView(buf),u=new Uint8Array(buf);let i=buf.byteLength-22;
  while(i>=0&&d.getUint32(i,true)!==0x06054b50)i--;
  if(i<0)throw new Error("não é uma planilha");
  const out={};let cabe=5e7,p=d.getUint32(i+16,true);
  for(let n=d.getUint16(i+10,true);n--;){
    const metodo=d.getUint16(p+10,true),tam=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),local=d.getUint32(p+42,true),nome=new TextDecoder().decode(u.subarray(p+46,p+46+nl));
    p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true);
    if(!/^xl\/(sharedStrings|worksheets\/sheet1)\.xml$/.test(nome)||Object.hasOwn(out,nome))continue;
    const ini=local+30+d.getUint16(local+26,true)+d.getUint16(local+28,true),b=u.subarray(ini,ini+tam);
    // o tamanho escrito no zip pode mentir: conta o que sai e para no teto
    const s=new Blob([b]).stream(),l=(metodo===0?s:s.pipeThrough(new DecompressionStream("deflate-raw"))).getReader(),dec=new TextDecoder();let txt="";
    for(;;){const {done,value}=await l.read();if(done)break;cabe-=value.length;if(cabe<0){l.cancel();throw new Error("planilha grande demais")}txt+=dec.decode(value,{stream:true})}
    out[nome]=txt+dec.decode();
  }
  return out;
}
async function linhasXlsx(buf){
  const z=await abrirZip(buf),xml=t=>new DOMParser().parseFromString(t,"text/xml"),txt=e=>[...e.getElementsByTagName("t")].map(x=>x.textContent).join("");
  const s=z["xl/sharedStrings.xml"]?[...xml(z["xl/sharedStrings.xml"]).getElementsByTagName("si")].map(txt):[],f=z["xl/worksheets/sheet1.xml"];
  if(!f)throw new Error("não é uma planilha");
  const col=r=>[...r.replace(/\d/g,"")].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
  return [...xml(f).getElementsByTagName("row")].map(l=>{const o=[];let n=0;
    [...l.getElementsByTagName("c")].forEach(c=>{const k=c.getAttribute("r")?col(c.getAttribute("r")):n,t=c.getAttribute("t"),v=c.getElementsByTagName("v")[0]?.textContent??"";n=k+1;if(k<60)o[k]=t==="s"?s[+v]??"":t==="inlineStr"?txt(c):v});
    return Array.from(o,x=>x??"")});
}
// número da planilha: 1234.5, ou "R$ 1.234,50" quando a célula é texto
const numero=t=>{t=String(t).replace(/[R$\s\u00a0]/g,"");return +(t.includes(",")?t.replace(/\./g,"").replace(",","."):t)};
function diaB3(t){  // 26/12/2026 ou número de série do Excel; meio-dia em UTC cai no mesmo dia no Brasil
  const m=/^(\d\d)\/(\d\d)\/(\d{4})/.exec(t),d=m?new Date(Date.UTC(+m[3],m[2]-1,+m[1],15)):/^\d{5}(\.\d+)?$/.test(t)?new Date(Date.UTC(1899,11,30+Math.floor(+t),15)):null;
  return d&&!isNaN(d)&&(!m||d.getUTCDate()===+m[1])?d.toISOString():null;
}
const semAc=t=>String(t).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
// {ops, fora} ou {erro}. Só compra e venda à vista; opção, termo e linha que não fecha ficam de fora e são contadas
function lerNegocios(l){
  const c=l.findIndex(r=>r.some(x=>/^codigo de negociacao$/.test(semAc(x)))&&r.some(x=>/^tipo de movimentacao$/.test(semAc(x))));
  if(c<0)return {erro:l.some(r=>r.some(x=>/preco de fechamento|escriturador/.test(semAc(x))))?"Esse é o arquivo de Posição, que não diz quanto você pagou. Baixe o de Negociação.":"Não reconheci as colunas. Baixe na B3 o arquivo de Negociação."};
  const k=n=>l[c].findIndex(x=>semAc(x).startsWith(n)),K={d:k("data do negocio"),t:k("tipo de mov"),m:k("mercado"),i:k("instituicao"),a:k("codigo de neg"),q:k("quantidade"),p:k("preco"),v:k("valor")};
  if(Object.entries(K).some(([n,x])=>x<0&&n!=="i"&&n!=="m"))return {erro:"Falta uma coluna no arquivo. Baixe de novo na B3, em Negociação."};
  const ops=[],vistas=new Map();let fora=0;
  for(const r of l.slice(c+1)){
    if(!r[K.a])continue;
    const t=semAc(r[K.t]),a=String(r[K.a]).trim().toUpperCase().replace(/^([A-Z][A-Z0-9]{3}\d{1,2})F$/,"$1"),q=numero(r[K.q]),v=numero(r[K.v]),preco=numero(r[K.p]),fecha=Math.abs(q*preco-v)<=Math.max(.02,v*.01),d=diaB3(String(r[K.d]).trim()),vista=K.m<0||/vista|fracionario/.test(semAc(r[K.m]));
    if(!/^(compra|venda)$/.test(t)||!/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(a)||!(q>0&&q<1e12)||!(v>0&&v<1e12)||!fecha||!d||d<"2009-01-02"||Date.parse(d)>Date.now()+864e5||!vista){fora++;continue}
    const o={tipo:t,mercado:"b3",ativo:a,quantidade:q,valor_brl:Math.round(v*100)/100,feita_em:d},s=JSON.stringify([o,K.i<0?"":r[K.i]]),n=(vistas.get(s)||0)+1;
    vistas.set(s,n);ops.push({...o,chave:s+n});  // duas compras iguais no mesmo dia são duas
  }
  return {ops,fora};
}
// o mesmo negócio da mesma pessoa tem sempre o mesmo id: importar de novo não duplica
async function idDe(quem,chave){
  const b=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ark-b3|"+quem+"|"+chave))).slice(0,16);b[6]=b[6]&15|80;b[8]=b[8]&63|128;
  const x=[...b].map(v=>v.toString(16).padStart(2,"0")).join("");return x.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5");
}

// ---------- tela ----------
function importar(){
  const i=h("input"),st=h("p","nota"),erro=h("p","neg"),corpo=h("div"),b3=h("a",null,"Área do Investidor da B3");
  i.type="file";i.accept=".xlsx";st.setAttribute("role","status");erro.setAttribute("role","alert");b3.href="https://www.investidor.b3.com.br/";b3.target="_blank";b3.rel="noopener noreferrer";
  i.onchange=async()=>{
    const a=i.files[0];erro.textContent=st.textContent="";corpo.replaceChildren();if(!a)return;
    if(a.size>1e7){erro.textContent="Arquivo grande demais. Baixe um período menor.";return}
    let r;try{r=lerNegocios(await linhasXlsx(await a.arrayBuffer()))}catch(e){r={erro:"Não consegui abrir o arquivo. Use o .xlsx que a B3 baixa, sem mudar nada."}}
    if(r.erro){erro.textContent=r.erro;return}
    if(!r.ops.length){erro.textContent="Nenhuma compra ou venda à vista nesse arquivo.";return}
    const quem=nuvem().quem(),tem=new Set((OPS||[]).map(o=>o.id)),l=[];
    for(const {chave,...o} of r.ops)l.push({id:await idDe(quem,chave),...o});
    const novas=l.filter(o=>!tem.has(o.id)),pos=calcular(l).filter(p=>p.qtd);
    st.textContent=l.length+(l.length>1?" negócios":" negócio")+" no arquivo"+(l.length>novas.length?", "+(l.length-novas.length)+" já estavam na carteira":"")+(r.fora?". "+r.fora+" de fora: opções, termo ou linha que não fecha":"")+".";
    const go=botao(novas.length?"Adicionar "+novas.length:"Nada novo para adicionar","sim",async()=>{
      go.disabled=i.disabled=true;let n=0,msg="";
      for(const o of novas.sort((x,y)=>x.feita_em<y.feita_em?-1:1)){  // o banco aceita uma por vez
        if(!st.isConnected||nuvem()?.quem()!==quem)break;
        if(!await manda("carteira",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(o)})){msg=opsErroMsg;break}
        n++;go.textContent="Adicionando "+n+" de "+novas.length;
      }
      if(nuvem()?.quem()!==quem)return;
      cotasEm=0;await reler();
      if(msg&&!st.isConnected)return janela("Importação incompleta",h("p",null,msg+" Entraram "+n+" de "+novas.length+"."),h("div","acoes",null,botao("Continuar","sim",importar)));
      if(msg){erro.textContent=msg+" Entraram "+n+" de "+novas.length+". Escolha o arquivo de novo para continuar de onde parou.";i.disabled=false;i.value="";go.remove();return}
      if(n<novas.length)return janela("Importação incompleta",h("p",null,"Entraram "+n+" de "+novas.length+". Escolha o arquivo de novo para continuar; o que já entrou não repete."),h("div","acoes",null,botao("Continuar","sim",importar)));
      if(st.isConnected)$("janela").close();trocarAba("carteira");if(ativa==="carteira")tudo();
    });
    go.disabled=!novas.length;
    const doArquivo=new Set(l.map(o=>o.id)),mao=[...new Set((OPS||[]).filter(o=>o.mercado==="b3"&&!doArquivo.has(o.id)&&novas.some(n=>n.ativo===o.ativo)).map(o=>o.ativo))];
    corpo.replaceChildren(...(pos.length?[h("h3",null,"O que você tem, pelo arquivo"),h("ul","alertas",null,...pos.slice(0,8).map(p=>h("li",null,p.ativo+": "+qtdTxt(p.qtd)+", preço médio "+cada(p.custo/p.qtd)))),...(pos.length>8?[h("p","nota","E mais "+(pos.length-8)+".")]:[])]:[]),...(mao.length?[h("p","neg","A carteira já tem anotação de "+mao.slice(0,6).join(", ")+" fora deste arquivo. Se for a mesma compra, apague a antiga para não contar duas vezes.")]:[]),h("div","acoes",null,go));
  };
  janela("Importar da B3",h("ol","passos",null,h("li",null,null,"Entre na ",b3,"."),h("li",null,"Abra Extratos, depois Negociação, e escolha o período todo."),h("li",null,"Baixe em Excel e escolha o arquivo aqui.")),campo("Arquivo da B3",i,"b3"),st,erro,corpo,
    h("p","nota","O arquivo é lido no seu aparelho. Só as compras e vendas vão para a sua conta."));
}
