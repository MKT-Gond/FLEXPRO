
(()=>{
'use strict';

/* ARMAZENAMENTO DA SELEÇÃO */

const key = 'flexpro-selecao-v1';

let itens = [];

try{

  const v = JSON.parse(
    localStorage.getItem(key) || '[]'
  );

  if(Array.isArray(v)){
    itens = v;
  }

}catch(e){}

/* SEGURANÇA DOS CAMPOS */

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
    () => modal.close();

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
      ${type === 'number' ? 'min="1" step="1"' : ''}
      value="${esc(val)}"
      placeholder="A definir">

  </label>

`;

/* CONFIGURAÇÃO INDIVIDUAL DO PRODUTO */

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

          ${['A definir','Sim','Não'].map(v => `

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
          step="1"
          value="${esc(p.quantidade || '')}"
          placeholder="A definir">

      </label>

      <label>

        Observações

        <textarea
          name="obs"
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

  modal.querySelector('form').onsubmit = e => {

    e.preventDefault();

    const item = {

      nome:produto.nome,

      pagina:produto.pagina,

      ...Object.fromEntries(
        new FormData(e.target)
      )

    };

    if(i < 0){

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

  `Quantidade: ${p.quantidade || 'A definir'}\n` +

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

    ? itens.map((p,i) => `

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

  /* EDITAR */

  modal.querySelectorAll('[data-edit]').forEach(b => {

    b.onclick = () => configurar(

      itens[+b.dataset.edit],

      +b.dataset.edit

    );

  });

  /* REMOVER */

  modal.querySelectorAll('[data-remove]').forEach(b => {

    b.onclick = () => {

      itens.splice(+b.dataset.remove,1);

      salvar();

      lista();

    };

  });

  const next = modal.querySelector('#sel-next');

  if(next){

    next.onclick = dados;

  }

}

/* IDENTIFICAÇÃO DO CLIENTE */

function dados(){

  abrir('Dados do projeto',`

    <form>

      <h3>Identificação do cliente</h3>

      ${campo(
        'nome',
        'Nome do cliente',
        cliente.nome
      )}

      ${campo(
        'empresa',
        'Empresa / farmácia',
        cliente.empresa
      )}

      ${campo(
        'cidade',
        'Cidade / UF',
        cliente.cidade
      )}

      ${campo(
        'whatsapp',
        'WhatsApp',
        cliente.whatsapp,
        'tel'
      )}

      ${campo(
        'email',
        'E-mail',
        cliente.email,
        'email'
      )}

      <h3>Informações do projeto</h3>

      <label>

        Tipo de projeto

        <select name="tipo">

          ${[
            'A definir',
            'Nova loja',
            'Reforma',
            'Ampliação'
          ].map(v => `

            <option
              ${v === cliente.tipo ? 'selected' : ''}>

              ${v}

            </option>

          `).join('')}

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
          placeholder="Informações sobre a farmácia, identidade visual, preferências e necessidades do projeto..."
        >${esc(cliente.obs)}</textarea>

      </label>

      <p class="sel-note">

        Os dados serão usados para gerar o resumo
        localmente. Nenhuma solicitação será enviada
        automaticamente.

      </p>

      <button class="sel-main">

        Gerar levantamento preliminar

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

  modal.querySelector('[name=nome]').required = true;

  modal.querySelector('[name=whatsapp]').required = true;

  modal.querySelector('#sel-back').onclick = () => {

    cliente = Object.fromEntries(

      new FormData(
        modal.querySelector('form')
      )

    );

    lista();

  };

  modal.querySelector('form').onsubmit = e => {

    e.preventDefault();

    cliente = Object.fromEntries(

      new FormData(e.target)

    );

    relatorio();

  };

}

/* LEVANTAMENTO PRELIMINAR */

function relatorio(){

  const w = window.open('','_blank');

  if(!w){

    alert(
      'Permita a abertura de uma nova janela para gerar o documento.'
    );

    return;

  }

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

      <p>
        Data: ${new Date().toLocaleDateString('pt-BR')}
      </p>

      <h3>01. Identificação do cliente</h3>

      <p>Cliente: ${esc(cliente.nome)}
Empresa: ${esc(cliente.empresa || 'Não informada')}
Cidade / UF: ${esc(cliente.cidade || 'Não informada')}
WhatsApp: ${esc(cliente.whatsapp)}
E-mail: ${esc(cliente.email || 'Não informado')}</p>

      <h3>02. Informações do projeto</h3>

      <p>Tipo de projeto: ${esc(cliente.tipo)}
Área comercial: ${esc(cliente.area || 'A definir')} m²
Observações: ${esc(cliente.obs || 'Não informadas')}</p>

      <h3>03. Mobiliários selecionados</h3>

      ${itens.map((p,i) => `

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

      <p class="aviso">

        Documento preliminar, sem caráter de orçamento
        ou pedido comercial. Dimensões, quantidades,
        acabamentos e configurações sujeitos à validação
        técnica da Gondopar.

      </p>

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

/* INTEGRAÇÃO COM OS CARDS DO CATÁLOGO */

function integrar(){

  document.querySelectorAll(
    '#gradeProdutos .card'
  ).forEach(card => {

    if(card.dataset.selReady){
      return;
    }

    const titulo = card.querySelector('h3');

    if(!titulo){
      return;
    }

    const nome = titulo.textContent;

    const pagina = card.getAttribute('href');

    if(!pagina){
      return;
    }

    const artigo = document.createElement('article');

    artigo.className = card.className;

    artigo.dataset.selReady = '1';

    const link = document.createElement('a');

    link.href = pagina;

    link.className = 'sel-card-link';

    const imagem = card.querySelector('.card-imagem');

    if(imagem){

      link.append(imagem);

    }

    artigo.append(link);

    const conteudo = card.querySelector('.card-conteudo');

    const abrirLink = conteudo.querySelector('.abrir');

    if(abrirLink){

      const a = document.createElement('a');

      a.href = pagina;

      abrirLink.replaceWith(a);

      a.append(abrirLink);

    }

    /* BOTÃO DE CONFIGURAÇÃO */

    const b = document.createElement('button');

    b.type = 'button';

    b.className = 'sel-add';

    b.textContent = 'Configurar e selecionar';

    b.onclick = () => configurar({

      nome,

      pagina

    });

    conteudo.append(b);

    artigo.append(conteudo);

    card.replaceWith(artigo);

  });

}

/* MANTER FUNCIONAMENTO DOS FILTROS E PESQUISA */

const grade = document.getElementById('gradeProdutos');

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
