# TamperMonkey-Scripts
Melhoras do Sistema Saurus, nível de usuário.

Coleção de scripts personalizados para otimizar fluxos, automatizar ações e melhorar a experiência em interfaces web no sistema saurus.
@match https://staging.retaguarda.app/

Altere para o domínio correto do seu ambiente e em caso de conteiners, modifique o modulo do ambiente que deseja que o código rode.
Exemplo: https://staging.retaguarda.app/**seu domínio**/conteiner1/subconteiner1/

Neste caso>>
 
Multi Clipboard (ideal para dois monitores)

Sistema avançado de múltiplos copiadores, ideal para fluxos rápidos sem a necessidade de navegar entre os separadores.

IMPORTANTE:
 O script NÃO funcionará corretamente sem o ajuste dos conteiners, verifique os nomes corretos para cada uso apertando F12 no seu navegador

//
 Redução de Imagens (30%)

Reduz automaticamente o tamanho de elementos visuais na tela para melhorar visualização e produtividade.

ATENÇÃO:

@match *://*/*


 sso faz o script rodar em TODOS os sites.

Recomenda-se alterar para o domínio ou conteiner específico.
///

 Abas Sempre Abertas + Botões Visíveis

Mantém elementos essenciais sempre visíveis e melhora a navegação com hover controlado. Parece algo bobo, mas além de tornar a navegação
mais rápida sem precisar esperar a animação longa, evita o erro de click errado no x e atualizar, que aparecem JUNTOS com o mouse event

///

/// Boas práticas

* Sempre utilize `@match` específico
* Use o domínio e conteiner
* Teste scripts em ambiente controlado antes de uso em produção, não revisei em todos navegadores e nem testei em todos conteiners.


// Instalação

1-Instale a extensão Tampermonkey
2- Crie um novo script
3- Cole o código desejado
4- Ajuste o `@match` conforme seu domínio ou conteiner
5- Salve

///


Esses scripts foram feitos para uso específico.
Adapte conforme sua necessidade antes de utilizar em produção.
