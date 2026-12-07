
/**************************************************
 GONDOPAR | FLEXPRO
 CONFIGURADOR INTEGRADO — VERSÃO 3.1
 PERSISTÊNCIA E CONTROLE DE REENVIO
**************************************************/

(()=>{
'use strict';

/* CONFIGURAÇÕES */

const api =
  'https://script.google.com/macros/s/AKfycbxlQaevA5ljL9CSfjDHM6bP_y00oPi55U3UMqYx-t5D1zJ45zavvKkPZGkYilTlJlkNeg/exec';

const siteKey =
  '0x4AAAAAAGksRMhkdiywwjiP';

const key = 'flexpro-selecao-v1';

const keyTentativas =
  'flexpro-tentativas-v31';

const validadeTentativas =
  30 * 24 * 60 * 60 * 1000;


/* RECUPERAR SELEÇÃO */

let itens = [];

try{

  const v = JSON.parse(
    localStorage.getItem(key) || '[]'
  );

  if(Array.isArray(v)){
    itens = v;
  }

}catch(e){}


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

  const agora = Date.now();

  return dados.filter(t =>

    t &&
    typeof t.assinatura === 'string' &&
    typeof t.id === 'string' &&
    Number.isFinite(t.data) &&
    agora - t.data < validadeTentativas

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

  let telefone = String(c.whatsapp || '')
    .replace(/\D/g,'');

  if(
    telefone.length === 10 ||
    telefone.length === 11
  ){
    telefone = '55' + telefone;
  }

  const normalizar = v =>
    String(v ?? '').trim();

  const normalizarNome = v =>
    normalizar(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .replace(/\s+/g,' ')
      .toUpperCase();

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

  const assinatura =
    await gerarAssinatura(corpo);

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
      'Não foi possível limpar o identificador local.'
    );

  }

}


/* LIMPEZA DE IDENTIFICADORES EXPIRADOS */

try{

  gravarTentativas(
    lerTentativas()
  );

}catch(e){}


/* BOTÃO FLUTUANTE */

const floating =
  document.createElement('button');

floating.className = 'sel-float';

floating.type = 'button';

document.body.append(floating);


/* JANELA DE CONFIGURAÇÃO */

const modal =
  document.createElement('dialog');

modal.className = 'sel-dialog';

document.body.append(modal);

let cliente = {};

let widget = null;

let ocupado = false;

let carregamento;


/* CLOUDFLARE TURNSTILE */

function carregarTurnstile(){

  if(window.turnstile){
    return Promise.resolve();
  }

  if(!carregamento){

    carregamento = new Promise((resolve,reject)=>{

      const script =
        document.createElement('script');

      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

      script.onload = resolve;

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

  if(widget !== null && window.turnstile){

    window.turnstile.remove(widget);

    widget = null;

  }

}


modal.addEventListener('cancel',e=>{

  if(ocupado){
    e.preventDefault();
  }

});

modal.addEventListener(
  'close',
  limparWidget
);


/* SALVAR SELEÇÃO */

function salvar(){

  try{

    localStorage.setItem(
      key,
      JSON.stringify(itens)
    );

  }catch(e){

    alert(
      'Não foi possível salvar a seleção neste navegador. ' +
      'Ela continuará disponível enquanto esta página estiver aberta.'
    );

  }

  atualizar();

}


/* CONTADOR */

function atualizar(){

  floating.textContent =
    'Minha seleção · ' + itens.length;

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


/* CONFIGURAÇÃO INDIVIDUAL */

function configurar(produto,i = -1){

  const p = i < 0 ? {} : itens[i];

  abrir(produto.nome,`

    <form id="sel-config">

      <p class="sel-note">

        Preencha apenas as informações que souber.
        Medidas e acabamentos sujeitos à validação técnica.

      </p>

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

      <button class="sel-main">

        ${i < 0
          ? 'Adicionar à seleção'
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


/* MINHA SELEÇÃO */

function lista(){

  abrir(

    'Minha seleção',

    itens.length

    ? itens.map((p,i)=>`

      <div class="sel-line">

        <strong>${esc(p.nome)}</strong>

        <div style="white-space:pre-line">

          ${esc(resumo(p))}

        </div>

        <div class="sel-actions">

          <button
            class="sel-secondary"
            data-edit="${i}">

            Editar configuração

          </button>

          <button
            class="sel-secondary"
            data-remove="${i}">

            Remover

          </button>

        </div>

      </div>

    `).join('')

    + `

      <button class="sel-main" id="sel-next">

        Continuar para dados do projeto

      </button>

    `

    : `

      <p>Nenhum mobiliário selecionado.</p>

      <p class="sel-note">

        Explore o catálogo e adicione os produtos
        de interesse para iniciar sua solicitação.

      </p>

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

  const next =
    modal.querySelector('#sel-next');

  if(next){
    next.onclick = dados;
  }

}


/* IDENTIFICAÇÃO DO CLIENTE */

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

  abrir('Dados do projeto',`

    <form>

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

        Enviar solicitação

      </button>

      <div class="sel-actions">

        <button
          type="button"
          class="sel-secondary"
          id="sel-back">

          Voltar

        </button>

      </div>

    </form>

  `);

  const form =
    modal.querySelector('form');

  const botao =
    form.querySelector('[type=submit]');

  const status =
    form.querySelector('#sel-status');

  const seguranca =
    form.querySelector('#sel-security');

  let token = '';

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

  form.querySelector('#sel-back').onclick =
    ()=>{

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

          token = t;

          botao.disabled = ocupado;

        },

        'expired-callback':()=>{

          token = '';

          botao.disabled = true;

        },

        'error-callback':()=>{

          token = '';

          botao.disabled = true;

          status.textContent =
            'Verificação indisponível. Reabra o formulário.';

        }

      }

    );

  }).catch(()=>{

    status.textContent =
      'Não foi possível carregar a verificação. Reabra o formulário.';

  });


  /* ENVIO DA SOLICITAÇÃO */

  form.onsubmit = async e=>{

    e.preventDefault();

    if(ocupado || !token){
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

      status.textContent =
        'Informe um WhatsApp válido com DDD.';

      return;

    }

    const produtos = itens.map(p=>({

      ...p,

      quantidade:p.quantidade || 1

    }));

    const corpo = {

      privacidade:true,

      cliente,

      produtos

    };

    ocupado = true;

    const campos = [...form.elements];

    campos.forEach(c=>c.disabled = true);

    status.textContent =
      'Preparando solicitação. Aguarde...';

    botao.textContent = 'Enviando...';

    let tentativa;

    try{

      /* RECUPERAR IDENTIFICADOR PERSISTENTE */

      try{

        tentativa = await obterTentativa(corpo);

      }catch(erro){

        throw new Error(

          'Não foi possível preparar o envio seguro. ' +
          'Verifique se o armazenamento do navegador está habilitado.'

        );

      }

      if(!token){

        throw new Error(

          'A verificação de segurança expirou. Tente novamente.'

        );

      }

      status.textContent =
        'Enviando solicitação. Aguarde...';

      /* COMUNICAÇÃO COM A API */

      const resposta = await fetch(

        api,

        {

          method:'POST',

          credentials:'omit',

          redirect:'follow',

          headers:{

            'Content-Type':
              'text/plain;charset=UTF-8'

          },

          body:JSON.stringify({

            ...corpo,

            acao:'enviar_solicitacao',

            idSolicitacao:tentativa.id,

            token

          })

        }

      );

      const r = await resposta.json();

      if(r.sucesso !== true || !r.protocolo){

        throw new Error(

          r.mensagem ||
          'Recebimento não confirmado.'

        );

      }


      /* CONFIRMAÇÃO DO SERVIDOR */

      const copia = JSON.parse(
        JSON.stringify(itens)
      );

      const dadosCliente = {...cliente};

      itens = [];

      salvar();

      concluirTentativa(tentativa.id);

      ocupado = false;

      cliente = {};

      abrir('Solicitação recebida',`

        <div class="sel-confirm">

          <div class="sel-success-icon">
            ✓
          </div>

          <p class="sel-note">

            Seu protocolo de atendimento

          </p>

          <strong>

            ${esc(r.protocolo)}

          </strong>

          <p>

            Recebemos sua solicitação.
            Nossa equipe comercial dará
            continuidade ao atendimento.

          </p>

          ${r.duplicado

            ? `<p class="sel-note">

                Sua solicitação já havia sido registrada.
                Recuperamos o protocolo original sem
                gerar um novo atendimento.

              </p>`

            : ''

          }

          <p>

            ${r.notificacaoCliente

              ? 'Uma cópia do levantamento foi encaminhada ao e-mail informado.'

              : 'O envio da cópia por e-mail ainda não foi confirmado.'

            }

          </p>

        </div>

        <button class="sel-main" id="sel-pdf">

          Imprimir / salvar levantamento em PDF

        </button>

        <button class="sel-secondary sel-full" id="sel-fim">

          Voltar ao catálogo

        </button>

      `);

      modal.querySelector('#sel-pdf').onclick =
        ()=>relatorio(

          r.protocolo,

          dadosCliente,

          copia

        );

      modal.querySelector('#sel-fim').onclick =
        ()=>modal.close();


    }catch(erro){

      /* PRESERVAR SELEÇÃO E IDENTIFICADOR */

      status.textContent =

        (
          erro instanceof TypeError

          ? 'Conexão interrompida. O recebimento não foi confirmado.'

          : erro.message

        ) +

        ' Sua seleção foi mantida. ' +

        'Se precisar tentar novamente, utilize os mesmos dados.';

    }finally{

      ocupado = false;

      token = '';

      if(form.isConnected){

        campos.forEach(c=>c.disabled = false);

        botao.disabled = true;

        botao.textContent = 'Enviar solicitação';

        if(widget !== null && window.turnstile){

          window.turnstile.reset(widget);

        }

      }

    }

  };

}


/* LEVANTAMENTO PRELIMINAR */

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


/* ABRIR MINHA SELEÇÃO */

floating.onclick = lista;

atualizar();


/* INTEGRAÇÃO COM OS CARDS */

function integrar(){

  document.querySelectorAll(

    '#gradeProdutos .card'

  ).forEach(card=>{

    if(card.dataset.selReady){
      return;
    }

    const titulo =
      card.querySelector('h3');

    if(!titulo){
      return;
    }

    const nome =
      titulo.textContent.trim();

    const pagina =
      card.getAttribute('href');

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

    const artigo =
      document.createElement('article');

    artigo.className = card.className;

    artigo.dataset.selReady = '1';

    const link =
      document.createElement('a');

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

      const a =
        document.createElement('a');

      a.href = pagina;

      abrirLink.replaceWith(a);

      a.append(abrirLink);

    }

    const b =
      document.createElement('button');

    b.type = 'button';

    b.className = 'sel-add';

    b.textContent =
      'Configurar e selecionar';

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
