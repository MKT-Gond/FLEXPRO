/**************************************************
 GONDOPAR | FLEXPRO
 CONFIGURADOR INTEGRADO — VERSÃO 3.3
 EXPERIÊNCIA DO CLIENTE
**************************************************/

(()=>{
'use strict';

/* CONFIGURAÇÕES */

const api = 'https://script.google.com/macros/s/AKfycbxlQaevA5ljL9CSfjDHM6bP_y00oPi55U3UMqYx-t5D1zJ45zavvKkPZGkYilTlJlkNeg/exec';

const siteKey = '0x4AAAAAAGksRMhkdiywwjiP';

const key = 'flexpro-selecao-v1';
const keyTentativas = 'flexpro-tentativas-v31';
const tempoMaximo = 45000;
const validadeTentativas = 30 * 24 * 60 * 60 * 1000;

console.info('FLEXPRO — Configurador V3.3 carregado');


/* RECUPERAR SELEÇÃO */

let itens = [];

try{
  const v = JSON.parse(
    localStorage.getItem(key) || '[]'
  );

  if(Array.isArray(v)){
    itens = v;
  }

}catch(e){
  console.warn('Não foi possível recuperar a seleção.');
}


/* PROTEÇÃO DOS CAMPOS */

const esc = v => String(v ?? '').replace(
  /[&<>"']/g,
  c => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c])
);


/* CONTROLE PERSISTENTE DE REENVIO */

function lerTentativas(){

  const dados = JSON.parse(
    localStorage.getItem(keyTentativas) || '[]'
  );

  if(!Array.isArray(dados)){
    return [];
  }

  return dados.filter(t =>
    t &&
    typeof t.assinatura === 'string' &&
    typeof t.id === 'string' &&
    Number.isFinite(t.data) &&
    Date.now() - t.data < validadeTentativas
  );

}


function gravarTentativas(tentativas){

  localStorage.setItem(
    keyTentativas,
    JSON.stringify(tentativas)
  );

}


async function gerarAssinatura(corpo){

  const c = corpo.cliente;

  const normalizar = v =>
    String(v ?? '').trim();

  const normalizarNome = v =>
    normalizar(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .replace(/\s+/g,' ')
      .toUpperCase();

  let telefone = normalizar(c.whatsapp)
    .replace(/\D/g,'');

  if(
    telefone.length === 10 ||
    telefone.length === 11
  ){
    telefone = '55' + telefone;
  }

  const dados = {

    cliente:{
      nome:normalizar(c.nome),
      empresa:normalizar(c.empresa),
      cidade:normalizar(c.cidade),
      estado:normalizar(c.estado).toUpperCase(),
      whatsapp:telefone,
      email:normalizar(c.email).toLowerCase(),
      tipo:normalizar(c.tipo),

      area:c.area
        ? String(Number(
            String(c.area).replace(',','.')
          ))
        : '',

      obs:normalizar(c.obs)
    },

    produtos:corpo.produtos.map(p=>({
      nome:normalizarNome(p.nome),
      largura:normalizar(p.largura),
      altura:normalizar(p.altura),
      profundidade:normalizar(p.profundidade),
      cor:normalizar(p.cor),
      comunicacao:normalizar(p.comunicacao),
      detalhes:normalizar(p.detalhes),
      quantidade:Number(p.quantidade || 1),
      obs:normalizar(p.obs)
    })),

    privacidade:corpo.privacidade === true

  };

  const bytes = new TextEncoder().encode(
    JSON.stringify(dados)
  );

  const hash = await crypto.subtle.digest(
    'SHA-256',
    bytes
  );

  return Array.from(
    new Uint8Array(hash)
  ).map(b =>
    b.toString(16).padStart(2,'0')
  ).join('');

}


async function obterTentativa(corpo){

  const assinatura = await gerarAssinatura(corpo);

  const tentativas = lerTentativas();

  let tentativa = tentativas.find(
    t => t.assinatura === assinatura
  );

  if(!tentativa){

    tentativa = {
      assinatura,
      id:crypto.randomUUID(),
      data:Date.now()
    };

    tentativas.push(tentativa);

  }else{

    tentativa.data = Date.now();

  }

  gravarTentativas(tentativas);

  return tentativa;

}


function concluirTentativa(id){

  try{

    gravarTentativas(
      lerTentativas().filter(
        t => t.id !== id
      )
    );

  }catch(e){

    console.warn(
      'Não foi possível limpar a tentativa local.'
    );

  }

}


try{
  gravarTentativas(lerTentativas());
}catch(e){}


/* BOTÃO FLUTUANTE */

const floating = document.createElement('button');

floating.className = 'sel-float';
floating.type = 'button';

document.body.append(floating);


/* JANELA DE CONFIGURAÇÃO */

const modal = document.createElement('dialog');

modal.className = 'sel-dialog';

document.body.append(modal);

let cliente = {};
let widget = null;
let ocupado = false;
let carregamento = null;


/* CLOUDFLARE TURNSTILE */

function carregarTurnstile(){

  if(window.turnstile){
    return Promise.resolve();
  }

  if(!carregamento){

    carregamento = new Promise((resolve,reject)=>{

      const script = document.createElement('script');

      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

      script.onload = ()=>{

        if(window.turnstile){

          resolve();

        }else{

          carregamento = null;
          script.remove();

          reject(
            new Error('Turnstile indisponível.')
          );

        }

      };

      script.onerror = ()=>{

        script.remove();
        carregamento = null;

        reject(
          new Error(
            'Não foi possível carregar a segurança.'
          )
        );

      };

      document.head.append(script);

    });

  }

  return carregamento;

}


function limparWidget(){

  const atual = widget;

  widget = null;

  if(atual !== null && window.turnstile){

    try{

      window.turnstile.remove(atual);

    }catch(e){

      console.warn(
        'Falha ao remover a verificação.'
      );

    }

  }

}


function reiniciarWidget(){

  if(widget === null || !window.turnstile){
    return false;
  }

  try{

    window.turnstile.reset(widget);

    return true;

  }catch(e){

    console.warn(
      'Falha ao reiniciar a verificação.'
    );

    return false;

  }

}


modal.addEventListener('cancel',e=>{

  if(ocupado){
    e.preventDefault();
  }

});


modal.addEventListener('close',()=>{

  if(!modal.open){
    limparWidget();
  }

});


/* SALVAR SELEÇÃO */

function salvar(){

  let sucesso = true;

  try{

    localStorage.setItem(
      key,
      JSON.stringify(itens)
    );

  }catch(e){

    sucesso = false;

    console.warn(
      'Não foi possível salvar a seleção local.'
    );

    alert(
      'Não foi possível salvar a seleção neste navegador. ' +
      'Ela continuará disponível enquanto esta página estiver aberta.'
    );

  }

  atualizar();

  return sucesso;

}


/**************************************************
 BOTÃO FLUTUANTE DINÂMICO
**************************************************/

function atualizar(){

  const quantidade = itens.length;

  floating.classList.toggle(
    'sel-has-items',
    quantidade > 0
  );

  floating.innerHTML = `

    <span class="sel-float-icon" aria-hidden="true">

      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round">

        <rect
          x="5"
          y="4"
          width="14"
          height="18"
          rx="2"/>

        <rect
          x="9"
          y="2"
          width="6"
          height="4"
          rx="1"
          fill="#08264a"/>

        <path d="M9 11h6"/>
        <path d="M9 15h6"/>
        <path d="M9 19h4"/>

      </svg>

    </span>

    <span class="sel-float-copy">

      <strong>
        ${quantidade
          ? 'Revisar e enviar solicitação'
          : 'Meu projeto'}
      </strong>

      <small>
        ${quantidade
          ? quantidade + (
              quantidade === 1
                ? ' mobiliário selecionado'
                : ' mobiliários selecionados'
            )
          : 'Selecione os mobiliários de interesse'}
      </small>

    </span>

    <span aria-hidden="true">→</span>

  `;

}


/* ABRIR JANELA */

function abrir(titulo,html){

  limparWidget();

  modal.innerHTML = `

    <div class="sel-head">

      <h2>${esc(titulo)}</h2>

      <button type="button" aria-label="Fechar">
        ×
      </button>

    </div>

    ${html}

  `;

  modal.querySelector('.sel-head button').onclick =
    ()=>{

      if(!ocupado){
        modal.close();
      }

    };

  if(!modal.open){
    modal.showModal();
  }

  modal.scrollTop = 0;

}


/* CRIAÇÃO DOS CAMPOS */

const campo = (
  nome,
  label,
  val = '',
  type = 'text'
) => `

  <label>

    ${label}

    <input
      name="${nome}"
      type="${type}"
      ${type === 'number'
        ? 'min="1" step="1"'
        : ''}
      value="${esc(val)}"
      placeholder="A definir">

  </label>

`;


/**************************************************
 CONFIGURAÇÃO INDIVIDUAL
**************************************************/

function configurar(produto,i = -1){

  const p = i < 0 ? {} : itens[i];

  abrir(produto.nome,`

    <form id="sel-config">

      <div class="sel-project-note">

        <strong>Personalize seu mobiliário</strong>

        <p class="sel-note">

          Preencha apenas as informações que souber.
          Você poderá definir os demais detalhes
          posteriormente com nossa equipe.

        </p>

      </div>

      <h3>Dimensões do módulo</h3>

      <div class="sel-grid">

        ${campo(
          'largura',
          'Largura (mm)',
          p.largura,
          'number'
        )}

        ${campo(
          'altura',
          'Altura (mm)',
          p.altura,
          'number'
        )}

        ${campo(
          'profundidade',
          'Profundidade (mm)',
          p.profundidade,
          'number'
        )}

      </div>

      <h3>Cor e acabamento</h3>

      ${campo(
        'cor',
        'Cor / acabamento',
        p.cor
      )}

      <h3>Comunicação visual</h3>

      <label>

        Necessita de comunicação visual?

        <select name="comunicacao">

          ${['A definir','Sim','Não'].map(v=>`

            <option
              ${v === (p.comunicacao || 'A definir')
              ? 'selected'
              : ''}>

              ${v}

            </option>

          `).join('')}

        </select>

      </label>

      ${campo(
        'detalhes',
        'Detalhes da comunicação visual',
        p.detalhes
      )}

      <h3>Quantidade e observações</h3>

      <label>

        Quantidade estimada

        <input
          type="number"
          name="quantidade"
          min="1"
          max="10000"
          step="1"
          value="${esc(p.quantidade || '1')}"
          placeholder="A definir">

      </label>

      <label>

        Observações

        <textarea
          name="obs"
          maxlength="1000"
          placeholder="Informações adicionais sobre o mobiliário..."
        >${esc(p.obs)}</textarea>

      </label>

      <p class="sel-note">

        Medidas, acabamentos e configurações
        sujeitos à validação técnica da Gondopar.

      </p>

      <button class="sel-main" type="submit">

        ${i < 0
          ? '+ Adicionar ao meu projeto'
          : 'Salvar configuração'}

      </button>

    </form>

  `);

  const form = modal.querySelector('form');

  form.elements.cor.maxLength = 200;
  form.elements.detalhes.maxLength = 1000;

  form.onsubmit = e=>{

    e.preventDefault();

    const item = {

      nome:produto.nome,
      pagina:produto.pagina,
      categoria:produto.categoria || '',

      ...Object.fromEntries(
        new FormData(e.target)
      )

    };

    if(i < 0){

      if(itens.length >= 100){

        alert(
          'Limite de 100 configurações por solicitação.'
        );

        return;

      }

      itens.push(item);

    }else{

      itens[i] = item;

    }

    salvar();

    lista();

  };

}


/* RESUMO INDIVIDUAL */

const resumo = p =>

  `Quantidade: ${p.quantidade || '1'}\n` +

  `Largura: ${p.largura || 'A definir'} mm\n` +

  `Altura: ${p.altura || 'A definir'} mm\n` +

  `Profundidade: ${p.profundidade || 'A definir'} mm\n` +

  `Cor: ${p.cor || 'A definir'}\n` +

  `Comunicação visual: ${p.comunicacao || 'A definir'}\n` +

  `Detalhes: ${p.detalhes || '—'}\n` +

  `Observações: ${p.obs || '—'}`;


/**************************************************
 MEU PROJETO
**************************************************/

function lista(){

  abrir(

    'Meu projeto',

    itens.length

    ? `

      <div class="sel-project-note">

        <strong>
          ${itens.length}
          ${itens.length === 1
            ? 'mobiliário selecionado'
            : 'mobiliários selecionados'}
        </strong>

        <p class="sel-note">

          Confira os mobiliários do seu projeto.
          Você pode continuar escolhendo produtos
          ou avançar para solicitar atendimento.

        </p>

      </div>

    `

    + itens.map((p,i)=>`

      <div class="sel-line">

        <strong>${esc(p.nome)}</strong>

        <div style="white-space:pre-line">

          ${esc(resumo(p))}

        </div>

        <div class="sel-actions">

          <button
            type="button"
            class="sel-secondary"
            data-edit="${i}">

            Editar configuração

          </button>

          <button
            type="button"
            class="sel-secondary"
            data-remove="${i}">

            Remover

          </button>

        </div>

      </div>

    `).join('')

    + `

      <button
        type="button"
        class="sel-main"
        id="sel-next">

        Continuar para solicitar atendimento →

      </button>

      <button
        type="button"
        class="sel-secondary sel-full"
        id="sel-continuar">

        + Continuar escolhendo mobiliários

      </button>

      <p class="sel-note" style="text-align:center">

        Sem compromisso de compra.

      </p>

    `

    : `

      <div class="sel-project-note">

        <strong>Comece a montar seu projeto</strong>

        <p class="sel-note">

          Explore o catálogo FLEXPRO e clique em
          "Adicionar ao meu projeto" nos mobiliários
          de seu interesse.

        </p>

        <p class="sel-note">

          Depois de escolher os produtos, volte aqui
          para enviar sua solicitação à Gondopar.

        </p>

      </div>

      <button
        type="button"
        class="sel-main"
        id="sel-continuar">

        Explorar mobiliários →

      </button>

    `

  );

  modal.querySelectorAll('[data-edit]')
    .forEach(b=>{

      b.onclick = ()=>configurar(
        itens[+b.dataset.edit],
        +b.dataset.edit
      );

    });

  modal.querySelectorAll('[data-remove]')
    .forEach(b=>{

      b.onclick = ()=>{

        itens.splice(
          +b.dataset.remove,
          1
        );

        salvar();

        lista();

      };

    });

  const next = modal.querySelector('#sel-next');

  if(next){
    next.onclick = dados;
  }

  const continuar =
    modal.querySelector('#sel-continuar');

  if(continuar){

    continuar.onclick = ()=>{

      const estavaVazio = !itens.length;

      modal.close();

      if(estavaVazio){

        const grade =
          document.getElementById('gradeProdutos');

        if(grade){

          grade.scrollIntoView({
            behavior:'smooth',
            block:'start'
          });

        }

      }

    };

  }

}


/* COMUNICAÇÃO COM O SERVIDOR */

async function enviarAPI(corpo){

  const controller = new AbortController();

  const timer = setTimeout(()=>{

    controller.abort();

  },tempoMaximo);

  try{

    const resposta = await fetch(api,{

      method:'POST',
      credentials:'omit',
      redirect:'follow',
      signal:controller.signal,

      headers:{

        'Content-Type':
          'text/plain;charset=UTF-8'

      },

      body:JSON.stringify(corpo)

    });

    const texto = await resposta.text();

    if(!resposta.ok){

      throw new Error(
        'O servidor retornou um erro de comunicação.'
      );

    }

    let resultado;

    try{

      resultado = JSON.parse(texto);

    }catch(e){

      throw new Error(
        'O servidor retornou uma resposta inválida.'
      );

    }

    if(
      !resultado ||
      typeof resultado !== 'object'
    ){

      throw new Error(
        'Não foi possível interpretar a resposta.'
      );

    }

    console.info(
      'FLEXPRO V3.3 — Resposta recebida:',
      resultado.codigo ||
      (resultado.sucesso ? 'SUCESSO' : 'FALHA')
    );

    return resultado;

  }finally{

    clearTimeout(timer);

  }

}


/**************************************************
 IDENTIFICAÇÃO DO CLIENTE
**************************************************/

function dados(){

  const estados = [

    'AC','AL','AP','AM','BA','CE','DF',
    'ES','GO','MA','MT','MS','MG','PA',
    'PB','PR','PE','PI','RJ','RN','RS',
    'RO','RR','SC','SP','SE','TO'

  ];

  const tipos = [

    'Abertura de nova loja',
    'Reforma',
    'Ampliação',
    'Renovação de mobiliário',
    'Complementação de mobiliário',
    'Outros'

  ];

  const opcoes = (lista,valor)=>

    '<option value="">Selecione</option>' +

    lista.map(v=>`

      <option ${v === valor ? 'selected' : ''}>

        ${esc(v)}

      </option>

    `).join('');

  abrir('Solicitar atendimento',`

    <form id="sel-dados">

      <div class="sel-project-note">

        <strong>Estamos quase lá!</strong>

        <p class="sel-note">

          Informe seus dados para que nossa equipe
          comercial possa entrar em contato e dar
          continuidade ao seu projeto.

        </p>

        <p class="sel-note">

          Sua seleção contém ${itens.length}
          ${itens.length === 1
            ? 'mobiliário'
            : 'mobiliários'}.

        </p>

      </div>

      <h3>Identificação do cliente</h3>

      ${campo(
        'nome',
        'Nome do cliente *',
        cliente.nome
      )}

      ${campo(
        'empresa',
        'Empresa / farmácia *',
        cliente.empresa
      )}

      <div class="sel-grid-2">

        ${campo(
          'cidade',
          'Cidade *',
          cliente.cidade
        )}

        <label>

          Estado *

          <select name="estado" required>

            ${opcoes(estados,cliente.estado)}

          </select>

        </label>

      </div>

      ${campo(
        'whatsapp',
        'WhatsApp *',
        cliente.whatsapp,
        'tel'
      )}

      ${campo(
        'email',
        'E-mail *',
        cliente.email,
        'email'
      )}

      <h3>Informações do projeto</h3>

      <label>

        Tipo de projeto *

        <select name="tipo" required>

          ${opcoes(tipos,cliente.tipo)}

        </select>

      </label>

      ${campo(
        'area',
        'Área comercial (m²)',
        cliente.area,
        'number'
      )}

      <label>

        Identidade visual e observações gerais

        <textarea
          name="obs"
          maxlength="2000"
          placeholder="Informações sobre a farmácia, identidade visual, preferências e necessidades do projeto..."
        >${esc(cliente.obs)}</textarea>

      </label>

      <div class="sel-privacy-box">

        <label class="sel-privacy">

          <input
            type="checkbox"
            name="privacidade"
            required>

          <span>

            Estou ciente de que meus dados e minha
            seleção serão enviados à Gondopar para
            elaboração do levantamento e contato
            comercial, utilizando serviços Google
            e proteção Cloudflare.

          </span>

        </label>

      </div>

      <p class="sel-note">

        * Campos obrigatórios.
        Este levantamento não constitui orçamento
        ou pedido de compra.

      </p>

      <div id="sel-security"></div>

      <p
        id="sel-status"
        role="status"
        aria-live="polite">
      </p>

      <button
        class="sel-main"
        type="submit"
        disabled>

        Enviar solicitação à Gondopar →

      </button>

      <div class="sel-actions">

        <button
          type="button"
          class="sel-secondary"
          id="sel-back">

          Voltar ao meu projeto

        </button>

      </div>

    </form>

  `);

  const form = modal.querySelector('#sel-dados');

  const botao = form.querySelector('[type=submit]');

  const status = form.querySelector('#sel-status');

  const seguranca = form.querySelector('#sel-security');

  const voltar = form.querySelector('#sel-back');

  const fechar = modal.querySelector('.sel-head button');

  let token = '';

  let mensagemEnvio = false;


  /* MENSAGENS VISÍVEIS */

  function mostrarStatus(texto,tipo = 'normal'){

    status.textContent = texto;

    status.style.display = 'block';

    status.style.padding = '12px';

    status.style.borderRadius = '5px';

    status.style.fontWeight = '600';

    status.style.lineHeight = '1.6';

    if(tipo === 'erro'){

      status.style.color = '#a6192e';

      status.style.background = '#fff1f2';

      status.style.border = '1px solid #efc3c8';

    }else{

      status.style.color = '#08264a';

      status.style.background = '#f1f5f9';

      status.style.border = '1px solid #dfe6ec';

    }

  }


  function bloquearEnvio(bloquear){

    ocupado = bloquear;

    Array.from(form.elements).forEach(c=>{

      c.disabled = bloquear;

    });

    fechar.disabled = bloquear;

    voltar.disabled = bloquear;

    botao.disabled = bloquear || !token;

    botao.textContent = bloquear
      ? 'Enviando...'
      : 'Enviar solicitação à Gondopar →';

  }


  /* CAMPOS OBRIGATÓRIOS */

  const limites = {

    nome:150,
    empresa:200,
    cidade:150,
    whatsapp:30,
    email:200

  };

  Object.keys(limites).forEach(k=>{

    form.elements[k].required = true;

    form.elements[k].maxLength = limites[k];

  });

  form.elements.area.step = 'any';

  form.elements.area.min = '0.01';

  form.elements.whatsapp.placeholder =
    '(00) 00000-0000';

  form.elements.email.placeholder =
    'E-mail de contato';


  voltar.onclick = ()=>{

    if(ocupado){
      return;
    }

    cliente = Object.fromEntries(
      new FormData(form)
    );

    lista();

  };


  /* VERIFICAÇÃO DE SEGURANÇA */

  carregarTurnstile().then(()=>{

    if(!seguranca.isConnected || !modal.open){
      return;
    }

    widget = window.turnstile.render(

      seguranca,

      {

        sitekey:siteKey,

        action:'solicitacao_flexpro',

        size:'flexible',

        callback:t=>{

          if(!form.isConnected){
            return;
          }

          token = t;

          botao.disabled = ocupado;

        },

        'expired-callback':()=>{

          token = '';

          botao.disabled = true;

          if(!ocupado && !mensagemEnvio){

            mostrarStatus(
              'A verificação de segurança expirou. Aguarde uma nova verificação.'
            );

          }

        },

        'error-callback':()=>{

          token = '';

          botao.disabled = true;

          if(!ocupado && !mensagemEnvio){

            mostrarStatus(
              'Verificação indisponível. Reabra o formulário.',
              'erro'
            );

          }

        }

      }

    );

  }).catch(()=>{

    mostrarStatus(

      'Não foi possível carregar a verificação. Reabra o formulário.',

      'erro'

    );

  });


  /* ENVIO DA SOLICITAÇÃO */

  form.onsubmit = async e=>{

    e.preventDefault();

    if(ocupado || !token){
      return;
    }

    if(!itens.length){

      mostrarStatus(
        'Selecione pelo menos um mobiliário.',
        'erro'
      );

      return;

    }

    cliente = Object.fromEntries(
      new FormData(form)
    );

    delete cliente.privacidade;

    const telefone = cliente.whatsapp
      .replace(/\D/g,'');

    if(
      !/^(?:55)?[1-9][0-9]{9,10}$/
        .test(telefone)
    ){

      mostrarStatus(
        'Informe um WhatsApp válido com DDD.',
        'erro'
      );

      return;

    }

    const produtos = itens.map(p=>({

      ...p,

      quantidade:p.quantidade || 1

    }));

    const corpo = {

      privacidade:true,

      cliente:{...cliente},

      produtos

    };

    mensagemEnvio = true;

    bloquearEnvio(true);

    mostrarStatus(
      'Preparando solicitação. Aguarde...'
    );

    let tentativa = null;

    let resultado = null;

    let mensagemErro = '';

    try{

      /* IDENTIFICADOR PERSISTENTE */

      try{

        tentativa = await obterTentativa(corpo);

      }catch(e){

        throw new Error(

          'Não foi possível preparar o envio seguro. ' +
          'Verifique o armazenamento do navegador.'

        );

      }

      if(!token){

        throw new Error(
          'A verificação de segurança expirou. Tente novamente.'
        );

      }

      mostrarStatus(
        'Enviando solicitação. Aguarde...'
      );

      console.info(
        'FLEXPRO V3.3 — Iniciando envio.'
      );


      /* ENVIAR PARA O APPS SCRIPT */

      resultado = await enviarAPI({

        ...corpo,

        acao:'enviar_solicitacao',

        idSolicitacao:tentativa.id,

        token

      });


      /* TRATAR RETORNO DO SERVIDOR */

      if(resultado.sucesso !== true){

        mensagemErro = resultado.mensagem ||
          'O recebimento não foi confirmado.';

      }else if(

        typeof resultado.protocolo !== 'string' ||

        !/^FLEX-\d{4}-\d{4,}$/
          .test(resultado.protocolo)

      ){

        mensagemErro =
          'O servidor não retornou um protocolo válido.';

      }

    }catch(erro){

      if(erro.name === 'AbortError'){

        mensagemErro =

          'O servidor excedeu o tempo de espera. ' +
          'O recebimento ainda não foi confirmado.';

      }else if(erro instanceof TypeError){

        mensagemErro =

          'Não foi possível concluir a comunicação com o servidor.';

      }else{

        mensagemErro = erro.message ||
          'Não foi possível concluir o envio.';

      }

      console.warn(
        'FLEXPRO V3.3 — Envio não confirmado.'
      );

    }


    /* FINALIZAR ESTADO DE CARREGAMENTO */

    token = '';

    bloquearEnvio(false);


    /* TRATAR FALHAS */

    if(mensagemErro){

      const mensagemFinal =

        mensagemErro +

        ' Sua seleção foi mantida. ' +

        'Se precisar tentar novamente, utilize os mesmos dados.';

      mostrarStatus(
        mensagemFinal,
        'erro'
      );

      console.info(
        'FLEXPRO V3.3 — Formulário liberado.'
      );


      /* REINICIAR CAPTCHA SEPARADAMENTE */

      setTimeout(()=>{

        if(
          form.isConnected &&
          modal.open &&
          !ocupado
        ){

          const reiniciado = reiniciarWidget();

          if(!reiniciado){

            mostrarStatus(

              mensagemFinal +

              ' Reabra o formulário para renovar a verificação.',

              'erro'

            );

          }

        }

      },150);

      status.scrollIntoView({

        behavior:'smooth',

        block:'nearest'

      });

      return;

    }


    /* CONFIRMAÇÃO DO SERVIDOR */

    const copia = JSON.parse(
      JSON.stringify(itens)
    );

    const dadosCliente = {...corpo.cliente};

    itens = [];

    const selecaoLimpa = salvar();

    if(selecaoLimpa){

      concluirTentativa(tentativa.id);

    }

    cliente = {};

    abrir('Solicitação recebida',`

      <div class="sel-confirm">

        <div class="sel-success-icon">

          ✓

        </div>

        <h3>Seu projeto começa aqui!</h3>

        <p class="sel-note">

          Seu protocolo de atendimento

        </p>

        <strong>

          ${esc(resultado.protocolo)}

        </strong>

        <p>

          Recebemos sua solicitação com sucesso.

          Nossa equipe comercial entrará em contato
          para dar continuidade ao seu projeto.

        </p>

        ${resultado.duplicado

          ? `<p class="sel-note">

              Sua solicitação já havia sido registrada.
              Recuperamos o protocolo original sem
              gerar um novo atendimento.

            </p>`

          : ''

        }

        <p>

          ${resultado.notificacaoCliente

            ? 'Uma cópia do levantamento foi encaminhada ao e-mail informado.'

            : 'O envio da cópia por e-mail ainda não foi confirmado.'

          }

        </p>

      </div>

      <button
        type="button"
        class="sel-main"
        id="sel-pdf">

        Imprimir / salvar levantamento em PDF

      </button>

      <button
        type="button"
        class="sel-secondary sel-full"
        id="sel-fim">

        Voltar ao catálogo

      </button>

    `);

    modal.querySelector('#sel-pdf').onclick =

      ()=>relatorio(

        resultado.protocolo,

        dadosCliente,

        copia

      );

    modal.querySelector('#sel-fim').onclick =

      ()=>modal.close();

  };

}


/**************************************************
 LEVANTAMENTO PRELIMINAR
**************************************************/

function relatorio(protocolo,cliente,itens){

  const w = window.open('','_blank');

  if(!w){

    alert(
      'Permita a abertura de uma nova janela para gerar o documento.'
    );

    return;

  }

  w.opener = null;

  w.document.write(`

    <!doctype html>

    <html lang="pt-BR">

    <head>

      <meta charset="utf-8">

      <title>Levantamento FLEXPRO</title>

      <style>

        *{
          box-sizing:border-box;
        }

        body{
          font:13px Arial,sans-serif;
          color:#08264a;
          max-width:850px;
          margin:30px auto;
          padding:20px;
          background:white;
        }

        h1{
          color:#d80019;
          font-size:30px;
          letter-spacing:1px;
        }

        h2{
          font-size:22px;
        }

        h3{
          font-size:15px;
        }

        section{
          border-top:1px solid #ddd;
          padding:12px 0;
          break-inside:avoid;
        }

        p{
          white-space:pre-wrap;
          line-height:1.6;
        }

        .linha{
          height:3px;
          background:#08264a;
          margin:20px 0;
        }

        .aviso{
          font-size:11px;
          color:#718397;
          border-top:1px solid #ddd;
          padding-top:15px;
        }

        button{
          background:#08264a;
          color:white;
          border:0;
          border-radius:5px;
          padding:15px 25px;
          cursor:pointer;
        }

        @media print{

          button{
            display:none;
          }

          body{
            margin:0;
            padding:10px;
          }

        }

      </style>

    </head>

    <body>

      <h1>GONDOPAR | FLEXPRO</h1>

      <div class="linha"></div>

      <h2>Levantamento preliminar de mobiliário</h2>

      <p>Protocolo: ${esc(protocolo)}
Data: ${new Date().toLocaleDateString('pt-BR')}</p>

      <h3>01. Identificação do cliente</h3>

      <p>Cliente: ${esc(cliente.nome)}
Empresa: ${esc(cliente.empresa || 'Não informada')}
Cidade / UF: ${esc(cliente.cidade + ' / ' + cliente.estado)}
WhatsApp: ${esc(cliente.whatsapp)}
E-mail: ${esc(cliente.email || 'Não informado')}</p>

      <h3>02. Informações do projeto</h3>

      <p>Tipo de projeto: ${esc(cliente.tipo)}
Área comercial: ${esc(cliente.area || 'A definir')} m²
Observações: ${esc(cliente.obs || 'Não informadas')}</p>

      <h3>03. Mobiliários selecionados</h3>

      ${itens.map((p,i)=>`

        <section>

          <h3>

            ${String(i+1).padStart(2,'0')}.
            ${esc(p.nome)}

          </h3>

          <p>${esc(resumo(p))}</p>

        </section>

      `).join('')}

      <p>

        <strong>

          Total de configurações: ${itens.length}

        </strong>

      </p>

      <p>

        <strong>

          Quantidade total de módulos:

          ${itens.reduce(
            (total,p)=>total + Number(p.quantidade || 1),
            0
          )}

        </strong>

      </p>

      <p class="aviso">

        Documento preliminar, sem caráter de orçamento
        ou pedido comercial. Dimensões, quantidades,
        acabamentos e configurações sujeitos à validação
        técnica da Gondopar.

      </p>

      <p>GONDOPAR | www.gondopar.com.br</p>

      <button onclick="window.print()">

        Imprimir / salvar em PDF

      </button>

    </body>

    </html>

  `);

  w.document.close();

}


/* ABRIR MEU PROJETO */

floating.onclick = lista;

atualizar();


/**************************************************
 INTEGRAÇÃO COM OS CARDS
**************************************************/

function integrar(){

  document.querySelectorAll(

    '#gradeProdutos .card'

  ).forEach(card=>{

    if(card.dataset.selReady){

      return;

    }

    const titulo = card.querySelector('h3');

    if(!titulo){

      return;

    }

    const nome = titulo.textContent.trim();

    const pagina = card.getAttribute('href');

    if(!pagina){

      return;

    }

    const categoria =

      card.querySelector('.card-categoria')
        ?.textContent.trim() || '';

    const conteudo =

      card.querySelector('.card-conteudo');

    if(!conteudo){

      return;

    }

    const artigo = document.createElement('article');

    artigo.className = card.className;

    artigo.dataset.selReady = '1';

    const link = document.createElement('a');

    link.href = pagina;

    link.className = 'sel-card-link';

    const imagem =

      card.querySelector('.card-imagem');

    if(imagem){

      link.append(imagem);

    }

    artigo.append(link);

    const abrirLink =

      conteudo.querySelector('.abrir');

    if(abrirLink){

      const a = document.createElement('a');

      a.href = pagina;

      abrirLink.replaceWith(a);

      a.append(abrirLink);

    }

    const b = document.createElement('button');

    b.type = 'button';

    b.className = 'sel-add';

    b.textContent = '+ Adicionar ao meu projeto';

    b.onclick = ()=>configurar({

      nome,

      categoria,

      pagina

    });

    conteudo.append(b);

    artigo.append(conteudo);

    card.replaceWith(artigo);

  });

}


/* MANTER FILTROS E PESQUISA */

const grade =

  document.getElementById('gradeProdutos');

if(grade){

  new MutationObserver(integrar).observe(

    grade,

    {

      childList:true

    }

  );

  integrar();

}

})();
