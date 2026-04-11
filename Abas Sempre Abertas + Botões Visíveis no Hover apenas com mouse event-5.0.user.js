// ==UserScript==
// @name         Abas Sempre Abertas + Botões Visíveis no Hover apenas com mouse event
// @namespace    http://tampermonkey.net/
// @version      5.0
// @description  Mantém abas expandidas e mostra botões somente no hover da aba correspondente (UXaprimorado anti falso click).
// @author       Magma
// @match        https://staging.retaguarda.app/
// @grant        GM_addStyle
// ==/UserScript==

(function () {
    'use strict';

    const style = `
    .pnlTarefa .btnFecharTarefa,
    .pnlTarefa .btnAtualizarTarefa {
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.1s ease;
    }

    .pnlTarefa:hover .btnFecharTarefa,
    .pnlTarefa:hover .btnAtualizarTarefa {
        opacity: 1 !important;
        pointer-events: auto !important;
    }
    `;

    if (typeof GM_addStyle !== 'undefined') {
        GM_addStyle(style);
    } else {
        const css = document.createElement('style');
        css.textContent = style;
        document.head.appendChild(css);
    }

    function aplicarEstiloForcado(aba) {
        if (!aba || aba.dataset._expandida === 'true') return;

        aba.dataset._expandida = 'true';
         aba.style.transition = 'none';
        aba.style.animation = 'none';
        aba.style.height = 'auto';
        aba.style.opacity = '1';
         aba.style.visibility = 'visible';
        aba.style.maxHeight = 'none';
        aba.style.overflow = 'visible';
    }

    function monitorarAbas() {
        const abas = document.querySelectorAll('div.pnlTarefa[status="ativo"]');
        abas.forEach(aplicarEstiloForcado);
    }

    setInterval(monitorarAbas, 100);
})();
