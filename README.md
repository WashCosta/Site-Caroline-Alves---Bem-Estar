# Carolyne Alves - Bem Estar

Site de agendamento de massoterapia com:

- indicação de massagem pelo que a cliente está sentindo;
- agendamento avulso e pacote com desconto de até 10%;
- no pacote, a cliente escolhe o dia e o horário de **cada sessão**
  (podem ser dias diferentes), com um sinal só;
- sinal fixo pela Ton: R$ 50 na avulsa e R$ 100 no pacote;
- todos os horários segurados por 30 minutos enquanto a cliente paga o sinal;
- confirmação somente depois que a profissional confere o sinal no painel;
- alerta de demanda para sábado e domingo;
- painel da profissional com agenda, disponibilidade, massagens,
  financeiro, despesas e exportação em CSV;
- login da profissional por e-mail e senha (Supabase Auth).

O site é feito em HTML, CSS e JavaScript puro. A Netlify hospeda o site e
o Supabase guarda os dados e o login.

## Estrutura dos arquivos

```text
index.html          página do site e do painel
style.css           visual (rosé #d7b2b2)
script.js           lógica do site e do painel
config.js           endereço e chave pública do Supabase (você preenche)
config.example.js   modelo do config.js
netlify.toml        configuração da Netlify
supabase/schema.sql banco de dados completo, com dados iniciais
supabase/migracao-pacote-todos-os-dias.sql
                    atualização do banco que já está no ar (pacote com
                    um dia/horário para cada sessão)
supabase/migracao-pacote-parte-1.sql (e parte-2, parte-3)
                    a mesma migração dividida em 3 pedaços menores,
                    para colar pelo celular se o arquivo inteiro travar
```

## Atualização: cliente escolhe todos os dias do pacote

Para quem **já tem o site no ar** (Netlify + Supabase funcionando).
Não precisa recriar nada e nenhum agendamento é apagado.

### 1. Rodar a migração no Supabase (primeiro o banco)

1. Abra o Supabase, vá em **SQL Editor** e clique em **New query**.
2. Abra o arquivo `supabase/migracao-pacote-todos-os-dias.sql`, copie
   **tudo**, cole no editor e clique em **Run**.
3. Se aparecer um aviso de segurança (RLS), clique no botão verde
   **Run and enable RLS**.
4. Tem que aparecer sucesso. Se o editor travar ao colar pelo celular,
   rode os arquivos `migracao-pacote-parte-1.sql`,
   `migracao-pacote-parte-2.sql` e `migracao-pacote-parte-3.sql`,
   um de cada vez, nesta ordem, cada um em uma **New query**.
   (Nesse caso, não rode o arquivo completo depois.)
5. Pode rodar a migração mais de uma vez sem problema: ela não apaga
   agendamentos, não muda preços/horários e não duplica nada.

O site antigo continua funcionando depois da migração, então não tem
pressa entre este passo e o próximo.

### 2. Substituir os arquivos no GitHub

No repositório do site, substitua **somente estes arquivos** pelos
novos deste pacote:

- `index.html`
- `script.js`
- `style.css`
- `README.md`
- `supabase/schema.sql`
- `supabase/migracao-pacote-todos-os-dias.sql` (arquivo novo)
- `supabase/migracao-pacote-parte-1.sql` (arquivo novo)
- `supabase/migracao-pacote-parte-2.sql` (arquivo novo)
- `supabase/migracao-pacote-parte-3.sql` (arquivo novo)

**Não substitua o `config.js`**: ele já está com o endereço e a chave
do seu Supabase. O `config.js` deste pacote vem com valores de exemplo
e, se for por cima, o site desconecta do banco. Os arquivos
`config.example.js` e `netlify.toml` também não mudaram.

Depois do commit, a Netlify publica sozinha em cerca de um minuto.
Não precisa mexer em nada na Netlify.

### 3. Testar um pacote com 4 sessões em dias diferentes

1. Abra o site atualizado (se aparecer a versão antiga, feche a aba e
   abra de novo).
