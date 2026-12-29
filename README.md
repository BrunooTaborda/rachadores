# Rachadores

Site para dividir gastos com amigos, sem limite de lançamentos. A página fica no Cloudflare Pages e os dados no Firestore (Firebase).

## Ligar o banco

1. Em console.firebase.google.com, crie um projeto no plano gratuito (Spark).
2. Abra Firestore Database, crie um banco no modo de produção, na região de São Paulo (southamerica-east1).
3. Na aba Regras, cole o conteúdo de `firestore.rules` e publique.
4. Nas configurações do projeto, adicione um app da Web e copie só o bloco `const firebaseConfig = { ... };`.
5. Cole esse bloco em `config.js`, no lugar do que está lá.

A `apiKey` do Firebase para a Web não é senha e pode ficar pública. O que protege os dados são as regras e o código do link do grupo.

## Avisos no celular

O código em `avisos/worker.js` roda em um Worker gratuito do Cloudflare, com um KV ligado no nome `CHAVES`. A chave que assina os avisos nasce dentro do KV e não passa por este repositório. O endereço do Worker vai em `avisosUrl`, no `config.js`.

## Hospedar

O site fica no Cloudflare Pages (projeto `rachadores-app`), enviado direto pelo painel: `index.html`, `config.js`, `sw.js`, `manifest.json` e `icon.png`.

## Cuidados

- Quem tiver o link de um grupo vê e edita esse grupo.
- Os nomes são escolhidos por cada um, sem senha.
- A cotação vem do projeto aberto currency-api e pode ser corrigida em cada gasto.
