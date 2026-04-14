// ==UserScript==
// @name         Double Space = Enter + Auto Click Save
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Dois toques rápidos na barra de espaço simulam Enter e clicam automaticamente no botão "Salvar" se ele for focado após o Enter virtua, corrige o erro dos botoes não clicaveis pelo css ruim.
// @author       Magma
// @match      *://staging.retaguarda.app/*
// Usa *:// para garantir compatibilidade com diferentes protocolos (http e https),
// evitando falhas em ambientes onde o protocolo pode variar.
//Se o código não funcionar, verifique utilizando o match como *:// /* . Caso funcionar em outros matchs, o problema está
//no match e não na lógica.
// O /* no final garante que o script seja executado em todas as rotas da aplicação e conteiners
// o que é essencial para frameworks SPA que mudam o conteúdo dinamicamente sem recarregar a página.

// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    let lastSpaceTime = 0;

    window.addEventListener('keydown', function (e) {
        if (e.code === 'Space') {
            const now = Date.now();

            if (now - lastSpaceTime < 300) {
                const activeEl = document.activeElement;

                // Simula pressionar Enter no campo atual
                if (activeEl) {
                    ['keydown', 'keypress', 'keyup'].forEach(eventType => {
                        const enterEvent = new KeyboardEvent(eventType, {
                            key: 'Enter',
                            code: 'Enter',
                            keyCode: 13,
                            which: 13,
                            bubbles: true,
                        });
                        activeEl.dispatchEvent(enterEvent);
                    });
                }

                // Aguarda um pequeno delay e tenta clicar no botão se ele for um "Salvar"
                setTimeout(() => {
                    const newActive = document.activeElement;
                    if (
                        newActive &&
                        (newActive.tagName === 'BUTTON' || newActive.tagName === 'INPUT') &&
                        /salvar|confirmar|ok/i.test(newActive.textContent || newActive.value)
                    ) {
                        newActive.click();
                    }
                }, 100);

                e.preventDefault(); // Evita inserir espaço no campo
                lastSpaceTime = 0;
            } else {
                lastSpaceTime = now;
            }
        }
    });
})();
