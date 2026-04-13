// ==UserScript==
// @name         Double Space = Enter + Auto Click Save
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Dois toques rápidos na barra de espaço simulam Enter e clicam automaticamente no botão "Salvar" se ele for focado após o Enter virtua, corrige o erro dos botoes não clicaveis pelo css ruim.
// @author       Magma
// @match      *://staging.retaguarda.app/*
// Use *:// em vez de https:// porque o framwordk mudam o contexto de execução.
// Com https:// específico, o script pode até aparecer ativo, mas não funcionar corretamente.
// O *:// força um modo de injeção
// O /* no final cobre todos os conteiners e rotas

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
