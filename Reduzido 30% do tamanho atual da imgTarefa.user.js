// ==UserScript==
// @name         Reduzido 30% do tamanho atual da imgTarefa
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Reduz .imgTarefa para 30%, centraliza e ajusta o lblTarefa também
// @author       Magma
// @match        *://*/* //qualquer
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    function aplicarEstilos() {
        const estilo = document.createElement('style');
        estilo.innerHTML = `
            .imgTarefa {
                transform: scale(0.7);
                transform-origin: center center;
                display: block;
                margin: 0 auto;
            }

            .lblTarefa {
                display: block;
                text-align: center;
                margin-top: 2px;
                font-size: 1rem;
            }
        `;
        document.head.appendChild(estilo);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', aplicarEstilos);
    } else {
        aplicarEstilos();
    }
})();