2. Vá em **Pacote com desconto** e monte um pacote com 4 sessões
   (pode misturar as massagens). Confira o desconto de 10% e o sinal
   único de R$ 100 no resumo.
3. Escolha um dia e um horário para **cada** uma das 4 sessões, em
   dias diferentes. Tente repetir o mesmo horário em duas sessões:
   o site não deixa.
4. Preencha nome e WhatsApp, aceite as regras e aperte
   **Reservar e pagar o sinal**. A tela mostra as 4 datas seguradas
   por 30 minutos. **Não pague de verdade** neste teste.
5. Aperte **Já paguei o sinal**, confirme o WhatsApp e veja que a tela
   diz **aguardando confirmação**, listando as 4 datas. Nenhuma
   mensagem é enviada nessa hora.
6. Entre na **Área da profissional**: o pacote aparece uma vez só na
   agenda, com as 4 sessões listadas. Aperte **Confirmar sinal
   recebido** e confira que o botão de WhatsApp monta a confirmação
   com **todas as datas**.
7. No **Financeiro**, confira que o pacote entrou uma vez só no total
   (não multiplicado por 4).
8. Para limpar o teste, use **Cancelar pacote inteiro** na agenda:
   todos os horários são liberados de uma vez.

## Passo 1: criar o projeto no Supabase

1. Entre em https://supabase.com e crie uma conta (pode entrar com o GitHub).
2. Clique em **New project**.
3. Nome do projeto: `carolyne-alves-bem-estar`.
4. Crie uma senha forte para o banco e guarde essa senha em lugar seguro.
   Ela é a senha do banco, **não** é a senha de login da Carolyne.
5. Escolha a região mais perto do Brasil (South America, se aparecer).
6. Clique em **Create new project** e espere terminar de criar.

## Passo 2: criar o banco de dados

1. No menu do Supabase, abra **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `supabase/schema.sql` deste projeto, copie **tudo**
   e cole no editor.
4. Clique em **Run**.
5. Se aparecer "Success", o banco foi criado já com as 5 massagens,
   os preços, os links da Ton, o endereço, o WhatsApp e os horários
   (segunda a sexta, 08h às 18h; sábado e domingo fechados).
   O `schema.sql` já inclui o pacote com um dia/horário para cada
   sessão, então numa instalação nova **não** precisa rodar a migração.

## Passo 3: criar o login da Carolyne

1. No Supabase, abra **Authentication** e depois **Users**.
2. Clique em **Add user** e escolha **Create new user**.
3. Coloque o e-mail da Carolyne e uma senha para ela.
   Marque a opção de confirmar o e-mail automaticamente, se aparecer
   (**Auto Confirm User**).
4. Clique em **Create user**.
5. Agora autorize esse usuário a entrar no painel. Abra o **SQL Editor**,
   cole o comando abaixo trocando o e-mail pelo e-mail dela e clique em **Run**:

```sql
insert into public.admin_users (user_id, email)
select id, email from auth.users
where email = 'email-da-carolyne@exemplo.com'
on conflict (user_id) do nothing;
```

6. Desative o cadastro público, para nenhuma cliente criar conta:
   em **Authentication**, abra **Sign In / Providers** (ou **Settings**,
   conforme a versão da tela) e desligue **Allow new users to sign up**.

A senha dela fica guardada no Supabase. **Nunca coloque a senha no código**
e não precisa mandar a senha para ninguém.

## Passo 4: ligar o site ao Supabase

1. No Supabase, abra **Project Settings** e depois **API**
   (em telas novas pode estar em **Settings → API Keys**).
2. Copie o **Project URL** e a chave **anon public**.
3. Abra o arquivo `config.js` e troque os dois valores:

```js
window.SUPABASE_CONFIG = {
  url: "https://SEU-PROJETO.supabase.co",
  anonKey: "COLE-AQUI-A-ANON-KEY"
};
```

Sobre as chaves, para não ter dor de cabeça:

