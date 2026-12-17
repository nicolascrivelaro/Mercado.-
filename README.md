# Feirinha 🛒

Controle de gastos de mercado em família, sem planilha e sem digitar item por item.

A ideia é simples: você fotografa o cupom fiscal da compra, a IA lê a nota, soma os itens por categoria (mercearia, mistura, hortifruti, higiene, limpeza e outros), você confere os valores na tela e confirma. O lançamento entra no histórico do mês e dá pra ver quanto a família gastou em cada categoria.

Fiz esse projeto porque aqui em casa a gente queria entender pra onde ia o dinheiro do mercado, mas ninguém tinha paciência de lançar compra na mão.

## O que ele faz

- 📸 **Foto do cupom fiscal** — abre a câmera ou a galeria direto do celular
- 🤖 **Leitura com IA** — a imagem vai para a API da Anthropic (Claude), que devolve os totais já separados por categoria
- ✅ **Conferência antes de lançar** — os valores aparecem editáveis; nada entra sem você confirmar
- 👨‍👩‍👧 **Membros da família** — cada pessoa entra com seu nome e os lançamentos ficam identificados
- 📊 **Resumo do mês** — total gasto, quebra por categoria (com gráfico) e histórico de meses anteriores
- 🗑️ **Excluir lançamento** — errou, apaga

## Como funciona

```
Celular (foto do cupom)
        │
        ▼
Next.js (app + rotas de API)
        ├── /api/analyze       → manda a foto pra IA e recebe os totais por categoria
        ├── /api/transactions  → lista, cria e exclui lançamentos
        └── /api/users         → membros da família
        │
        ▼
Supabase (banco de dados)
```

- **Front-end:** Next.js 14 + React, pensado pra usar no celular
- **Back-end:** rotas de API do próprio Next.js
- **Banco:** Supabase (tabelas `users` e `transactions`)
- **IA:** API da Anthropic com visão — o prompt pede só os 6 totais por categoria, em formato fixo, pra resposta ser fácil de interpretar no código
- **Gráfico:** Recharts

As chaves ficam em variáveis de ambiente no servidor; nenhuma chave vai pro navegador nem pro repositório.

## Rodando localmente

Pré-requisitos: Node.js 18+ e um projeto no Supabase com as tabelas `users` e `transactions`.

```bash
npm install
cp .env.example .env.local   # preencha com suas chaves
npm run dev
```

Variáveis necessárias (veja `.env.example`):

| Variável | Pra quê |
|---|---|
| `ANTHROPIC_API_KEY` | leitura do cupom fiscal pela IA |
| `SUPABASE_URL` | endereço do projeto no Supabase |
| `SUPABASE_ANON_KEY` | chave de acesso ao banco |

## Limitações conhecidas

Esse é um projeto pessoal, feito pra uso em família, e tem limitações que eu conheço:

- **Sem autenticação de verdade** — a "entrada" é só escolher o nome na tela. Pra uso público, o próximo passo seria login de verdade (ex.: Supabase Auth) com regras de acesso (RLS) por família.
- **As rotas de API não verificam quem está chamando** — pelo mesmo motivo acima. Em produção aberta, isso precisaria de autenticação e validação nas rotas.
- **A IA pode errar a leitura** — por isso a tela de conferência existe: o valor só é lançado depois que a pessoa confirma.
- **Componente único grande** — a interface inteira está em `components/FeirinhaApp.jsx`. Funciona, mas separar em componentes menores facilitaria manter.

## Status

Projeto pessoal em pausa — funciona para o uso que foi feito, e a lista acima é o roteiro se eu voltar a mexer nele.

---

Feito por [Nicolas Crivelaro](https://github.com/nicolascrivelaro) · Bauru/SP
