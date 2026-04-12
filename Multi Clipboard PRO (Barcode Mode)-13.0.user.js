// ==UserScript==
// @name         Multi Clipboard PRO (Barcode Mode)
// @namespace    http://tampermonkey.net/
// @version      13.0
// @match        staging.retaguarda.app/**SEU-DOMINIO**/produtos/revenda
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

(function () {
    'use strict';

    const CONFIG = {
        STORAGE_KEY: 'mc_clipboard',
        MAX_ITEMS: 20,
        AUTO_REMOVE_TIME: 15000,   // 15s após clique em itens clicados
        IDLE_REMOVE_TIME: 120000   // 2 min sem clique (evita acúmulo em outros conteiners)
        //Os erros nos diversos conteiners podem ser resolvidos adicionando o nome do conteiner no @match (Por favor, consultar corretamente os nomes
    };

    if (window.__MC_ACTIVE__) return;
    window.__MC_ACTIVE__ = true;

    let state = {
        list: GM_getValue(CONFIG.STORAGE_KEY, []).map(i => ({
            ...i,
            copied: i.copied || false,
            copiedAt: i.copiedAt || 0,
            createdAt: i.createdAt || Date.now(),
            double: false,
            pinned: i.pinned || false,
            duplicate: false
        })),
        popup: null,
        lastCtrl: 0,
        lastClick: { index: null, time: 0 }
    };

    function save() {
        GM_setValue(CONFIG.STORAGE_KEY, state.list);
    }

    function syncPopup() {
        if (state.popup && !state.popup.closed) {
            state.popup.postMessage({ type: 'render', list: state.list }, '*');
        }
    }

    function reorder() {
        state.list.sort((a, b) => b.pinned - a.pinned);
    }

    function addItem(text) {
        if (!text) return;

        if (state.list.length >= CONFIG.MAX_ITEMS) {
            alert('Limite de 20 itens atingido!');
            return;
        }

        if (state.list[0]?.text === text) return;

        state.list = state.list.filter(i => i.text !== text);

        state.list.unshift({
            id: Date.now(),
            text,
            copied: false,
            copiedAt: 0,
            createdAt: Date.now(),
            double: false,
            pinned: false,
            duplicate: false
        });

        reorder();
        save();
        syncPopup();
    }

    function removeItem(index) {
        state.list.splice(index, 1);
        save();
        syncPopup();
    }

    function togglePin(index) {
        state.list[index].pinned = !state.list[index].pinned;
        reorder();
        save();
        syncPopup();
    }

    function clearAll() {
        if (!confirm('Tem certeza que deseja limpar tudo?')) return;
        state.list = state.list.filter(i => i.pinned);
        save();
        syncPopup();
    }

    function markCopied(index) {
        const now = Date.now();
        const current = state.list[index];
        const lastItem = state.list[state.lastClick.index];

        if (state.lastClick.index !== null && lastItem && lastItem.text === current.text) {
            state.list.forEach(i => i.duplicate = false);
            current.duplicate = true;
            current.double = false;
        }
        else if (state.lastClick.index !== null && state.lastClick.index !== index && now - state.lastClick.time < 1500) {
            state.list.forEach(i => i.double = false);
            current.double = true;
            current.duplicate = false;
        }

        current.copied = true;
        current.copiedAt = now;

        current.createdAt = now;

        state.lastClick = { index, time: now };

        save();
        syncPopup();
    }

   
    // AUTO CLEANUP CORRIGIDO
    setInterval(() => {
        const now = Date.now();
        const before = state.list.length;

        state.list = state.list.filter(item => {
            if (item.pinned) return true;

            //  Se clicado → só regra dos 15s
            if (item.copied) {
                return (now - item.copiedAt) < CONFIG.AUTO_REMOVE_TIME;
            }

            //  Se não clicado → regra dos 2 min
            return (now - item.createdAt) < CONFIG.IDLE_REMOVE_TIME;
        });

        if (before !== state.list.length) {
            save();
            syncPopup();
        }

    }, 1000);

    document.addEventListener('copy', () => {
        const txt = window.getSelection().toString().trim();
        if (txt) addItem(txt);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Control' && !e.repeat) {
            const now = Date.now();

            if (now - state.lastCtrl < 400) {
                openPopup();
                state.lastCtrl = 0;
            } else {
                state.lastCtrl = now;
            }
        }
    });

    window.addEventListener('message', (e) => {
        const msg = e.data;

        if (msg.type === 'copy') markCopied(msg.index);
        if (msg.type === 'remove') removeItem(msg.index);
        if (msg.type === 'clear') clearAll();
        if (msg.type === 'add') addItem(msg.text);
        if (msg.type === 'pin') togglePin(msg.index);
        if (msg.type === 'refresh') syncPopup();
    });

    function openPopup() {

        if (state.popup && !state.popup.closed) {
            state.popup.focus();
            syncPopup();
            return;
        }

        state.popup = window.open('', 'MC_POPUP', 'width=400,height=650');

        state.popup.document.write(`
        <html>
        <body style="background:#111;color:#fff;font-family:Arial;padding:10px;">
            <h3 id="title">Clipboard</h3>
            <input id="input" placeholder="Digite código..." style="width:100%;padding:6px;margin-bottom:8px;" />
            <div id="list"></div>
            <button onclick="send({type:'clear'})">Limpar tudo</button>

            <script>
                function send(msg){
                    window.opener.postMessage(msg, '*');
                }

                document.getElementById('input').addEventListener('keydown', (e)=>{
                    if(e.key==='Enter'){
                        send({type:'add',text:e.target.value});
                        e.target.value='';
                    }
                });

                window.addEventListener('message', (e)=>{
                    if(e.data.type==='render'){
                        render(e.data.list);
                    }
                });

                function render(list){
                    const el = document.getElementById('list');
                    const title = document.getElementById('title');

                    el.innerHTML='';

                    title.innerText = list.length === 19
                        ? ' Quase cheio (19/20)'
                        : 'Clipboard ('+list.length+'/20)';

                    list.forEach((item,i)=>{
                        const div=document.createElement('div');

                        const now = Date.now();

                        let color='#222';
                        let time = '';

                        //  MODO PÓS CLIQUE (15s)
                        if(item.copied){
                            const remaining = Math.max(0, 15 - Math.floor((now - item.copiedAt)/1000));
                            color = '#0f5132';
                            time = ' ['+remaining+'s]';
                        }
                        else {
                            //  MODO IDLE (120s)
                            const idleRemaining = Math.max(0, 120 - Math.floor((now - item.createdAt)/1000));
                            time = ' ['+idleRemaining+'s]';

                            if(idleRemaining <= 10){
                                const blink = Math.floor(Date.now()/300)%2;
                                color = blink ? '#ff0000' : '#222';
                            }
                        }

                        if(item.duplicate) color='#842029';
                        else if(item.double) color='#ffc107';

                        div.style.cssText = \`
                            background:\${color};
                            margin:5px;
                            padding:6px 80px 6px 10px;
                            cursor:pointer;
                            position:relative;
                            border-radius:6px;
                            font-size:13px;
                        \`;

                        div.innerText=item.text + time;

                        div.onclick=()=>{
                            navigator.clipboard.writeText(item.text);
                            send({type:'copy',index:i});
                        };

                        const actions=document.createElement('div');
                        actions.style.cssText = 'position:absolute;right:8px;top:50%;transform:translateY(-50%);display:flex;gap:6px;';

                        const pin=document.createElement('div');
                        pin.style.cssText = \`
                            width:16px;height:16px;border-radius:50%;
                            background:\${item.pinned ? '#fff' : '#555'};
                            cursor:pointer;
                        \`;

                        pin.onclick=(e)=>{
                            e.stopPropagation();
                            send({type:'pin',index:i});
                        };

                        const btn=document.createElement('div');
                        btn.innerText='×';
                        btn.style.cursor='pointer';

                        btn.onclick=(e)=>{
                            e.stopPropagation();
                            send({type:'remove',index:i});
                        };

                        actions.appendChild(pin);
                        actions.appendChild(btn);
                        div.appendChild(actions);
                        el.appendChild(div);
                    });
                }

                setInterval(()=>{
                    send({type:'refresh'});
                },1000);
            </script>
        </body>
        </html>
        `);

        setTimeout(syncPopup, 200);
    }

})();