- A chave **anon** é pública por natureza. Ela pode ir no site e no GitHub.
  Quem protege os dados são as regras de segurança do banco (RLS) que já
  estão no `schema.sql`: cliente não lê dados de outras clientes,
  não vê o financeiro e não mexe na agenda.
- A chave **service_role** é secreta e passa por cima de toda a segurança.
  **Nunca** coloque a service_role no site, no GitHub ou na Netlify.
  Este projeto não precisa dela para nada.

## Passo 5: subir para o GitHub

1. Crie um repositório novo no GitHub, por exemplo `carolyne-alves-bem-estar`.
2. Suba todos os arquivos deste projeto para o repositório
   (pode arrastar os arquivos na tela **uploading an existing file**,
   ou usar `git add .`, `git commit` e `git push`).
3. Confira se o `config.js` já está com o Project URL e a anon key certos.

## Passo 6: publicar na Netlify

1. Entre em https://www.netlify.com e crie a conta entrando com o GitHub.
2. Clique em **Add new site** e depois em **Import an existing project**.
3. Escolha **GitHub** e selecione o repositório do site.
4. Nas configurações de publicação, deixe:
   - **Build command:** vazio (não precisa)
   - **Publish directory:** `.` (ponto)
5. Clique em **Deploy**. Em cerca de um minuto o site fica no ar em um
   endereço parecido com `carolyne-alves-bem-estar.netlify.app`.
6. Para mudar o nome do endereço: **Site settings → Change site name**.

Não precisa criar variáveis de ambiente na Netlify: a configuração pública
do Supabase fica no `config.js`, como explicado no Passo 4.

## Passo 7: avisar o Supabase qual é o endereço do site

Isso faz o link de "esqueci minha senha" voltar para o site certo.

1. No Supabase, abra **Authentication** e depois **URL Configuration**.
2. Em **Site URL**, coloque o endereço da Netlify,
   por exemplo `https://carolyne-alves-bem-estar.netlify.app`.
3. Em **Redirect URLs**, adicione o mesmo endereço.
4. Salve.

## Passo 8: testar tudo

1. Abra o site e faça um agendamento de teste como se fosse uma cliente.
   Teste também um **pacote com 4 sessões em dias diferentes**: escolha
   o dia e o horário de cada sessão e confira o desconto de 10%, o
   sinal único de R$ 100 e as 4 datas no resumo.
2. Confira se o botão de pagamento abre o link certo da Ton
   (R$ 50 avulsa, R$ 100 pacote).
3. Aperte **Já paguei o sinal**, confirme o WhatsApp e veja que a tela diz
   **aguardando confirmação**, com todas as datas do pacote.
   Nenhuma confirmação é enviada nessa hora.
4. Entre em **Área da profissional** com o e-mail e a senha da Carolyne.
5. Na agenda, confira o agendamento de teste com todas as sessões
   listadas, o relatório de sintomas e os valores (total, desconto,
   sinal, restante, 30% do espaço, 70% da profissional). No
   **Financeiro**, o pacote entra uma vez só.
6. Aperte **Confirmar sinal recebido**. Só agora aparecem os botões de
   enviar a confirmação (com todas as datas) e os lembretes no WhatsApp.
7. Cancele o agendamento de teste para liberar os horários
   (no pacote, **Cancelar pacote inteiro** libera todos de uma vez).

## Como funciona no dia a dia

1. A cliente responde "O que você está sentindo hoje?" ou escolhe direto
   a massagem ou o pacote.
2. Na avulsa, ela escolhe um dia e um horário. No pacote, ela escolhe
   o dia e o horário de **cada sessão** (podem ser dias diferentes; o
   site não deixa repetir o mesmo horário nem escolher horário já
   reservado ou bloqueado). O site segura **todos** os horários por
   30 minutos.
3. Ela paga o sinal pelo link da Ton (Pix sem taxa; no crédito, a taxa vai
   somada no valor que ela paga, para a Carolyne receber o sinal inteiro;
   débito fica desligado nos links).
