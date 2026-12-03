# XTEC Restaurante — aplicativo em React Native

Versão mobile do sistema de gestão do restaurante, feita com **React Native + Expo**
(Expo Router para a navegação). O app usa o mesmo banco MySQL e as mesmas regras do
sistema web: ele conversa com o PHP pela API `backend/api/app.php`.

## O que o app faz

| Tela | Quem acessa |
| --- | --- |
| Login e cadastro com código de convite | todos |
| Início (resumo do dia, gráfico de 7 dias, alertas) | todos (valores financeiros só para quem tem permissão) |
| Pedidos (comandas, etapas, novo pedido) | todos |
| Cardápio (itens, preços, disponibilidade) | nível 2 conforme o cargo, gerente e admin |
| Estoque (entradas, saídas, validade, mínimo) | cozinheiro nível 2, gerente e admin |
| Clientes | atendente/entregador nível 2, gerente e admin |
| Fluxo de caixa | gerente e admin |
| Empresa e equipe | gerente e admin (só o admin muda o nível de acesso) |
| Convidar funcionário (gera código e compartilha) | gerente e admin |
| Configurações (conta, senha, notificações, operação) | todos |

As permissões são as mesmas do site: **nível 1** vê só pedidos, **nível 2** depende do
cargo e **nível 3** tem acesso total. Quem confere isso é o servidor, então
mesmo que alguém altere o app, a API recusa o que o usuário não pode ver.

## Como rodar

Pré-requisitos: Node.js 20+, o WampServer rodando o projeto e o app **Expo Go** no
celular (Play Store / App Store).

1. No MySQL, execute de novo `database/migracao_crud.sql` e depois
   `database/procedures_crud.sql`.
2. Descubra o IP do computador na rede (no Windows: `ipconfig`, campo "Endereço IPv4").
3. Instale as dependências e inicie o app:

   ```bash
   cd mobile
   npm install
   npx expo start
   ```

4. Leia o QR Code com o Expo Go. O celular e o computador precisam estar **no mesmo Wi-Fi**.
5. Na tela de login, toque em **Servidor** e informe o endereço da API, por exemplo:
   `http://192.168.0.10/TCC_2026_Sistema_Restaurantes/backend/api/app.php`
   (troque pelo IP do seu computador). O botão "Testar e salvar" confirma se deu certo.

Para testar no navegador, pressione `w` no terminal do `npx expo start`.

> O endereço padrão fica em `app.json` → `expo.extra.apiUrl`.
> Se o celular não conectar, libere o Apache no firewall do Windows e, no WampServer,
> deixe o servidor "Online" (acesso pela rede).

## Estrutura

```
mobile/
├── app/                     telas (cada arquivo é uma rota do Expo Router)
│   ├── login.jsx, cadastro.jsx
│   └── (painel)/            área logada
│       ├── (abas)/          Início, Pedidos, Cardápio, Mais
│       └── pedido, estoque, clientes, fluxo, empresa, convidar, configuracoes
└── src/
    ├── api.js               chamadas HTTP para backend/api/app.php
    ├── auth.js              login, token e permissões do usuário
    ├── useDados.js          carrega dados e recarrega ao voltar para a tela
    ├── tema.js, formatos.js cores e formatação (moeda, datas)
    └── componentes/         botões, campos, cartões, folhas (modais) etc.
```

## Como funciona a autenticação

O login devolve um **token assinado (HMAC-SHA256)** válido por 7 dias, guardado no
armazenamento seguro do celular (`expo-secure-store`). Cada requisição envia o token
no cabeçalho `X-Auth-Token`. A chave secreta é criada sozinha em
`backend/config/app_segredo.php` (fora do Git). A cada chamada o servidor relê o usuário no
banco, então um funcionário desativado ou com nível alterado perde o acesso na hora.
