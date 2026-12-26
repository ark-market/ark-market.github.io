// Modo nuvem: só age fora de localhost (GitHub Pages). Login com e-mail e senha (Supabase Auth) e leitura do
// estado publicado pelo notebook. A chave abaixo é a publicável (pública por desenho); o acesso real é decidido
// pela RLS da tabela `estado`: quem está em `membros` lê a linha 1 (completa); quem criou a própria conta, a 2 (aberta).
// Sem innerHTML e sem supabase-js.
(function(){
const h=location.hostname;
if(!h||h==="localhost"||h==="127.0.0.1"||h==="[::1]")return;
document.getElementById("tecnico")?.remove();  // o painel técnico só existe no app local
const API="https://ktspzitkgozcuchciqkw.supabase.co",KEY="sb_publishable_wV3laK9ux3zYY_14AYxP0A_oTQhi6vB",CH="ark_sessao";
const cab=t=>Object.assign({apikey:KEY,"Content-Type":"application/json"},t?{Authorization:"Bearer "+t}:{});
const sessao=()=>{try{return JSON.parse(localStorage.getItem(CH))}catch(e){return null}};
// sessão que acaba leva junto a carteira da memória: quem entrar depois no mesmo aparelho não vê a de antes
const guardar=s=>{if(s)return localStorage.setItem(CH,JSON.stringify(s));localStorage.removeItem(CH);localStorage.removeItem("ark.precos");if(typeof esquecerCarteira==="function")esquecerCarteira()};
// divulgação (DEC-066): soma "abriu" e "conferiu" uma vez por visita, com o canal do link (?de=grupo1). Não vai conta, aparelho nem moeda
const canal=new URLSearchParams(location.search).get("de")||(/^#moeda=/.test(location.hash)?"link":"direto");
window.contar=ev=>{try{
  const c=sessionStorage.getItem("ark.canal")||canal,k="ark.conta."+ev;sessionStorage.setItem("ark.canal",c);  // vale o canal da chegada, mesmo depois de recarregar
  if(c==="teste"||sessionStorage.getItem(k))return;sessionStorage.setItem(k,"1");
  fetch(API+"/rest/v1/rpc/contar",{method:"POST",headers:cab(),keepalive:true,body:JSON.stringify({p_evento:ev,p_origem:c})}).catch(()=>{});
}catch(e){}};
// a volta do e-mail de cadastro ou de senha não é visita nova
if(document.getElementById("janela")&&!/access_token|error_description/.test(location.hash))window.contar("abriu");
// saiu ou entrou com outra conta em outra aba: esta recarrega, senão mostraria a carteira de um e gravaria na do outro
const dono=v=>{try{return JSON.parse(v).u}catch(e){}};
addEventListener("storage",e=>{if(e.key===null||e.key===CH&&(!e.newValue||dono(e.oldValue)!==dono(e.newValue)))location.reload()});

// volta do e-mail de "esqueci a senha": o Supabase devolve o token no hash; sai da barra antes de o app usar o hash como aba
const volta=new URLSearchParams(location.hash.slice(1));
const recuperar=volta.get("type")==="recovery"?volta.get("access_token"):null;
if(volta.has("access_token")||volta.has("error_description"))history.replaceState(null,"",location.pathname);

const css=(el,s)=>{el.style.cssText=s;return el};
const el=(tag,s,txt)=>{const e=css(document.createElement(tag),s);if(txt)e.textContent=txt;return e};
// Mesmo sistema visual do app: noite, cromo, aço, cantos retos, Saira, escala 4/8/12/16/24/32 e a marca do cabeçalho.
// a cena (scripts/cena_arca.py) fica à direita do formulário no computador e acima dele no celular; o painel técnico também usa esta tela, por isso o estilo mora aqui
const tela=el("div","position:fixed;inset:0;z-index:9999;color:#e6e8eb;font:16px/1.5 Saira,system-ui,sans-serif;display:flex;flex-direction:column;justify-content:safe center;overflow:auto;text-align:left");tela.className="entrada";
const estilo=el("style","",`.entrada{align-items:flex-start;gap:24px;padding:32px max(32px,calc(50vw - 540px));background:linear-gradient(90deg,#0b0d11 26%,rgba(11,13,17,.86) 40%,transparent 66%),url(marca/arca-larga.jpg) 92% 50%/cover no-repeat #0b0d11}
.entrada input::placeholder{color:#8b929d;opacity:1}.entrada button{transition:background-color .2s,border-color .2s,color .2s}.entrada button:hover{border-color:#a3aab4!important}.entrada :focus-visible{outline:2px solid #e6e8eb;outline-offset:2px}
@media (max-width:760px),(max-width:1000px) and (orientation:portrait){.entrada{align-items:center;justify-content:flex-start!important;gap:20px;padding:236px 24px 32px;background:linear-gradient(rgba(11,13,17,0) 176px,#0b0d11 268px) local,url(marca/arca-alta.jpg) 50% -36px/max(100%,380px) auto no-repeat local #0b0d11}.entrada img{display:none}}
@media (min-width:761px) and (max-width:1000px) and (orientation:portrait){.entrada{padding-top:300px;background:linear-gradient(rgba(11,13,17,0) 220px,#0b0d11 290px) local,url(marca/arca-faixa.jpg) 78% 0/auto 290px no-repeat local #0b0d11}}`);
const titulo=el("div","width:min(360px,100%);display:flex;align-items:center;gap:12px;line-height:1.1");
const logo=el("img","width:52px;height:52px");logo.src="marca/ark-simbolo.svg";logo.alt="";
const nome=el("div","");
nome.append(el("b","display:block;font-size:28px;font-weight:700;letter-spacing:.14em;font-variation-settings:'wdth' 118","ARK"),
  el("small","display:block;margin-top:4px;font-size:11px;letter-spacing:.32em;text-transform:uppercase;color:#a3aab4","Market Intelligence"));
titulo.append(logo,nome);
const caixa=el("div","display:flex;flex-direction:column;gap:12px;width:min(360px,100%)");
const msg=el("p","margin:0;color:#a3aab4;font-size:14px;min-height:1.5em;text-align:center");
const form=el("form","display:flex;flex-direction:column;gap:12px;width:100%");
const email=el("input","font:inherit;color:inherit;background:#1e222a;border:1px solid #444c59;border-radius:0;padding:0 12px;height:48px;outline-offset:2px");
email.type="email";email.required=true;email.placeholder="seu e-mail";email.autocomplete="email";email.setAttribute("aria-label","E-mail");
const senha=el("input",email.style.cssText);
senha.type="password";senha.required=true;senha.placeholder="senha";senha.autocomplete="current-password";senha.setAttribute("aria-label","Senha");
const entrar=el("button","font:inherit;font-weight:600;letter-spacing:.04em;color:#000;background:#e6e8eb;border:0;border-radius:0;height:48px;margin-top:4px;cursor:pointer","Entrar");
entrar.type="submit";
const oque=el("p","margin:0;color:#e6e8eb;font-size:18px;max-width:360px","Acompanha memecoins, ações dos EUA e da B3 e mostra o que deu certo e o que deu errado.");
const esqueci=el("button","font:inherit;font-size:14px;color:#a3aab4;background:none;border:0;min-height:44px;cursor:pointer;text-decoration:underline;text-underline-offset:3px","Esqueci a senha");
esqueci.type="button";
const trocar=el("button","font:inherit;font-weight:600;color:#e6e8eb;background:none;border:1px solid #444c59;border-radius:0;height:48px;cursor:pointer","Criar conta");
trocar.type="button";
const uso=el("p","margin:0;color:#a3aab4;font-size:14px;text-align:center","O e-mail serve só para o seu acesso.");
let criando=false;
function modo(c){criando=c;msg.textContent="";
  entrar.textContent=c?"Criar conta":"Entrar";trocar.textContent=c?"Já tenho conta":"Criar conta";
  senha.placeholder=c?"senha: 8 ou mais, com letra e número":"senha";senha.autocomplete=c?"new-password":"current-password";
  if(c)senha.minLength=8;else senha.removeAttribute("minlength");
  esqueci.style.display=c?"none":"";uso.style.display=c?"":"none"}
trocar.onclick=()=>{modo(!criando);email.focus()};
form.append(email,senha,entrar,trocar,uso,esqueci);modo(false);caixa.append(form,msg);tela.append(estilo,titulo,oque,caixa);
// quem ainda não tem conta confere uma moeda daqui mesmo; no painel, que não tem a janela do resultado, não aparece
const provar=el("form","display:flex;gap:8px;width:min(360px,100%);flex-wrap:wrap"),rot=el("label","flex:1 0 100%;font-size:18px;font-weight:600;line-height:1.3","Recebeu uma moeda de alguém? Confira sem conta"),moeda=el("input",email.style.cssText+";flex:1;min-width:0"),ir=el("button",entrar.style.cssText+";margin:0;padding:0 16px","Conferir");
moeda.id="moeda-aberta";rot.htmlFor=moeda.id;moeda.placeholder="endereço ou link";moeda.autocomplete="off";moeda.spellcheck=false;ir.type="submit";
provar.onsubmit=e=>{e.preventDefault();conferir(moeda.value)};provar.append(rot,moeda,ir);
if(document.getElementById("janela")&&!recuperar){caixa.before(provar);entrar.style.cssText+=";color:#e6e8eb;background:none;border:1px solid #a3aab4"}  // é o que a primeira visita quer fazer
if(recuperar){email.remove();email.required=false;esqueci.remove();trocar.remove();uso.remove();senha.placeholder="nova senha: 8 ou mais, com letra e número";senha.autocomplete="new-password";senha.minLength=8;senha.setAttribute("aria-label","Nova senha");entrar.textContent="Salvar senha"}

esqueci.onclick=async()=>{
  if(!email.value||!email.checkValidity()){msg.textContent="Escreva o seu e-mail acima.";email.focus();return}
  esqueci.disabled=true;
  try{
    const r=await fetch(API+"/auth/v1/recover?redirect_to="+encodeURIComponent(location.origin+location.pathname),{method:"POST",headers:cab(),body:JSON.stringify({email:email.value.trim()})});
    // resposta neutra, inclusive no 429: não revela quem tem conta
    msg.textContent=r.status>=500?"Não foi possível enviar agora.":"Se o e-mail tiver conta, enviamos um link. Não chegou? Fale com quem indicou a ARK para você.";
  }catch(e){msg.textContent="Sem conexão. Tente de novo."}
  esqueci.disabled=false;
};
// Sair e o aviso de dado velho moram no cabeçalho da página (.saude no app, .barra no painel); fixo no canto só se não houver cabeçalho
const topo=document.querySelector("header .saude,header.barra");  // no painel, .saude também é a lista de saúde
const sair=el("button","font:inherit;font-size:inherit;color:#a3aab4;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;text-underline-offset:3px;display:none","Sair");
sair.onclick=async()=>{
  const s=sessao();sair.disabled=true;
  guardar(null);localStorage.removeItem("ark.segue");localStorage.removeItem("ark.moeda");localStorage.removeItem("ark.perfil");  // só aqui: sessão vencida não apaga a lista do dono
  // encerra a sessão também no servidor (só a deste aparelho); sem rede, sai do mesmo jeito
  if(s?.t)try{
    const signal=AbortSignal.timeout(3000),fim=t=>fetch(API+"/auth/v1/logout?scope=local",{method:"POST",headers:cab(t),signal}),r=await fim(s.t);
    if(r.status===401||r.status===403){  // token vencido não encerra nada: troca por um novo, sem guardar, só para sair
      const n=await fetch(API+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:cab(),body:JSON.stringify({refresh_token:s.r}),signal});
      if(n.ok)await fim((await n.json()).access_token);
    }
  }catch(e){}
  location.reload()};
if(topo&&topo.classList.contains("barra"))sair.style.cssText+=";font-size:12px;padding:0 16px;border-left:1px solid #2a2f38;text-decoration:none";
else if(!topo)sair.style.cssText+=";position:fixed;right:16px;bottom:16px;z-index:9998;font-size:12px";
document.body.append(tela);(topo||document.body).append(sair);

function mostrar(texto,comForm){window.LOGIN=!!comForm;window.CARREGANDO=!comForm;msg.textContent=texto||"";form.style.display=comForm?"flex":"none";provar.style.display=comForm?"flex":"none";tela.style.display="flex";if(comForm&&typeof abrirLink==="function")abrirLink();sair.style.display=comForm?"none":"";fundo(!!comForm)}
// com o login aberto, teclado e leitor de tela ficam nele, não no app que está atrás
function fundo(preso){document.querySelectorAll("body>header,body>main").forEach(e=>{e.inert=preso})}

form.onsubmit=async ev=>{
  ev.preventDefault();entrar.disabled=true;msg.textContent="";
  if(recuperar){
    try{
      const r=await fetch(API+"/auth/v1/user",{method:"PUT",headers:cab(recuperar),body:JSON.stringify({password:senha.value})});
      if(r.ok){guardar(null);location.reload();return}
      msg.textContent="Senha não salva. Use 8 ou mais caracteres, com letra e número, ou peça um link novo.";
    }catch(e){msg.textContent="Sem conexão. Tente de novo."}
    entrar.disabled=false;return;
  }
  if(criando){
    try{
      const r=await fetch(API+"/auth/v1/signup?redirect_to="+encodeURIComponent(location.origin+location.pathname),{method:"POST",headers:cab(),body:JSON.stringify({email:email.value.trim(),password:senha.value})});
      const j=await r.json().catch(()=>({}));
      if(r.ok&&j.access_token){guardar({t:j.access_token,r:j.refresh_token,u:j.user?.id});senha.value="";try{localStorage.removeItem("ark.guia")}catch(e){}  // conta nova vê o guia mesmo em aparelho já usado
        mostrar("Carregando…",false);carregar()}
      else if(r.ok){senha.value="";modo(false);msg.textContent="Conta criada. Confirme pelo link que enviamos ao seu e-mail e depois entre."}
      else msg.textContent=r.status===429?"Muitas tentativas. Espere um minuto.":j.error_code==="signup_disabled"?"O cadastro está fechado no momento."
        :j.error_code==="weak_password"?"Senha fraca. Use 8 ou mais caracteres, com letra e número.":"Não foi possível criar a conta. Se você já tem uma, entre.";
    }catch(e){msg.textContent="Sem conexão. Tente de novo."}
    entrar.disabled=false;return;
  }
  try{
    const r=await fetch(API+"/auth/v1/token?grant_type=password",{method:"POST",headers:cab(),body:JSON.stringify({email:email.value.trim(),password:senha.value})});
    if(r.ok){const j=await r.json();guardar({t:j.access_token,r:j.refresh_token,u:j.user?.id});senha.value="";mostrar("Carregando…",false);carregar()}
    else msg.textContent="E-mail ou senha incorretos.";  // não ecoa a resposta
  }catch(e){msg.textContent="Sem conexão. Tente de novo."}
  entrar.disabled=false;
};

let renovando=null;  // o refresh token vale uma vez: a tela e a carteira esperam a mesma renovação
const renovar=s=>renovando||(renovando=trocarToken(s).finally(()=>{renovando=null}));
async function trocarToken(s){
  if(!s||!s.r)return false;
  try{
    const r=await fetch(API+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:cab(),body:JSON.stringify({refresh_token:s.r})});
    const j=await r.json().catch(()=>({}));  // antes da conferência: entre ela e o guardar não pode haver espera
    if(sessao()?.r!==s.r)return !!sessao()&&sessao().u===s.u;  // saiu, trocou de conta ou outra aba já renovou: a resposta atrasada não manda
    if(!r.ok||!j.access_token)return false;
    guardar({t:j.access_token,r:j.refresh_token,u:j.user?.id});return true;
  }catch(e){return false}
}

// a carteira chama o banco por aqui e nunca vê o token; quem decide o que cada conta lê e grava é a RLS
window.ARK_NUVEM={quem(){return sessao()?.u},criar(){modo(true);email.focus()},async chamar(caminho,op={}){
  const vai=()=>fetch(API+"/rest/v1/"+caminho,{...op,headers:{...cab(sessao()?.t),...op.headers}});
  const r=await vai();
  return r.status===401&&await renovar(sessao())?vai():r;
}};

const nota=el("div",topo?"align-self:center;padding:0 16px;font-size:12px;color:#a3aab4":"position:fixed;left:16px;bottom:16px;z-index:9998;font-size:12px;color:#a3aab4");
nota.hidden=true;(topo||document.body).insertBefore(nota,topo?sair:null);
function avisar(t){window.AVISO=t||"";const q=document.getElementById("s-quando");  // index: onde o app já avisa dado velho
  if(q){q.textContent=t||q.textContent;t=""}
  nota.textContent=t||"";nota.hidden=!t}

let ocupado=false;  // o refresh token rotaciona: duas recargas ao mesmo tempo invalidariam uma à outra
async function carregar(jaRenovou){
  if(ocupado&&!jaRenovou)return;
  ocupado=true;
  try{await buscar(jaRenovou)}finally{ocupado=false}
}
// o app pede só o que desenha; o painel pede o estado inteiro
let inteiro=!!(topo&&topo.classList.contains("barra"));
const PARTES="atualizado_utc,publico:conteudo->publico,versao:conteudo->versao,gerado_utc:conteudo->gerado_utc,ramos:conteudo->ramos,radar:conteudo->radar,noticias:conteudo->noticias,estado:conteudo->scanner->estado";
const montar=l=>inteiro?l.conteudo:{publico:l.publico===true,versao:l.versao,gerado_utc:l.gerado_utc,ramos:l.ramos,radar:l.radar,noticias:l.noticias||[],scanner:{estado:l.estado}};
async function buscar(jaRenovou){
  const s=sessao();
  if(!s||!s.t){if(form.style.display==="none")mostrar(null,true);return}  // não apaga a mensagem de quem já está no formulário
  let r;
  try{r=await fetch(API+"/rest/v1/estado?order=id&limit=1&select="+(inteiro?"conteudo,atualizado_utc":PARTES),{headers:cab(s.t)})}
  catch(e){avisar("Dados desatualizados: nuvem sem resposta");return}
  if(r.status===400&&!inteiro){inteiro=true;return buscar(jaRenovou)}  // recorte recusado: volta ao estado inteiro, não trava a tela
  if(r.status===401){
    if(!jaRenovou&&await renovar(s))return buscar(true);
    guardar(null);mostrar(null,true);return;
  }
  if(!r.ok){avisar("Dados desatualizados: nuvem sem resposta");return}
  const l=await r.json();
  if(!l.length){mostrar("Os dados ainda não chegaram. Tente em um minuto.",false);return}
  if(l[0].conteudo&&l[0].conteudo.publico&&topo&&topo.classList.contains("barra")){location.replace("index.html");return}  // painel técnico: só membros
  window.LOGIN=false;tela.style.display="none";fundo(false);sair.style.display="";  // entrou por outra aba: esta também deixa de ser tela de login
  window.ESTADO=montar(l[0]);
  try{E=window.ESTADO}catch(e){}  // `let E` do script principal
  if(typeof atualizar==="function")atualizar();else if(typeof tudo==="function")tudo();  // o app também abre o guia do 1º acesso
  const idade=(Date.now()-Date.parse(l[0].atualizado_utc))/60000;
  avisar(idade>15?"Dados desatualizados: o notebook está parado há "+Math.round(idade)+" min":"");
}

if(recuperar){mostrar("Crie a sua senha nova.",true);return}
mostrar(volta.get("error_description")?"Esse link não vale mais. Peça outro.":sessao()?"Carregando…":null,!sessao());
carregar();
setInterval(()=>{if(!document.hidden)carregar()},60000);
})();