4. Ela aperta **Já paguei o sinal** e confirma o WhatsApp dela.
   Isso **não** confirma a reserva e **não** envia mensagem nenhuma.
   O agendamento fica como "Sinal informado · conferir" no painel.
5. A Carolyne olha na Ton se o dinheiro caiu e aperta
   **Confirmar sinal recebido** no painel. Isso confirma a reserva
   inteira, com todas as sessões do pacote.
6. Só então ela envia a confirmação para a cliente com um toque no botão
   do WhatsApp (a mensagem lista **todas as datas** do pacote), e pode
   registrar o aviso no próprio WhatsApp.
7. O restante é pago na sessão (avulsa) ou todo na primeira sessão (pacote).
   Taxa de cartão é sempre por conta da cliente.

No painel, cada sessão do pacote aparece na agenda com seu dia e
horário. Dá para **remarcar uma sessão** ou **marcar uma sessão como
atendida** sem mexer nas outras. Já **recusar o sinal** e **cancelar**
valem para o pacote inteiro e liberam todos os horários. O financeiro
conta o pacote uma vez só: total, desconto, sinal, restante e a divisão
30% do espaço / 70% da profissional não são multiplicados pelas sessões.

### Fim de semana

Sábado e domingo começam fechados. Quando a cliente quer fim de semana,
ela deixa um alerta com nome e WhatsApp. No painel, em
**Alertas fim de semana**, os pedidos aparecem agrupados. Quando juntar
3 pessoas ou mais no mesmo fim de semana (número que dá para mudar em
**Configurações**), o grupo fica destacado. Aí a Carolyne decide se abre
a data em **Disponibilidade → Abrir ou fechar uma data específica**
e avisa as clientes pelo botão de WhatsApp de cada alerta.

### WhatsApp: como está e o próximo passo

Hoje as mensagens são **prontas e enviadas com um toque**: depois de
confirmar o sinal, o painel mostra os botões de confirmação, lembrete
de amanhã e lembrete de 2 horas antes, já com o texto preenchido.
O site não finge envio automático.

Para enviar sozinho, sem toque, é preciso a **API oficial do WhatsApp
da Meta** (número comercial verificado, modelos de mensagem aprovados)
ligada por um serviço de bastidores, por exemplo uma Edge Function do
Supabase. A estrutura já está pronta para isso: as mensagens nascem
somente depois da confirmação do sinal no painel, que é o momento certo
para disparar a API no futuro.

## Trocar o domínio depois

1. Compre o domínio (por exemplo `carolynealves.com.br`).
2. Na Netlify, abra **Domain management** e clique em **Add a domain**.
3. Siga as instruções de DNS que a Netlify mostrar.
4. Depois que o domínio funcionar, volte no Supabase em
   **Authentication → URL Configuration** e troque o Site URL e o
   Redirect URL para o domínio novo.

## Problemas comuns

- **"Site ainda não conectado ao Supabase"**: o `config.js` ainda está
  com os valores de exemplo. Volte ao Passo 4.
- **Login diz que o usuário não está autorizado**: faltou rodar o comando
  do Passo 3, item 5, com o e-mail certo.
- **Horários não aparecem**: confira se o `schema.sql` rodou até o fim
  (Passo 2) e se o dia está aberto em **Disponibilidade** no painel.
- **Pacote não reserva / erro falando de `create_booking_with_sessions`**:
  faltou rodar a migração no Supabase, ou ela rodou pela metade.
  Rode `supabase/migracao-pacote-todos-os-dias.sql` (ou as 3 partes,
  em ordem) e tente de novo. Rodar de novo não apaga nada.
- **Site desconectou do banco depois da atualização**: provavelmente o
  `config.js` foi substituído pelo de exemplo. Volte o `config.js`
  antigo do repositório (com o Project URL e a anon key certos).
- **Link de recuperação de senha não volta para o site**: confira o Passo 7.
- **Cliente pagou e não aparece**: o agendamento aparece como
  "Sinal informado · conferir" depois que ela aperta "Já paguei".
  Se ela não apertou, ele fica como "Aguardando sinal" até acabar o prazo.
