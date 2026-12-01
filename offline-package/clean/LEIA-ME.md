# Raiz Local — edição inicial limpa

Versão para começar do zero. Não contém os dados financeiros da família nem depende do Supabase.

## Windows

O instalador cria o atalho `Raiz - Inicial`, sem acentos no nome, e prepara `Documentos\Raiz-Backup-Inicial`. O app grava automaticamente `raiz-dados.json` nessa pasta e atualiza `raiz-dados.anterior.json` como cópia anterior. A versão Windows escreve direto no sistema de arquivos, sem pedir autorização do navegador ao reabrir. Use **Trocar pasta** dentro do app para escolher outro destino.

Para usar sem instalador, extraia `Raiz-Windows-Comecar-do-Zero.zip` e abra `Raiz.exe`. Ele prepara a mesma pasta padrão de dados.

## Android

A pasta `android` contém a PWA limpa para Chrome Android. O arquivo `android\Raiz-Android-PWA-Limpa.zip` tem os arquivos para publicar em um endereço HTTPS; siga `android\LEIA-ME-ANDROID.md`. Não é APK. O app pode trabalhar offline depois do primeiro carregamento, e os dados ficam locais ao aparelho. Use JSON para backup e transferência para outro aparelho.
