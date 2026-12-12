// ==UserScript==
// @name         estoque de todos os produtos da nota (tecla ESC)
// @namespace    Banco Safra User Request
// @version      2.2
// @description  ESC na entrada de mercadoria mostra o estoque embaixo do ID, ESC de novo esconde. So consulta, nao mexe em nada.
// @match        https://prod.retaguarda.app/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const URL_PROD = location.origin + '/' + location.pathname.split('/')[1] + '/produtos';
    const CHAVE = 'magma_estoque_nota_v2';
    const HORAS = 6;     //depois disso o que foi lido nao vale mais
    const JUNTOS = 20;   //a tela tem uns 13 itens, vai tudo de uma vez

    let lidos = {};
    try {
        const antes = JSON.parse(localStorage.getItem(CHAVE)) || {};
        for (const id in antes) {
            if (antes[id] && Date.now() - antes[id].em < HORAS * 3600000) lidos[id] = antes[id];
        }
    } catch (e) {}   //guardado veio quebrado, le tudo de novo

    let ligado = sessionStorage.getItem(CHAVE + '_on') === '1';
    let form, formHora = 0, buscandoForm;
    let timerSalvar, timerPintar, observer, barra;
    let rodando = 0, sessaoCaiu = false;
    const fila = [], naFila = new Set(), comErro = new Set();

    const html = (t) => new DOMParser().parseFromString(t, 'text/html');
    const simples = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

    function salvar() {
        clearTimeout(timerSalvar);
        timerSalvar = setTimeout(() => {
            try { localStorage.setItem(CHAVE, JSON.stringify(lidos)); } catch (e) {}
        }, 300);
    }

    //produtos e asp.net, sem o form da pagina (viewstate etc). a pesquisa nao vai.
    //pega uma vez e usa por 5 min
    function pegarForm() {
        if (form && Date.now() - formHora < 300000) return Promise.resolve(form);
        if (!buscandoForm) {
            buscandoForm = fetch(URL_PROD, { credentials: 'same-origin', signal: AbortSignal.timeout(45000) })
                .then(async (r) => {
                    const doc = html(await r.text());
                    const f = doc.querySelector('form');
                    if (r.url.includes('/expirou/') || !f || !doc.getElementById('contentBody_btnPesquisar')) throw new Error('sessao');
                    formHora = Date.now();
                    form = { doc, f };
                    return form;
                })
                .finally(() => { buscandoForm = null; });
        }
        return buscandoForm;
    }

    async function buscar(id) {
        const { doc, f } = await pegarForm();
        const el = (nome) => doc.getElementById('contentBody_' + nome);
        const dados = new FormData(f);
        dados.set(el('txtIdProdutoCodigo').name, id);
        dados.set(el('ddlSituacao').name, '2');   //todas, senao produto desativado nao aparece
        dados.set(el('btnPesquisar').name, el('btnPesquisar').value);

        const r = await fetch(URL_PROD, {
            method: 'POST',
            credentials: 'same-origin',
            signal: AbortSignal.timeout(45000),
            body: new URLSearchParams([...dados].filter(([, v]) => typeof v === 'string')),
        });
        const pag = html(await r.text());
        if (r.url.includes('/expirou/')) {
            form = null;
            throw new Error('sessao');
        }

        const grade = pag.querySelector('table.gridView');
        const linhas = grade ? [...grade.querySelectorAll('tr.gridView_Row')] : [];
        if (!linhas.length) return { achou: false };

        // o estoque nao esta nos td, esta nas divs de rolagem da grade
        const titulos = [...grade.querySelectorAll('.gridView_Scroll_Header')].map((d) => simples(d.textContent));
        const colEstoque = titulos.indexOf('estoque');
        const colDesc = titulos.findIndex((t) => t.startsWith('descricao'));
        const corpo = [...grade.querySelectorAll('.gridView_Scroll_Linha')].filter((l) => !l.querySelector('.gridView_Scroll_Header'));
        if (colEstoque < 0 || !corpo.length) throw new Error('layout');

        // as vezes volta mais de um, pega a linha do ID certo
        const n = linhas.findIndex((tr) => [...tr.children].some((td) => td.textContent.trim() === id));
        const celulas = (corpo[n] || corpo[0]).children;
        return {
            achou: true,
            estoque: celulas[colEstoque]?.textContent.trim() || '',
            descricao: celulas[colDesc]?.textContent.trim() || '',
        };
    }

    function pedir(id) {
        if (naFila.has(id) || lidos[id]) return;
         naFila.add(id);
        fila.push(id);
        puxar();
    }

    function puxar() {
        while (rodando < JUNTOS && fila.length) {
            const id = fila.shift();
            rodando++;
            buscar(id)
                .then((res) => {
                    lidos[id] = { ...res, em: Date.now() };
                    salvar();
                })
                .catch((e) => {
                    comErro.add(id);
                    if (e.message === 'sessao') sessaoCaiu = true;
                })
                .finally(() => {
                    rodando--;
                    naFila.delete(id);
                    puxar();
                    agendar();
                });
        }
        aviso();
    }

    function idsNaTela() {
        const achados = [];
        for (const td of document.querySelectorAll('td')) {
            //le o numero sem contar o "Est." que a gente mesmo colocou
            const texto = [...td.childNodes].filter((n) => !n.classList?.contains('magma-est')).map((n) => n.textContent).join('').trim();
            if (!/^\d{3,9}$/.test(texto)) continue;

            const tr = td.parentElement;
            const tabela = td.closest('table');
            const topo = tabela && (tabela.querySelector('tr.gridView_Header') || tabela.rows[0]);
            const titulo = topo && topo !== tr && topo.children[[...tr.children].indexOf(td)];
            const colunaId = titulo && simples(titulo.textContent) === 'id';
            const eanDoLado = /^\d{8}/.test(td.nextElementSibling?.textContent.trim() || '');
            if (colunaId || eanDoLado) achados.push({ td, id: texto });
        }
        return achados;
    }

    const telaDeNota = () => /\/(entradas|impnfe)/i.test(location.pathname) || /Importa[çc][ãa]o de Nota Fiscal/i.test(document.body.textContent);

    function pintar() {
        if (!ligado || !telaDeNota()) return;

        for (const { td, id } of idsNaTela()) {
            let tag = td.querySelector(':scope > .magma-est');
            if (!tag) {
                tag = document.createElement('span');
                tag.className = 'magma-est';
                tag.style.cssText = 'display:block;font:bold 10px/1.2 Arial,sans-serif;white-space:nowrap;margin-top:1px;';
                td.appendChild(tag);
            }

            const p = lidos[id];
            let txt = 'Est. ...', cor = '#999', dica = '';
            if (p && !p.achou) {
                txt = 'Est. ?';
                cor = '#e6b800';
                dica = 'Produto nao encontrado';
            } else if (p) {
                const qtd = parseFloat(p.estoque.replace(/\./g, '').replace(',', '.'));
                txt = 'Est. ' + p.estoque.replace(/,000$/, '');
                cor = qtd > 0 ? '#7CFC8A' : '#ff6b6b';
                dica = p.descricao + ' - estoque no Saurus';
            } else if (comErro.has(id)) {
                txt = 'Est. erro';
                cor = '#ff6b6b';
                dica = 'Nao consegui ler; aperte ESC duas vezes para tentar de novo';
            } else {
                pedir(id);
            }

            if (tag.textContent !== txt) tag.textContent = txt;
            tag.style.color = cor;
            tag.title = dica;
        }

        aviso();
        observer?.takeRecords();   //senao o que acabou de ser escrito chama o observer de novo
    }

    //caixinha no canto enquanto le
    function aviso() {
        if (!ligado || (!naFila.size && !sessaoCaiu)) {
            if (barra) barra.style.display = 'none';
            return;
        }
        if (!barra) {
            barra = document.createElement('div');
            barra.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483647;background:#111;color:#fff;border:1px solid #3a3a3a;' +
                'border-radius:6px;padding:5px 10px;font:12px Arial,sans-serif;pointer-events:none;box-shadow:0 3px 10px rgba(0,0,0,.5)';
            document.body.appendChild(barra);
        }
        barra.textContent = sessaoCaiu ? 'Sessao do Saurus expirou: recarregue a pagina' : 'Lendo estoque... faltam ' + naFila.size;
        barra.style.display = 'block';
    }

    function agendar() {
        clearTimeout(timerPintar);
        timerPintar = setTimeout(pintar, 350);
    }

    function vigiar() {
        if (observer) return;
        observer = new MutationObserver(() => ligado && agendar());
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    function esconder() {
        document.querySelectorAll('.magma-est').forEach((x) => x.remove());
        aviso();
    }

    function ligaDesliga() {
        ligado = !ligado;
        sessionStorage.setItem(CHAVE + '_on', ligado ? '1' : '0');
        if (!ligado) return esconder();
         comErro.clear();
        sessaoCaiu = false;
        vigiar();
        pintar();
    }

    function tecla(e) {
        if (e.key !== 'Escape' && e.keyCode !== 27) return;

        const temId = idsNaTela().length > 0;
        //em algumas telas a nota abre num iframe,
        const quadro = [...document.querySelectorAll('iframe')].find((f) => /impnfe/i.test(f.getAttribute('src') || f.src) && f.getClientRects().length);

        if (quadro && !temId) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (e.type === 'keydown' && !e.repeat) quadro.contentWindow.postMessage({ magmaEstoque: 'alternar' }, location.origin);
            return;
        }

        if (!temId || !telaDeNota()) return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; 
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type === 'keydown' && !e.repeat) ligaDesliga();
    }
    ['keydown', 'keypress', 'keyup'].forEach((t) => window.addEventListener(t, tecla, true));

    window.addEventListener('message', (e) => {
        if (e.origin === location.origin && e.data?.magmaEstoque === 'alternar' && idsNaTela().length) ligaDesliga();
    });

    //concluiu a importacaão o estoque muda, joga fora o que foi lido
    window.addEventListener('click', (e) => {
        const botao = e.target.closest?.('a,button,input,div,span');
        if (!botao) return;
        const nome = simples(botao.value || botao.textContent);
        if (nome.length >= 40 || !nome.includes('concluir importacao')) return;

        lidos = {};
        try { localStorage.removeItem(CHAVE); } catch (err) {}
        sessionStorage.removeItem(CHAVE + '_on');
        ligado = false;
        esconder();
    }, true);

    if (ligado) {
        vigiar();
        agendar();
    }
})();
