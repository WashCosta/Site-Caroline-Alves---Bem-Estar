# Carolyne Alves - Bem Estar

Site de agendamento de massoterapia com:

- indicação de massagem pelo que a cliente está sentindo;
- agendamento avulso e pacote com desconto de até 10%;
- sinal fixo pela Ton: R$ 50 na avulsa e R$ 100 no pacote;
- horário segurado por 30 minutos enquanto a cliente paga o sinal;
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
```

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
2. Confira se o botão de pagamento abre o link certo da Ton
   (R$ 50 avulsa, R$ 100 pacote).
3. Aperte **Já paguei o sinal**, confirme o WhatsApp e veja que a tela diz
   **aguardando confirmação**. Nenhuma confirmação é enviada nessa hora.
4. Entre em **Área da profissional** com o e-mail e a senha da Carolyne.
5. Na agenda, confira o agendamento de teste, o relatório de sintomas
   e os valores (total, desconto, sinal, restante, 30% do espaço,
   70% da profissional).
6. Aperte **Confirmar sinal recebido**. Só agora aparecem os botões de
   enviar a confirmação e os lembretes no WhatsApp.
7. Cancele o agendamento de teste para liberar o horário.

## Como funciona no dia a dia

1. A cliente responde "O que você está sentindo hoje?" ou escolhe direto
   a massagem ou o pacote.
2. Ela escolhe um horário livre e o site segura esse horário por 30 minutos.
3. Ela paga o sinal pelo link da Ton (Pix sem taxa; no crédito, a taxa vai
   somada no valor que ela paga, para a Carolyne receber o sinal inteiro;
   débito fica desligado nos links).
4. Ela aperta **Já paguei o sinal** e confirma o WhatsApp dela.
   Isso **não** confirma a reserva e **não** envia mensagem nenhuma.
   O agendamento fica como "Sinal informado · conferir" no painel.
5. A Carolyne olha na Ton se o dinheiro caiu e aperta
   **Confirmar sinal recebido** no painel.
6. Só então ela envia a confirmação para a cliente com um toque no botão
   do WhatsApp, e pode registrar o aviso no próprio WhatsApp.
7. O restante é pago na sessão (avulsa) ou todo na primeira sessão (pacote).
   Taxa de cartão é sempre por conta da cliente.

No pacote, a cliente agenda a primeira sessão pelo site. As próximas
sessões são combinadas com a Carolyne, que pode bloquear os horários
no painel em **Disponibilidade**.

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
- **Link de recuperação de senha não volta para o site**: confira o Passo 7.
- **Cliente pagou e não aparece**: o agendamento aparece como
  "Sinal informado · conferir" depois que ela aperta "Já paguei".
  Se ela não apertou, ele fica como "Aguardando sinal" até acabar o prazo.
