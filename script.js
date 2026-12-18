const config = window.SUPABASE_CONFIG || {};
const supabaseConfigurado =
  config.url && config.anonKey &&
  !config.url.includes("SEU-PROJETO") &&
  !config.anonKey.includes("COLE-AQUI");
const db = supabaseConfigurado && window.supabase
  ? window.supabase.createClient(config.url, config.anonKey)
  : null;

const padrao = {
  settings: {
    business_name: "Carolyne Alves - Bem Estar",
    address: "Avenida Barão Homem de Melo, 1911 - Jardim América",
    professional_whatsapp: "31991053594",
    ton_link_single: "https://payment-link-v3.ton.com.br/pl_egO1GjLqoRPaZDGUW1UgAYdvz8MmNVE5",
    ton_link_package: "https://payment-link-v3.ton.com.br/pl_L0j4Dk7NzpwOBJGiMYTqPOKXQGbJR28l",
    weekend_alert_threshold: 3,
    hold_minutes: 30,
    space_percent: 30
  },
  services: [
    { id: "drenagem", slug: "drenagem-linfatica", name: "Drenagem Linfática", price: 200, duration_minutes: 60, description: "Movimentos leves que ajudam na sensação de inchaço e peso, principalmente nas pernas." },
    { id: "pedras", slug: "pedras-quentes", name: "Pedras Quentes", price: 180, duration_minutes: 60, description: "Calor das pedras para relaxamento profundo e alívio da sensação de tensão." },
    { id: "relaxante", slug: "massagem-relaxante", name: "Massagem Relaxante", price: 180, duration_minutes: 60, description: "Massagem no corpo todo para relaxar, aliviar a tensão e desacelerar." },
    { id: "ventosa", slug: "ventosaterapia", name: "Ventosaterapia", price: 180, duration_minutes: 60, description: "Ventosas em pontos de tensão. Podem ficar marcas temporárias na pele." },
    { id: "bambu", slug: "bambuterapia", name: "Bambuterapia", price: 180, duration_minutes: 60, description: "Bambus com pressão firme para trabalhar tensões musculares." }
  ]
};

const estado = {
  settings: { ...padrao.settings },
  services: [...padrao.services],
  weeklyRules: [],
  overrides: [],
  tipo: "single",
  servicoAvulso: null,
  pacote: {},
  data: "",
  horario: null,
  // Uma escolha por sessao do pacote, na mesma ordem dos itens:
  // { data: "AAAA-MM-DD", horario: iso|null, slots: [], mensagem: "" }
  sessoesPacote: [],
  sintomas: null,
  agendamento: null,
  contagem: null,
  usuario: null,
  agendamentos: [],
  sessoesAgendamentos: [],
  despesas: [],
  alertas: [],
  bloqueios: []
};

const $ = (id) => document.getElementById(id);
const dinheiro = (valor) =>
  Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const somenteDigitos = (texto) => String(texto || "").replace(/\D/g, "");

function escapar(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function formatarDataHora(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo"
  });
}

function formatarHora(iso) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo"
  });
}

// Lista legivel das sessoes de um agendamento (pacote ou avulsa).
// Aceita o retorno da reserva (sessions) e as linhas do painel.
function textoSessoes(sessoes) {
  return (sessoes || []).map((s, i) =>
    `${i + 1}ª sessão: ${s.service_name} — ${formatarDataHora(s.starts_at)}`
  ).join("\n");
}

function linkWhatsApp(numero, mensagem) {
  let digitos = somenteDigitos(numero);
  if (digitos.length <= 11) digitos = "55" + digitos;
  return "https://wa.me/" + digitos + "?text=" + encodeURIComponent(mensagem);
}

function mostrarErro(id, mensagem) {
  $(id).textContent = mensagem || "";
}

async function carregarDadosPublicos() {
  if (!db) {
    $("aviso-config").hidden = false;
    aplicarConfiguracoes();
    renderizarServicos();
    return;
  }
  const [settings, services, rules, overrides] = await Promise.all([
    db.from("settings").select("*").eq("id", 1).maybeSingle(),
    db.from("services").select("*").eq("active", true).order("sort_order"),
    db.from("weekly_rules").select("*").order("weekday"),
    db.from("date_overrides").select("*").order("date")
  ]);
  if (settings.data) estado.settings = settings.data;
  if (services.data?.length) estado.services = services.data;
  estado.weeklyRules = rules.data || [];
  estado.overrides = overrides.data || [];
  aplicarConfiguracoes();
  renderizarServicos();
}

function aplicarConfiguracoes() {
  const s = estado.settings;
  document.title = s.business_name + " | Massoterapia";
  $("nome-espaco-topo").textContent = s.business_name.split(" - ")[0];
  $("nome-espaco-rodape").textContent = s.business_name;
  $("hero-endereco").textContent = s.address;
  $("endereco-rodape").textContent = s.address;
}

function renderizarServicos() {
  const visiveis = estado.services.filter((s) => s.active !== false);
  $("grade-servicos").innerHTML = visiveis.map((servico) => `
    <article class="servico">
      <h3>${escapar(servico.name)}</h3>
      <p>${escapar(servico.description)}</p>
      <div>
        <span class="servico-preco">${dinheiro(servico.price)}</span>
        <span class="servico-duracao"> · ${servico.duration_minutes} min</span>
      </div>
      <button class="botao botao-claro botao-pequeno" type="button"
        data-agendar-servico="${servico.id}">Agendar esta</button>
    </article>`).join("");

  $("lista-avulsa").innerHTML = visiveis.map((servico) => `
    <button class="escolha ${estado.servicoAvulso === servico.id ? "selecionada" : ""}"
      type="button" data-servico-avulso="${servico.id}">
      <strong>${escapar(servico.name)}</strong>
      <span class="preco">${dinheiro(servico.price)}</span>
      <span class="dica"> · ${servico.duration_minutes} min</span>
    </button>`).join("");

  $("lista-pacote").innerHTML = visiveis.map((servico) => `
    <div class="escolha ${estado.pacote[servico.id] ? "selecionada" : ""}">
      <strong>${escapar(servico.name)}</strong>
      <span class="preco">${dinheiro(servico.price)}</span>
      <span class="dica"> por sessão</span>
      <div class="quantidade">
        <button type="button" data-pacote-menos="${servico.id}" aria-label="Diminuir">−</button>
        <output>${estado.pacote[servico.id] || 0}</output>
        <button type="button" data-pacote-mais="${servico.id}" aria-label="Aumentar">+</button>
        <span class="dica">sessões</span>
      </div>
    </div>`).join("");

  $("alerta-servico").innerHTML =
    '<option value="">Ainda não sei</option>' +
    visiveis.map((s) =>
      `<option value="${escapar(s.name)}">${escapar(s.name)}</option>`).join("");

  document.querySelectorAll("[data-agendar-servico]").forEach((botao) => {
    botao.addEventListener("click", () => escolherAvulsa(botao.dataset.agendarServico, true));
  });
  document.querySelectorAll("[data-servico-avulso]").forEach((botao) => {
    botao.addEventListener("click", () => escolherAvulsa(botao.dataset.servicoAvulso));
  });
  document.querySelectorAll("[data-pacote-mais]").forEach((botao) => {
    botao.addEventListener("click", () => mudarPacote(botao.dataset.pacoteMais, 1));
  });
  document.querySelectorAll("[data-pacote-menos]").forEach((botao) => {
    botao.addEventListener("click", () => mudarPacote(botao.dataset.pacoteMenos, -1));
  });
  atualizarResumo();
}

const sintomasOpcoes = [
  ["dor-cabeca", "Dor de cabeça"],
  ["costas", "Dor ou tensão nas costas"],
  ["pes", "Dor nos pés"],
  ["pescoco-ombros", "Pescoço e ombros tensos"],
  ["pernas-inchadas", "Pernas inchadas ou pesadas"],
  ["pernas-cansadas", "Pernas cansadas"],
  ["tensao-localizada", "Tensão bem localizada"],
  ["dor-muscular", "Dor muscular"],
  ["estresse", "Estresse e ansiedade"],
  ["sono", "Dificuldade para dormir"],
  ["relaxar", "Só quero relaxar"]
];

const cuidadosOpcoes = [
  ["gestante", "Estou gestante"],
  ["febre", "Estou com febre"],
  ["feridas", "Feridas ou irritação na pele"],
  ["varizes", "Varizes"],
  ["pressao-alta", "Pressão alta"],
  ["diabetes", "Diabetes"],
  ["cirurgia-recente", "Cirurgia recente"],
  ["alergia", "Alergia a óleos ou cremes"],
  ["dormencia", "Dormência ou formigamento"],
  ["inchaco-uma-perna", "Inchaço em uma perna só"]
];

function montarOpcoes(id, opcoes, nome, tipo) {
  $(id).innerHTML = opcoes.map(([valor, rotulo]) => `
    <label class="opcao">
      <input type="${tipo}" name="${nome}" value="${valor}">
      <span>${rotulo}</span>
    </label>`).join("");
}

function montarQuiz() {
  montarOpcoes("opcoes-sintomas", sintomasOpcoes, "sintoma", "checkbox");
  montarOpcoes("opcoes-intensidade",
    [["leve", "Leve"], ["moderada", "Moderada"], ["forte", "Forte"]],
    "intensidade", "radio");
  montarOpcoes("opcoes-pressao",
    [["leve", "Leve"], ["media", "Média"], ["firme", "Firme"]],
    "pressao", "radio");
  montarOpcoes("opcoes-cuidados", cuidadosOpcoes, "cuidado", "checkbox");
  document.querySelector('input[name="intensidade"][value="moderada"]').checked = true;
  document.querySelector('input[name="pressao"][value="media"]').checked = true;
}

function valoresMarcados(nome) {
  return [...document.querySelectorAll(`input[name="${nome}"]:checked`)]
    .map((input) => input.value);
}

function rotulos(opcoes, valores) {
  return valores.map((v) => opcoes.find(([valor]) => valor === v)?.[1] || v);
}

function servicoPorSlug(slug) {
  return estado.services.find((s) => s.slug === slug);
}

function recomendar() {
  const sintomas = valoresMarcados("sintoma");
  const cuidados = valoresMarcados("cuidado");
  const intensidade = valoresMarcados("intensidade")[0] || "moderada";
  const pressao = valoresMarcados("pressao")[0] || "media";
  const observacao = $("quiz-observacao").value.trim();
  const caixa = $("resultado-indicacao");
  caixa.hidden = false;

  if (!sintomas.length) {
    caixa.innerHTML = '<p class="erro">Marque pelo menos uma opção para ver a indicação.</p>';
    return;
  }

  estado.sintomas = {
    sintomas: rotulos(sintomasOpcoes, sintomas),
    intensidade,
    pressao_preferida: pressao,
    cuidados: rotulos(cuidadosOpcoes, cuidados),
    observacao
  };

  const pontos = {};
  const motivos = {};
  const pontuar = (slug, valor, motivo) => {
    pontos[slug] = (pontos[slug] || 0) + valor;
    if (motivo) (motivos[slug] = motivos[slug] || []).push(motivo);
  };

  if (sintomas.includes("pernas-inchadas")) pontuar("drenagem-linfatica", 5, "pernas inchadas ou pesadas");
  if (sintomas.includes("pernas-cansadas")) {
    pontuar("drenagem-linfatica", 3, "pernas cansadas");
    pontuar("massagem-relaxante", 1);
  }
  ["dor-cabeca", "pes", "estresse", "sono", "relaxar"].forEach((s) => {
    if (sintomas.includes(s)) pontuar("massagem-relaxante", 2);
  });
  if (sintomas.includes("costas")) {
    pontuar("massagem-relaxante", 2, "tensão nas costas");
    pontuar("pedras-quentes", 2, "tensão nas costas");
    pontuar("ventosaterapia", 2);
    pontuar("bambuterapia", 1);
  }
  if (sintomas.includes("pescoco-ombros")) {
    pontuar("massagem-relaxante", 2, "pescoço e ombros tensos");
    pontuar("pedras-quentes", 1);
    pontuar("bambuterapia", 1);
  }
  if (sintomas.includes("tensao-localizada")) {
    pontuar("ventosaterapia", 4, "tensão bem localizada");
    pontuar("bambuterapia", 2);
  }
  if (sintomas.includes("dor-muscular")) {
    pontuar("bambuterapia", 3, "dor muscular");
    pontuar("ventosaterapia", 2);
    pontuar("pedras-quentes", 1);
  }
  if (pressao === "leve") pontuar("drenagem-linfatica", 1);
  if (pressao === "firme") pontuar("bambuterapia", 2);
  if (sintomas.includes("estresse") || sintomas.includes("sono")) {
    pontuar("pedras-quentes", 2, "relaxamento profundo");
  }

  const evitar = new Set();
  if (cuidados.some((c) => ["gestante", "febre", "feridas", "varizes", "cirurgia-recente"].includes(c))) {
    evitar.add("ventosaterapia");
  }
  if (cuidados.some((c) => ["gestante", "febre", "feridas", "pressao-alta", "diabetes"].includes(c))) {
    evitar.add("pedras-quentes");
  }
  if (cuidados.some((c) => ["gestante", "feridas", "varizes", "cirurgia-recente"].includes(c))) {
    evitar.add("bambuterapia");
  }
  if (cuidados.includes("inchaco-uma-perna") || cuidados.includes("febre")) {
    evitar.add("drenagem-linfatica");
  }

  const ranking = Object.entries(pontos)
    .filter(([slug]) => servicoPorSlug(slug) && !evitar.has(slug))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);

  if (!ranking.length && servicoPorSlug("massagem-relaxante")) {
    ranking.push(["massagem-relaxante", 1]);
  }

  const sinalAlerta =
    intensidade === "forte" ||
    cuidados.includes("febre") ||
    cuidados.includes("dormencia") ||
    cuidados.includes("inchaco-uma-perna");

  let html = "";
  if (sinalAlerta) {
    html += `<div class="alerta-saude">
      <strong>Atenção:</strong> pelo que você marcou, vale procurar atendimento
      de saúde e falar com a profissional antes de confirmar a massagem.
      A indicação abaixo não é diagnóstico nem promessa de cura.</div>`;
  }
  if (cuidados.length) {
    html += `<p class="dica">Levamos em conta o que você marcou em
      “para sua segurança” e retiramos da indicação as massagens que pedem
      mais cuidado nesse caso. A Carolyne vê esse relatório no agendamento.</p>`;
  }

  html += ranking.map(([slug], indice) => {
    const servico = servicoPorSlug(slug);
    const motivo = (motivos[slug] || []).slice(0, 3).join(", ");
    const deposito = 50;
    return `<article class="indicacao-cartao ${indice ? "secundaria" : ""}">
      <p class="selo">${indice ? "Segunda opção" : "Indicado para você"}</p>
      <h3>${escapar(servico.name)}</h3>
      <p>${escapar(servico.description)}</p>
      ${motivo ? `<p>Você relatou: ${escapar(motivo)}.</p>` : ""}
      <p class="indicacao-preco">${dinheiro(servico.price)} · ${servico.duration_minutes} min</p>
      <p>Sinal para reservar: ${dinheiro(deposito)} ·
         Restante no dia: ${dinheiro(servico.price - deposito)}</p>
      <button class="botao botao-principal" type="button"
        data-indicacao="${servico.id}">Agendar ${escapar(servico.name)}</button>
    </article>`;
  }).join("");

  caixa.innerHTML = html;
  caixa.querySelectorAll("[data-indicacao]").forEach((botao) => {
    botao.addEventListener("click", () => escolherAvulsa(botao.dataset.indicacao, true));
  });
  caixa.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function escolherAvulsa(id, rolar = false) {
  estado.tipo = "single";
  estado.servicoAvulso = id;
  atualizarAbas();
  renderizarServicos();
  if (rolar) $("agendar").scrollIntoView({ behavior: "smooth" });
}

function mudarPacote(id, delta) {
  const atual = estado.pacote[id] || 0;
  const total = Object.values(estado.pacote).reduce((s, q) => s + q, 0);
  if (delta > 0 && total >= 12) return;
  estado.pacote[id] = Math.max(0, atual + delta);
  if (!estado.pacote[id]) delete estado.pacote[id];
  sincronizarSessoesPacote();
  renderizarServicos();
  renderizarSessoesPacote();
}

function atualizarAbas() {
  const avulsa = estado.tipo === "single";
  $("aba-avulsa").classList.toggle("ativa", avulsa);
  $("aba-pacote").classList.toggle("ativa", !avulsa);
  $("escolha-avulsa").hidden = !avulsa;
  $("escolha-pacote").hidden = avulsa;
  $("escolha-dia-avulsa").hidden = !avulsa;
  $("escolha-dias-pacote").hidden = avulsa;
  if (!avulsa) {
    sincronizarSessoesPacote();
    renderizarSessoesPacote();
  }
  atualizarResumo();
}

function itensEscolhidos() {
  if (estado.tipo === "single") {
    const servico = estado.services.find((s) => s.id === estado.servicoAvulso);
    return servico ? [servico] : [];
  }
  const itens = [];
  Object.entries(estado.pacote).forEach(([id, quantidade]) => {
    const servico = estado.services.find((s) => s.id === id);
    for (let i = 0; i < quantidade && servico; i++) itens.push(servico);
  });
  return itens;
}

function hojeTexto() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

// Sugestao de data para uma nova sessao: uma semana depois da anterior
// (pulando sabado e domingo), para a cliente so ajustar se quiser.
function dataSugeridaSessao(indice) {
  const anterior = estado.sessoesPacote[indice - 1]?.data;
  const base = anterior || $("data-agendamento").value || hojeTexto();
  const data = new Date(base + "T12:00:00");
  if (anterior) data.setDate(data.getDate() + 7);
  while ([0, 6].includes(data.getDay())) data.setDate(data.getDate() + 1);
  return data.toLocaleDateString("sv-SE");
}

// Mantem uma escolha de dia/horario para cada sessao do pacote,
// preservando o que a cliente ja escolheu ao mudar as quantidades.
function sincronizarSessoesPacote() {
  const total = itensEscolhidos().length;
  estado.sessoesPacote = estado.sessoesPacote.slice(0, total);
  while (estado.sessoesPacote.length < total) {
    estado.sessoesPacote.push({
      data: dataSugeridaSessao(estado.sessoesPacote.length),
      horario: null, slots: null, mensagem: ""
    });
  }
}

function horarioJaEscolhido(iso, excetoIndice) {
  return estado.sessoesPacote.some((s, i) => i !== excetoIndice && s.horario === iso);
}

function renderizarSessoesPacote() {
  const caixa = $("lista-sessoes-pacote");
  if (!caixa) return;
  const itens = itensEscolhidos();
  if (!itens.length) {
    caixa.innerHTML =
      '<p class="dica">Monte o pacote acima para escolher os dias das sessões.</p>';
    return;
  }
  caixa.innerHTML = itens.map((servico, i) => {
    const s = estado.sessoesPacote[i];
    const grade = (s.slots || []).map((slot) => {
      const repetido = horarioJaEscolhido(slot.slot_start, i);
      return `<button class="horario ${s.horario === slot.slot_start ? "selecionado" : ""}"
        type="button" data-sessao-horario="${i}" data-horario="${slot.slot_start}"
        ${slot.is_available && !repetido ? "" : "disabled"}
        ${repetido ? 'title="Já escolhido em outra sessão"' : ""}>
        ${formatarHora(slot.slot_start)}</button>`;
    }).join("");
    return `<div class="sessao-pacote">
      <strong>${i + 1}ª sessão · ${escapar(servico.name)}</strong>
      <label class="campo campo-data"><span>Data</span>
        <input type="date" data-sessao-data="${i}" value="${s.data}" min="${hojeTexto()}">
      </label>
      <p class="dica">${escapar(s.mensagem)}</p>
      <div class="grade-horarios">${grade}</div>
      ${s.horario ? `<p class="sessao-escolhida">✓ ${escapar(formatarDataHora(s.horario))}</p>` : ""}
    </div>`;
  }).join("");

  caixa.querySelectorAll("[data-sessao-data]").forEach((input) => {
    input.addEventListener("change", () => {
      const s = estado.sessoesPacote[Number(input.dataset.sessaoData)];
      s.data = input.value;
      s.horario = null;
      s.slots = null;
      s.mensagem = "";
      renderizarSessoesPacote();
      atualizarResumo();
    });
  });
  caixa.querySelectorAll("[data-sessao-horario]").forEach((botao) => {
    botao.addEventListener("click", () => {
      const i = Number(botao.dataset.sessaoHorario);
      if (horarioJaEscolhido(botao.dataset.horario, i)) return;
      estado.sessoesPacote[i].horario = botao.dataset.horario;
      renderizarSessoesPacote();
      atualizarResumo();
    });
  });
  estado.sessoesPacote.forEach((s, i) => {
    if (s.slots === null && s.data) carregarHorariosSessao(i);
  });
}

async function carregarHorariosSessao(indice) {
  const s = estado.sessoesPacote[indice];
  if (!s || !s.data) return;
  if (!db) {
    s.slots = [];
    s.mensagem = "Conecte o Supabase para ver os horários reais.";
    renderizarSessoesPacote();
    return;
  }
  const dataPedida = s.data;
  s.mensagem = "Buscando horários...";
  const { data, error } = await db.rpc("get_availability", { p_date: dataPedida });
  if (estado.sessoesPacote[indice] !== s || s.data !== dataPedida) return;
  if (error) {
    s.slots = [];
    s.mensagem = "Não foi possível carregar os horários. Troque a data e tente de novo.";
  } else if (!data.length) {
    const diaSemana = new Date(dataPedida + "T12:00:00").getDay();
    s.slots = [];
    s.mensagem = diaSemana === 0 || diaSemana === 6
      ? "Neste dia a agenda está fechada. Escolha outra data ou deixe um alerta de fim de semana abaixo."
      : "Neste dia a profissional não atende. Escolha outra data.";
  } else {
    s.slots = data;
    s.mensagem = data.some((slot) => slot.is_available)
      ? "Horários livres neste dia:"
      : "Todos os horários deste dia já foram reservados.";
  }
  renderizarSessoesPacote();
}

function calcularTotais() {
  const itens = itensEscolhidos();
  const subtotal = itens.reduce((soma, s) => soma + Number(s.price), 0);
  const sessoes = itens.length;
  const descontoPercentual =
    estado.tipo === "package"
      ? sessoes >= 4 ? 10 : sessoes === 3 ? 7.5 : sessoes === 2 ? 5 : 0
      : 0;
  const desconto = Math.round(subtotal * descontoPercentual) / 100;
  const total = subtotal - desconto;
  const sinal = Math.min(estado.tipo === "package" ? 100 : 50, total || Infinity);
  return {
    itens, sessoes, subtotal, descontoPercentual, desconto,
    total, sinal: total ? sinal : estado.tipo === "package" ? 100 : 50,
    restante: Math.max(0, total - sinal)
  };
}

function atualizarResumo() {
  const t = calcularTotais();
  const caixa = $("resumo-agendamento");
  if (!t.itens.length) {
    caixa.innerHTML = `<strong>Resumo</strong>
      <p class="dica">${estado.tipo === "package"
        ? "Monte seu pacote com pelo menos 2 sessões para ver o desconto."
        : "Escolha uma massagem para ver os valores."}</p>`;
    return;
  }
  const nomes = {};
  t.itens.forEach((s) => { nomes[s.name] = (nomes[s.name] || 0) + 1; });
  const descricao = Object.entries(nomes)
    .map(([nome, q]) => q > 1 ? `${q}× ${nome}` : nome).join(" + ");
  caixa.innerHTML = `
    <strong>Resumo</strong>
    <table>
      <tr><td>${escapar(descricao)}</td><td>${dinheiro(t.subtotal)}</td></tr>
      ${t.desconto ? `<tr><td>Desconto do pacote (${String(t.descontoPercentual).replace(".", ",")}%)</td>
        <td>− ${dinheiro(t.desconto)}</td></tr>` : ""}
      <tr class="total"><td>Total</td><td>${dinheiro(t.total)}</td></tr>
      <tr><td>Sinal para reservar</td><td>${dinheiro(t.sinal)}</td></tr>
      <tr><td>Restante ${estado.tipo === "package" ? "na primeira sessão" : "na sessão"}</td>
        <td>${dinheiro(t.restante)}</td></tr>
      ${estado.tipo === "single" && estado.horario ? `<tr><td>Horário escolhido</td>
        <td>${escapar(formatarDataHora(estado.horario))}</td></tr>` : ""}
    </table>
    ${estado.tipo === "package" ? `<ul class="resumo-sessoes">${t.itens.map((servico, i) => {
      const s = estado.sessoesPacote[i];
      return `<li>${i + 1}ª sessão · ${escapar(servico.name)}: <strong>${
        s?.horario ? escapar(formatarDataHora(s.horario))
          : "escolha o dia e o horário"}</strong></li>`;
    }).join("")}</ul>` : ""}`;
}

function diaAberto(dataTexto) {
  const excecao = estado.overrides.find((o) => o.date === dataTexto);
  if (excecao) return excecao.is_open;
  const diaSemana = new Date(dataTexto + "T12:00:00").getDay();
  const regra = estado.weeklyRules.find((r) => r.weekday === diaSemana);
  if (regra) return regra.is_open;
  return diaSemana >= 1 && diaSemana <= 5;
}

async function carregarHorarios() {
  const dataTexto = $("data-agendamento").value;
  estado.data = dataTexto;
  estado.horario = null;
  const grade = $("grade-horarios");
  const mensagem = $("mensagem-dia");
  atualizarResumo();
  if (!dataTexto) {
    grade.innerHTML = "";
    mensagem.textContent = "";
    return;
  }

  const diaSemana = new Date(dataTexto + "T12:00:00").getDay();
  const fimDeSemana = diaSemana === 0 || diaSemana === 6;

  if (!db) {
    mensagem.textContent = "Conecte o Supabase para ver os horários reais.";
    grade.innerHTML = "";
    return;
  }

  mensagem.textContent = "Buscando horários...";
  grade.innerHTML = "";
  const { data, error } = await db.rpc("get_availability", { p_date: dataTexto });
  if (error) {
    mensagem.textContent = "Não foi possível carregar os horários. Tente de novo.";
    return;
  }

  if (!data.length) {
    mensagem.innerHTML = fimDeSemana
      ? `Neste dia a agenda está fechada. Você pode deixar um
         <a href="#fim-de-semana">alerta de fim de semana</a> logo abaixo.`
      : "Neste dia a profissional não atende. Escolha outra data.";
    return;
  }

  const livres = data.filter((slot) => slot.is_available);
  mensagem.textContent = livres.length
    ? "Horários livres neste dia:"
    : "Todos os horários deste dia já foram reservados.";

  grade.innerHTML = data.map((slot) => `
    <button class="horario" type="button" data-horario="${slot.slot_start}"
      ${slot.is_available ? "" : "disabled"}>
      ${formatarHora(slot.slot_start)}
    </button>`).join("");

  grade.querySelectorAll("[data-horario]").forEach((botao) => {
    botao.addEventListener("click", () => {
      estado.horario = botao.dataset.horario;
      grade.querySelectorAll(".horario").forEach((b) =>
        b.classList.toggle("selecionado", b === botao));
      atualizarResumo();
    });
  });
}

async function reservarHorario() {
  mostrarErro("erro-agendamento", "");
  const botao = $("reservar-horario");
  const t = calcularTotais();
  const nome = $("cliente-nome").value.trim();
  const whatsapp = somenteDigitos($("cliente-whatsapp").value);

  if (!db) {
    mostrarErro("erro-agendamento",
      "O site ainda não está conectado ao Supabase. Veja o README para ativar.");
    return;
  }
  if (estado.tipo === "single" && t.sessoes !== 1) {
    mostrarErro("erro-agendamento", "Escolha a massagem.");
    return;
  }
  if (estado.tipo === "package" && t.sessoes < 2) {
    mostrarErro("erro-agendamento", "O pacote precisa ter pelo menos 2 sessões.");
    return;
  }
  if (estado.tipo === "single" && !estado.horario) {
    mostrarErro("erro-agendamento", "Escolha o dia e um horário livre.");
    return;
  }
  if (estado.tipo === "package") {
    sincronizarSessoesPacote();
    const faltando = estado.sessoesPacote.findIndex((s) => !s.horario);
    if (faltando >= 0) {
      mostrarErro("erro-agendamento",
        `Escolha o dia e o horário da ${faltando + 1}ª sessão do pacote.`);
      return;
    }
    const horarios = estado.sessoesPacote.map((s) => s.horario);
    if (new Set(horarios).size !== horarios.length) {
      mostrarErro("erro-agendamento",
        "Você escolheu o mesmo horário em duas sessões. Troque um deles.");
      return;
    }
  }
  if (nome.length < 2) {
    mostrarErro("erro-agendamento", "Informe seu nome.");
    return;
  }
  if (whatsapp.length < 10) {
    mostrarErro("erro-agendamento", "Informe seu WhatsApp com DDD.");
    return;
  }
  if (!$("aceite-politicas").checked) {
    mostrarErro("erro-agendamento", "Confirme que leu as regras do sinal.");
    return;
  }

  botao.disabled = true;
  botao.textContent = "Segurando seus horários...";
  const { data, error } = await db.rpc("create_booking_with_sessions", {
    p_client_name: nome,
    p_client_whatsapp: whatsapp,
    p_booking_type: estado.tipo,
    p_service_ids: t.itens.map((s) => s.id),
    p_starts_at: estado.tipo === "package"
      ? estado.sessoesPacote.map((s) => s.horario)
      : [estado.horario],
    p_symptoms: estado.sintomas || {},
    p_notes: $("cliente-observacao").value.trim()
  });
  botao.disabled = false;
  botao.textContent = "Reservar e pagar o sinal";

  if (error) {
    mostrarErro("erro-agendamento", error.message);
    if (estado.tipo === "package") {
      estado.sessoesPacote.forEach((s) => { s.slots = null; });
      renderizarSessoesPacote();
    } else {
      carregarHorarios();
    }
    return;
  }

  estado.agendamento = data;
  mostrarEtapaPagamento();
}

function mostrarEtapaPagamento() {
  const a = estado.agendamento;
  const link = estado.tipo === "package"
    ? estado.settings.ton_link_package
    : estado.settings.ton_link_single;
  $("etapa-pagamento").hidden = false;
  $("etapa-whatsapp").hidden = true;
  $("etapa-aguardando").hidden = true;
  const sessoes = a.sessions?.length ? a.sessions
    : [{ service_name: a.service_summary, starts_at: a.starts_at }];
  $("texto-pagamento").innerHTML =
    `Seguramos ${sessoes.length > 1 ? "estes horários" : "este horário"} para você:<br>
     <strong>${escapar(textoSessoes(sessoes)).replaceAll("\n", "<br>")}</strong><br>
     Sinal: <strong>${dinheiro(a.deposit_amount)}</strong> ·
     Total: ${dinheiro(a.total_amount)} ·
     Restante: ${dinheiro(a.balance_amount)}
     ${estado.tipo === "package" ? "na primeira sessão" : "na sessão"}.<br>
     No Pix não tem taxa. No crédito, a taxa aparece somada no valor que você
     paga, para a profissional receber o sinal inteiro.`;
  $("link-ton").href = link;
  $("link-ton").textContent = "Pagar sinal de " + dinheiro(a.deposit_amount) + " na Ton";
  iniciarContagem(a.hold_expires_at);
  $("etapa-pagamento").scrollIntoView({ behavior: "smooth", block: "center" });
}

function iniciarContagem(expiraEm) {
  clearInterval(estado.contagem);
  const atualizar = () => {
    const restante = new Date(expiraEm) - Date.now();
    if (restante <= 0) {
      clearInterval(estado.contagem);
      $("contagem-sinal").textContent =
        "O prazo do sinal acabou e os horários voltaram para a agenda. Faça um novo agendamento.";
      $("ja-paguei").disabled = true;
      return;
    }
    const minutos = Math.floor(restante / 60000);
    const segundos = Math.floor((restante % 60000) / 1000);
    $("contagem-sinal").textContent =
      `Pague o sinal em até ${minutos}:${String(segundos).padStart(2, "0")} para manter os horários.`;
  };
  atualizar();
  estado.contagem = setInterval(atualizar, 1000);
}


const TOPICO_NOTIFICACAO = "carolyne-reservas-b945298cb0a84b986475325b";

async function notificarProfissional() {
  try {
    const a = estado.agendamento || {};
    const sessoes = a.sessions?.length ? a.sessions
      : [{ service_name: a.service_summary || "Massagem", starts_at: a.starts_at }];
    const parametros = new URLSearchParams({
      title: "Nova pre-reserva aguardando confirmacao",
      priority: "high",
      tags: "bell",
      click: "https://sitecabemestar.netlify.app/?painel=1"
    });
    await fetch("https://ntfy.sh/" + TOPICO_NOTIFICACAO + "?" + parametros, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: textoSessoes(sessoes) + "\nConfira o sinal e confirme no painel: https://sitecabemestar.netlify.app/?painel=1",
      keepalive: true
    });
  } catch (e) {}
}

async function avisarPagamento() {
  if (!estado.agendamento) return;
  const botao = $("ja-paguei");
  botao.disabled = true;
  botao.textContent = "Avisando a profissional...";
  const { error } = await db.rpc("report_payment", {
    p_token: estado.agendamento.public_token
  });
  botao.disabled = false;
  botao.textContent = "Já paguei o sinal";
  if (error) {
    mostrarErro("erro-agendamento", error.message);
    return;
  }
  clearInterval(estado.contagem);
  notificarProfissional();
  $("etapa-pagamento").hidden = true;
  $("etapa-whatsapp").hidden = false;
  $("confirmar-whatsapp").value = $("cliente-whatsapp").value;
  $("etapa-whatsapp").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function salvarWhatsAppCliente() {
  mostrarErro("erro-whatsapp", "");
  const whatsapp = somenteDigitos($("confirmar-whatsapp").value);
  if (whatsapp.length < 10) {
    mostrarErro("erro-whatsapp", "Informe seu WhatsApp com DDD.");
    return;
  }
  if (!$("consentimento-whatsapp").checked) {
    mostrarErro("erro-whatsapp", "Autorize o envio da confirmação e dos lembretes.");
    return;
  }
  const botao = $("salvar-whatsapp");
  botao.disabled = true;
  const { error } = await db.rpc("confirm_client_whatsapp", {
    p_token: estado.agendamento.public_token,
    p_whatsapp: whatsapp,
    p_consent: true
  });
  botao.disabled = false;
  if (error) {
    mostrarErro("erro-whatsapp", error.message);
    return;
  }
  const a = estado.agendamento;
  const sessoes = a.sessions?.length ? a.sessions
    : [{ service_name: a.service_summary, starts_at: a.starts_at }];
  $("etapa-whatsapp").hidden = true;
  $("etapa-aguardando").hidden = false;
  $("texto-aguardando").innerHTML =
    `Seu pedido está <strong>aguardando a confirmação da profissional</strong>:<br>
     <strong>${escapar(textoSessoes(sessoes)).replaceAll("\n", "<br>")}</strong><br>
     Ainda não é uma reserva confirmada.`;
  $("etapa-aguardando").scrollIntoView({ behavior: "smooth", block: "center" });
}

function reiniciarAgendamento() {
  estado.agendamento = null;
  estado.horario = null;
  estado.sessoesPacote.forEach((s) => { s.horario = null; s.slots = null; });
  renderizarSessoesPacote();
  $("etapa-pagamento").hidden = true;
  $("etapa-whatsapp").hidden = true;
  $("etapa-aguardando").hidden = true;
  $("aceite-politicas").checked = false;
  carregarHorarios();
  $("agendar").scrollIntoView({ behavior: "smooth" });
}

function sabadoDaSemana(dataTexto) {
  const data = new Date(dataTexto + "T12:00:00");
  const dia = data.getDay();
  const diferenca = dia === 0 ? -1 : 6 - dia;
  data.setDate(data.getDate() + diferenca);
  return data.toISOString().slice(0, 10);
}

async function enviarAlertaFimDeSemana() {
  mostrarErro("erro-alerta", "");
  $("sucesso-alerta").hidden = true;
  const nome = $("alerta-nome").value.trim();
  const whatsapp = somenteDigitos($("alerta-whatsapp").value);
  const dataEscolhida = $("alerta-data").value;

  if (!db) {
    mostrarErro("erro-alerta",
      "O site ainda não está conectado ao Supabase. Veja o README para ativar.");
    return;
  }
  if (nome.length < 2) return mostrarErro("erro-alerta", "Informe seu nome.");
  if (whatsapp.length < 10) return mostrarErro("erro-alerta", "Informe seu WhatsApp com DDD.");
  if (!dataEscolhida) return mostrarErro("erro-alerta", "Escolha o fim de semana.");
  if (!$("alerta-consentimento").checked) {
    return mostrarErro("erro-alerta", "Autorize o aviso pelo WhatsApp.");
  }

  const botao = $("enviar-alerta");
  botao.disabled = true;
  const { data, error } = await db.rpc("create_weekend_alert", {
    p_client_name: nome,
    p_client_whatsapp: whatsapp,
    p_weekend_start: sabadoDaSemana(dataEscolhida),
    p_preferred_day: $("alerta-dia").value,
    p_preferred_period: $("alerta-periodo").value,
    p_service_name: $("alerta-servico").value,
    p_consent: true
  });
  botao.disabled = false;
  if (error) {
    mostrarErro("erro-alerta", error.message);
    return;
  }
  const sucesso = $("sucesso-alerta");
  sucesso.hidden = false;
  sucesso.textContent =
    "Alerta registrado! Se a Carolyne abrir a agenda desse fim de semana, " +
    "ela avisa você no WhatsApp. O alerta não garante horário.";
}

function abrirLogin() {
  mostrarErro("erro-login", "");
  $("sucesso-login").hidden = true;
  if (!db) {
    mostrarErro("erro-login",
      "Conecte o Supabase no config.js antes de entrar. Veja o README.");
  }
  $("modal-login").hidden = false;
  $("login-email").focus();
}

async function entrar() {
  mostrarErro("erro-login", "");
  if (!db) return;
  const email = $("login-email").value.trim();
  const senha = $("login-senha").value;
  if (!email || !senha) {
    mostrarErro("erro-login", "Informe e-mail e senha.");
    return;
  }
  const botao = $("entrar");
  botao.disabled = true;
  botao.textContent = "Entrando...";
  const { data, error } = await db.auth.signInWithPassword({ email, password: senha });
  botao.disabled = false;
  botao.textContent = "Entrar";
  if (error) {
    mostrarErro("erro-login", "E-mail ou senha incorretos.");
    return;
  }
  await verificarAdmin(data.user);
}

async function verificarAdmin(usuario) {
  const { data } = await db.from("admin_users")
    .select("user_id, email").eq("user_id", usuario.id).maybeSingle();
  if (!data) {
    await db.auth.signOut();
    estado.usuario = null;
    mostrarErro("erro-login",
      "Este usuário não está autorizado no painel. Rode o passo de autorização do README.");
    $("modal-login").hidden = false;
    return;
  }
  estado.usuario = usuario;
  $("modal-login").hidden = true;
  $("painel").hidden = false;
  $("painel-usuario").textContent = "Logada como " + usuario.email;
  $("painel").scrollIntoView({ behavior: "smooth" });
  await carregarPainel();
}

async function esqueciSenha() {
  mostrarErro("erro-login", "");
  if (!db) return;
  const email = $("login-email").value.trim();
  if (!email) {
    mostrarErro("erro-login", "Digite seu e-mail acima para receber o link.");
    return;
  }
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname
  });
  if (error) {
    mostrarErro("erro-login", error.message);
    return;
  }
  const sucesso = $("sucesso-login");
  sucesso.hidden = false;
  sucesso.textContent = "Enviamos um link de recuperação para o seu e-mail.";
}

async function sair() {
  await db.auth.signOut();
  estado.usuario = null;
  $("painel").hidden = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function carregarPainel() {
  mostrarErro("erro-painel", "");
  const [bookings, sessions, expenses, alerts, blocks, services, settings, rules, overrides] =
    await Promise.all([
      db.from("bookings").select("*").order("starts_at", { ascending: true }),
      db.from("booking_sessions").select("*").order("starts_at", { ascending: true }),
      db.from("expenses").select("*").order("expense_date", { ascending: false }),
      db.from("weekend_alerts").select("*").order("weekend_start"),
      db.from("blocked_slots").select("*").order("starts_at"),
      db.from("services").select("*").order("sort_order"),
      db.from("settings").select("*").eq("id", 1).maybeSingle(),
      db.from("weekly_rules").select("*").order("weekday"),
      db.from("date_overrides").select("*").order("date")
    ]);

  const erro = [bookings, expenses, alerts, blocks].find((r) => r.error);
  if (erro) mostrarErro("erro-painel", erro.error.message);

  estado.agendamentos = bookings.data || [];
  // Sem a migracao rodada, sessions vem com erro e a agenda usa o
  // horario principal de cada agendamento (compatibilidade).
  estado.sessoesAgendamentos = sessions.data || [];
  estado.despesas = expenses.data || [];
  estado.alertas = alerts.data || [];
  estado.bloqueios = blocks.data || [];
  if (services.data?.length) estado.services = services.data;
  if (settings.data) estado.settings = settings.data;
  estado.weeklyRules = rules.data || [];
  estado.overrides = overrides.data || [];

  renderizarAgenda();
  renderizarDisponibilidade();
  renderizarServicosAdmin();
  renderizarFinanceiro();
  renderizarAlertas();
  preencherConfiguracoes();
  aplicarConfiguracoes();
}

const rotuloStatus = {
  hold: "Aguardando sinal",
  awaiting_confirmation: "Sinal informado · conferir",
  confirmed: "Confirmado",
  rejected: "Sinal recusado",
  cancelled: "Cancelado",
  expired: "Prazo do sinal acabou",
  completed: "Atendido"
};

function classeStatus(status) {
  if (status === "confirmed" || status === "completed") return "status-confirmado";
  if (status === "awaiting_confirmation" || status === "hold") return "status-aguardando";
  return "status-encerrado";
}

// Sessoes de um agendamento no painel. Agendamentos antigos (de antes
// da migracao, ou feitos pelo site antigo) nao tem linhas de sessao:
// ai vale o horario principal gravado no proprio agendamento.
function sessoesDoAgendamento(a) {
  const sessoes = estado.sessoesAgendamentos
    .filter((s) => s.booking_id === a.id)
    .sort((x, y) => new Date(x.starts_at) - new Date(y.starts_at));
  if (sessoes.length) return sessoes;
  return [{
    id: null, booking_id: a.id, session_number: 1,
    service_name: a.service_summary, starts_at: a.starts_at,
    ends_at: a.ends_at, status: a.status
  }];
}

function mensagemConfirmacao(a) {
  const restante = Number(a.balance_amount) > 0
    ? `Restante: ${dinheiro(a.balance_amount)}, a pagar ` +
      (a.booking_type === "package" ? "na primeira sessão do pacote." : "na sessão.")
    : "Nada mais a pagar.";
  return `Olá, ${a.client_name}! Seu agendamento foi confirmado. 🌸\n` +
    `${textoSessoes(sessoesDoAgendamento(a))}\n` +
    `Endereço: ${estado.settings.address}\n` +
    `Sinal recebido: ${dinheiro(a.deposit_amount)}\n${restante}\n` +
    `Chegue com alguns minutos de antecedência. Qualquer imprevisto, avise por aqui.`;
}

function mensagemLembrete(a, quando) {
  const proximas = sessoesDoAgendamento(a)
    .filter((s) => s.status === "confirmed");
  const proxima = proximas.find((s) => new Date(s.starts_at) >= new Date()) ||
    proximas[0] || sessoesDoAgendamento(a)[0];
  return `Olá, ${a.client_name}! Passando para lembrar do seu horário ${quando}, ` +
    `${formatarDataHora(proxima.starts_at)}, para ${proxima.service_name}. ` +
    `Endereço: ${estado.settings.address}. ` +
    (Number(a.balance_amount) > 0
      ? `Restante a pagar: ${dinheiro(a.balance_amount)}. ` : "") +
    `Até lá! 🌸`;
}

function mensagemProfissional(a) {
  return `Novo agendamento confirmado: ${a.client_name}.\n` +
    `${textoSessoes(sessoesDoAgendamento(a))}\n` +
    `Sinal de ${dinheiro(a.deposit_amount)} confirmado. ` +
    `Restante: ${dinheiro(a.balance_amount)}. WhatsApp da cliente: ${a.client_whatsapp}.`;
}

function relatorioSintomas(a) {
  const s = a.symptoms || {};
  if (!s.sintomas?.length && !a.notes) return "";
  const partes = [];
  if (s.sintomas?.length) partes.push("Sentindo: " + s.sintomas.join(", "));
  if (s.intensidade) partes.push("Intensidade: " + s.intensidade);
  if (s.pressao_preferida) partes.push("Pressão preferida: " + s.pressao_preferida);
  if (s.cuidados?.length) partes.push("Cuidados: " + s.cuidados.join(", "));
  if (s.observacao) partes.push("Observação dela: " + s.observacao);
  if (a.notes) partes.push("Observação no agendamento: " + a.notes);
  return `<div class="relatorio"><strong>Relatório da cliente</strong><br>` +
    partes.map(escapar).join("<br>") + "</div>";
}

function renderizarAgenda() {
  const filtro = $("filtro-status").value;
  let lista = estado.agendamentos;
  if (filtro === "ativos") {
    lista = lista.filter((a) =>
      ["hold", "awaiting_confirmation", "confirmed"].includes(a.status));
  } else if (filtro !== "todos") {
    lista = lista.filter((a) => a.status === filtro);
  }

  if (!lista.length) {
    $("lista-agendamentos").innerHTML =
      '<div class="vazio">Nenhum agendamento aqui por enquanto.</div>';
    return;
  }

  $("lista-agendamentos").innerHTML = lista.map((a) => {
    const espaco = Number(a.total_amount) * Number(estado.settings.space_percent) / 100;
    const profissional = Number(a.total_amount) - espaco;
    const pendente = ["hold", "awaiting_confirmation"].includes(a.status);
    const confirmado = a.status === "confirmed";
    const pacote = a.booking_type === "package";
    const sessoes = sessoesDoAgendamento(a);
    const listaSessoes = `<ul class="sessoes-agendamento">${sessoes.map((s, i) => `
      <li>📅 <strong>${i + 1}ª sessão · ${escapar(s.service_name)}</strong> —
        ${escapar(formatarDataHora(s.starts_at))}
        ${s.status !== a.status ? `· ${escapar(rotuloStatus[s.status] || s.status)}` : ""}
        ${(pendente || confirmado) &&
          ["hold", "awaiting_confirmation", "confirmed"].includes(s.status)
          ? `<button class="botao botao-claro botao-pequeno" type="button"
              ${s.id ? `data-remarcar-sessao="${s.id}"` : `data-remarcar="${a.id}"`}>
              Remarcar esta sessão</button>` : ""}
        ${confirmado && s.status === "confirmed"
          ? `<button class="botao botao-claro botao-pequeno" type="button"
              ${s.id ? `data-concluir-sessao="${s.id}"` : `data-concluir="${a.id}"`}>
              Marcar sessão como atendida</button>` : ""}
      </li>`).join("")}</ul>`;
    return `<article class="agendamento">
      <div class="agendamento-topo">
        <strong>${escapar(a.client_name)} · ${escapar(a.service_summary)}</strong>
        <span class="status ${classeStatus(a.status)}">${rotuloStatus[a.status]}</span>
      </div>
      ${listaSessoes}
      <p>
      📱 WhatsApp: ${escapar(a.client_whatsapp)}
      ${a.whatsapp_confirmed ? " (confirmado por ela)" : " (ainda não confirmado por ela)"}<br>
      💰 Total ${dinheiro(a.total_amount)}
      ${Number(a.discount_amount) ? `(desconto de ${dinheiro(a.discount_amount)})` : ""}
      · Sinal ${dinheiro(a.deposit_amount)} · Restante ${dinheiro(a.balance_amount)}<br>
      🏠 Espaço (${Number(estado.settings.space_percent)}%): ${dinheiro(espaco)} ·
      🌸 Profissional: ${dinheiro(profissional)}</p>
      ${relatorioSintomas(a)}
      <div class="agendamento-acoes">
        ${pendente ? `<button class="botao botao-verde botao-pequeno" type="button"
          data-confirmar="${a.id}">Confirmar sinal recebido</button>
          <button class="botao botao-perigo botao-pequeno" type="button"
            data-recusar="${a.id}">${pacote ? "Sinal não caiu (recusar pacote)" : "Sinal não caiu"}</button>` : ""}
        ${confirmado ? `
          <a class="botao botao-principal botao-pequeno" target="_blank" rel="noopener"
            href="${linkWhatsApp(a.client_whatsapp, mensagemConfirmacao(a))}">
            Enviar confirmação no WhatsApp</a>
          <a class="botao botao-claro botao-pequeno" target="_blank" rel="noopener"
            href="${linkWhatsApp(estado.settings.professional_whatsapp, mensagemProfissional(a))}">
            Registrar no meu WhatsApp</a>
          <a class="botao botao-claro botao-pequeno" target="_blank" rel="noopener"
            href="${linkWhatsApp(a.client_whatsapp, mensagemLembrete(a, "amanhã"))}">
            Lembrete de amanhã</a>
          <a class="botao botao-claro botao-pequeno" target="_blank" rel="noopener"
            href="${linkWhatsApp(a.client_whatsapp, mensagemLembrete(a, "daqui a pouco"))}">
            Lembrete 2h antes</a>` : ""}
        ${pendente || confirmado ? `
          <button class="botao botao-perigo botao-pequeno" type="button"
            data-cancelar="${a.id}">${pacote ? "Cancelar pacote inteiro" : "Cancelar"}</button>` : ""}
        <a class="botao botao-claro botao-pequeno" target="_blank" rel="noopener"
          href="${linkWhatsApp(a.client_whatsapp, "Olá, " + a.client_name + "! Aqui é a Carolyne, do " + estado.settings.business_name + ".")}">
          Falar com a cliente</a>
      </div>
    </article>`;
  }).join("");

  const ligar = (atributo, funcao) => {
    document.querySelectorAll(`[data-${atributo}]`).forEach((botao) => {
      botao.addEventListener("click", () => funcao(botao.dataset[
        atributo.replace(/-([a-z])/g, (_, letra) => letra.toUpperCase())]));
    });
  };
  ligar("confirmar", confirmarSinal);
  ligar("recusar", (id) => mudarStatus(id, "rejected",
    "Marcar que o sinal não caiu? Todos os horários serão liberados."));
  ligar("cancelar", (id) => mudarStatus(id, "cancelled",
    "Cancelar? Se for pacote, todas as sessões serão canceladas e os horários liberados."));
  ligar("concluir", (id) => mudarStatus(id, "completed"));
  ligar("remarcar", remarcar);
  ligar("remarcar-sessao", remarcarSessao);
  ligar("concluir-sessao", concluirSessao);
}

async function confirmarSinal(id) {
  if (!confirm("Você conferiu na Ton que o sinal caiu? " +
    "Só confirme depois de ver o dinheiro na conta.")) return;
  const { error } = await db.rpc("admin_confirm_booking", { p_booking_id: id });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
  alert("Sinal confirmado! Agora use o botão verde na agenda para enviar " +
    "a confirmação no WhatsApp da cliente.");
}

async function mudarStatus(id, status, pergunta) {
  if (pergunta && !confirm(pergunta)) return;
  const { error } = await db.rpc("admin_set_booking_status", {
    p_booking_id: id, p_status: status
  });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

async function remarcar(id) {
  const agendamento = estado.agendamentos.find((a) => a.id === id);
  const atual = new Date(agendamento.starts_at).toLocaleString("sv-SE", {
    timeZone: "America/Sao_Paulo"
  }).slice(0, 16).replace(" ", "T");
  const novo = prompt(
    "Novo dia e horário (AAAA-MM-DDTHH:MM), horário de Belo Horizonte:", atual);
  if (!novo) return;
  const data = new Date(novo + ":00-03:00");
  if (Number.isNaN(data.getTime())) {
    mostrarErro("erro-painel", "Data inválida. Use o formato AAAA-MM-DDTHH:MM.");
    return;
  }
  const { error } = await db.rpc("admin_reschedule_booking", {
    p_booking_id: id, p_starts_at: data.toISOString()
  });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

async function remarcarSessao(id) {
  const sessao = estado.sessoesAgendamentos.find((s) => s.id === id);
  if (!sessao) return;
  const atual = new Date(sessao.starts_at).toLocaleString("sv-SE", {
    timeZone: "America/Sao_Paulo"
  }).slice(0, 16).replace(" ", "T");
  const novo = prompt(
    `Novo dia e horário da sessão de ${sessao.service_name} ` +
    "(AAAA-MM-DDTHH:MM), horário de Belo Horizonte:", atual);
  if (!novo) return;
  const data = new Date(novo + ":00-03:00");
  if (Number.isNaN(data.getTime())) {
    mostrarErro("erro-painel", "Data inválida. Use o formato AAAA-MM-DDTHH:MM.");
    return;
  }
  const { error } = await db.rpc("admin_reschedule_session", {
    p_session_id: id, p_starts_at: data.toISOString()
  });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

async function concluirSessao(id) {
  const { error } = await db.rpc("admin_complete_session", { p_session_id: id });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

const nomesDias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function renderizarDisponibilidade() {
  const regras = nomesDias.map((nome, dia) =>
    estado.weeklyRules.find((r) => r.weekday === dia) ||
    { weekday: dia, is_open: dia >= 1 && dia <= 5, start_time: "08:00", end_time: "18:00", slot_minutes: 60 });

  $("regras-semanais").innerHTML = regras.map((r) => `
    <div class="linha-admin">
      <strong>${nomesDias[r.weekday]}</strong>
      <label class="aceite">
        <input type="checkbox" data-regra-aberto="${r.weekday}" ${r.is_open ? "checked" : ""}>
        <span>Atendo</span>
      </label>
      <label class="campo"><span>Das</span>
        <input type="time" data-regra-inicio="${r.weekday}" value="${String(r.start_time).slice(0, 5)}"></label>
      <label class="campo"><span>Até</span>
        <input type="time" data-regra-fim="${r.weekday}" value="${String(r.end_time).slice(0, 5)}"></label>
    </div>`).join("");

  $("lista-excecoes").innerHTML = estado.overrides.length
    ? estado.overrides.map((o) => `
      <div class="linha-admin">
        <span><strong>${escapar(o.date.split("-").reverse().join("/"))}</strong> ·
          ${o.is_open ? `atende das ${String(o.start_time).slice(0, 5)} às ${String(o.end_time).slice(0, 5)}` : "não atende"}
          ${o.note ? "· " + escapar(o.note) : ""}</span>
        <button class="botao botao-perigo botao-pequeno" type="button"
          data-excluir-excecao="${o.id}">Excluir</button>
      </div>`).join("")
    : '<p class="dica">Nenhuma data especial cadastrada.</p>';

  $("lista-bloqueios").innerHTML = estado.bloqueios.length
    ? estado.bloqueios.map((b) => `
      <div class="linha-admin">
        <span><strong>${escapar(formatarDataHora(b.starts_at))}</strong>
          até ${escapar(formatarHora(b.ends_at))}
          ${b.reason ? "· " + escapar(b.reason) : ""}</span>
        <button class="botao botao-perigo botao-pequeno" type="button"
          data-excluir-bloqueio="${b.id}">Excluir</button>
      </div>`).join("")
    : '<p class="dica">Nenhum horário bloqueado.</p>';

  document.querySelectorAll("[data-excluir-excecao]").forEach((botao) =>
    botao.addEventListener("click", () =>
      excluirRegistro("date_overrides", botao.dataset.excluirExcecao)));
  document.querySelectorAll("[data-excluir-bloqueio]").forEach((botao) =>
    botao.addEventListener("click", () =>
      excluirRegistro("blocked_slots", botao.dataset.excluirBloqueio)));
}

async function excluirRegistro(tabela, id) {
  if (!confirm("Excluir este registro?")) return;
  const { error } = await db.from(tabela).delete().eq("id", id);
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

async function salvarRegras() {
  const linhas = nomesDias.map((_, dia) => ({
    weekday: dia,
    is_open: document.querySelector(`[data-regra-aberto="${dia}"]`).checked,
    start_time: document.querySelector(`[data-regra-inicio="${dia}"]`).value,
    end_time: document.querySelector(`[data-regra-fim="${dia}"]`).value,
    slot_minutes: 60
  }));
  const { error } = await db.from("weekly_rules").upsert(linhas);
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
  alert("Horário semanal salvo.");
}

async function salvarExcecao() {
  const data = $("excecao-data").value;
  if (!data) return mostrarErro("erro-painel", "Escolha a data.");
  const { error } = await db.from("date_overrides").upsert({
    date: data,
    is_open: $("excecao-aberto").value === "true",
    start_time: $("excecao-inicio").value,
    end_time: $("excecao-fim").value,
    note: $("excecao-nota").value.trim()
  }, { onConflict: "date" });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

async function salvarBloqueio() {
  const inicio = $("bloqueio-inicio").value;
  const fim = $("bloqueio-fim").value;
  if (!inicio || !fim || fim <= inicio) {
    return mostrarErro("erro-painel", "Informe começo e fim do bloqueio.");
  }
  const { error } = await db.from("blocked_slots").insert({
    starts_at: new Date(inicio + ":00-03:00").toISOString(),
    ends_at: new Date(fim + ":00-03:00").toISOString(),
    reason: $("bloqueio-motivo").value.trim()
  });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

function renderizarServicosAdmin() {
  $("lista-servicos-admin").innerHTML = estado.services.map((s) => `
    <div class="linha-admin">
      <label class="campo"><span>Nome</span>
        <input type="text" data-servico-nome="${s.id}" value="${escapar(s.name)}"></label>
      <label class="campo"><span>Preço (R$)</span>
        <input type="number" min="0" step="0.01" data-servico-preco="${s.id}" value="${s.price}"></label>
      <label class="campo"><span>Duração (min)</span>
        <input type="number" min="15" step="5" data-servico-duracao="${s.id}" value="${s.duration_minutes}"></label>
      <label class="campo"><span>Descrição</span>
        <input type="text" data-servico-descricao="${s.id}" value="${escapar(s.description)}"></label>
      <label class="aceite">
        <input type="checkbox" data-servico-ativo="${s.id}" ${s.active !== false ? "checked" : ""}>
        <span>Visível no site</span>
      </label>
      <button class="botao botao-principal botao-pequeno" type="button"
        data-salvar-servico="${s.id}">Salvar</button>
    </div>`).join("");

  document.querySelectorAll("[data-salvar-servico]").forEach((botao) => {
    botao.addEventListener("click", () => salvarServico(botao.dataset.salvarServico));
  });
}

async function salvarServico(id) {
  const pegar = (atributo) =>
    document.querySelector(`[data-servico-${atributo}="${id}"]`);
  const { error } = await db.from("services").update({
    name: pegar("nome").value.trim(),
    price: Number(pegar("preco").value),
    duration_minutes: Number(pegar("duracao").value),
    description: pegar("descricao").value.trim(),
    active: pegar("ativo").checked
  }).eq("id", id);
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
  renderizarServicos();
  alert("Massagem salva.");
}

async function adicionarServico() {
  const nome = $("novo-servico-nome").value.trim();
  const preco = Number($("novo-servico-preco").value);
  if (!nome || !(preco >= 0)) {
    return mostrarErro("erro-painel", "Informe nome e preço da nova massagem.");
  }
  const slug = nome.toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
  const { error } = await db.from("services").insert({
    slug,
    name: nome,
    price: preco,
    duration_minutes: Number($("novo-servico-duracao").value) || 60,
    description: $("novo-servico-descricao").value.trim(),
    sort_order: estado.services.length + 1
  });
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
  renderizarServicos();
}

function renderizarFinanceiro() {
  // Cada agendamento (avulsa ou pacote inteiro) entra uma vez so aqui,
  // mesmo tendo varias sessoes: receita, desconto e 30%/70% nao duplicam.
  const validos = estado.agendamentos.filter((a) =>
    ["confirmed", "completed"].includes(a.status));
  const soma = (campo) => validos.reduce((s, a) => s + Number(a[campo] || 0), 0);
  const total = soma("total_amount");
  const descontos = soma("discount_amount");
  const sinais = soma("deposit_amount");
  const saldos = soma("balance_amount");
  const percentualEspaco = Number(estado.settings.space_percent);
  const espaco = total * percentualEspaco / 100;
  const profissional = total - espaco;
  const despesas = estado.despesas.reduce((s, d) => s + Number(d.amount), 0);

  const cartoes = [
    ["Total vendido (confirmado)", total],
    ["Descontos dados", descontos],
    ["Sinais confirmados", sinais],
    ["Saldos a receber", saldos],
    [`Espaço (${percentualEspaco}%)`, espaco],
    [`Profissional (${100 - percentualEspaco}%)`, profissional],
    ["Despesas lançadas", despesas],
    ["Resultado (total − despesas)", total - despesas]
  ];
  $("resumo-financeiro").innerHTML = cartoes.map(([rotulo, valor]) => `
    <div class="resumo-cartao"><small>${rotulo}</small>
      <strong>${dinheiro(valor)}</strong></div>`).join("");

  $("lista-despesas").innerHTML = estado.despesas.length
    ? estado.despesas.map((d) => `
      <div class="linha-admin">
        <span><strong>${escapar(d.description)}</strong> ·
          ${escapar(d.category)} ·
          ${escapar(d.expense_date.split("-").reverse().join("/"))} ·
          ${dinheiro(d.amount)}</span>
        <button class="botao botao-perigo botao-pequeno" type="button"
          data-excluir-despesa="${d.id}">Excluir</button>
      </div>`).join("")
    : '<p class="dica">Nenhuma despesa lançada.</p>';

  document.querySelectorAll("[data-excluir-despesa]").forEach((botao) =>
    botao.addEventListener("click", () =>
      excluirRegistro("expenses", botao.dataset.excluirDespesa)));
}

async function adicionarDespesa() {
  const descricao = $("despesa-descricao").value.trim();
  const valor = Number($("despesa-valor").value);
  if (!descricao || !(valor > 0)) {
    return mostrarErro("erro-painel", "Informe descrição e valor da despesa.");
  }
  const { error } = await db.from("expenses").insert({
    description: descricao,
    amount: valor,
    category: $("despesa-categoria").value.trim() || "geral",
    expense_date: $("despesa-data").value || new Date().toISOString().slice(0, 10)
  });
  if (error) return mostrarErro("erro-painel", error.message);
  $("despesa-descricao").value = "";
  $("despesa-valor").value = "";
  await carregarPainel();
}

function baixarCsv(nomeArquivo, linhas) {
  const conteudo = "\uFEFF" + linhas
    .map((linha) => linha.map((celula) =>
      '"' + String(celula ?? "").replaceAll('"', '""') + '"').join(";"))
    .join("\n");
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  link.click();
  URL.revokeObjectURL(url);
}

function exportarAgendamentos() {
  const percentual = Number(estado.settings.space_percent);
  const linhas = [[
    "Cliente", "WhatsApp", "Serviço", "Tipo", "Sessões", "Datas das sessões",
    "Status", "Subtotal", "Desconto", "Total", "Sinal", "Restante",
    "Espaço", "Profissional"
  ]];
  // Uma linha por agendamento: o pacote nao duplica valores no CSV.
  estado.agendamentos.forEach((a) => {
    const espaco = Number(a.total_amount) * percentual / 100;
    linhas.push([
      a.client_name, a.client_whatsapp, a.service_summary,
      a.booking_type === "package" ? "Pacote" : "Avulsa", a.sessions_count,
      sessoesDoAgendamento(a).map((s) =>
        `${s.service_name}: ${formatarDataHora(s.starts_at)}`).join(" | "),
      rotuloStatus[a.status],
      a.subtotal, a.discount_amount, a.total_amount,
      a.deposit_amount, a.balance_amount,
      espaco.toFixed(2), (Number(a.total_amount) - espaco).toFixed(2)
    ]);
  });
  baixarCsv("agendamentos.csv", linhas);
}

function exportarDespesas() {
  const linhas = [["Descrição", "Categoria", "Data", "Valor"]];
  estado.despesas.forEach((d) =>
    linhas.push([d.description, d.category, d.expense_date, d.amount]));
  baixarCsv("despesas.csv", linhas);
}

function renderizarAlertas() {
  const limite = Number(estado.settings.weekend_alert_threshold) || 3;
  $("texto-limite-alerta").textContent =
    `Quando ${limite} ou mais pessoas pedirem o mesmo fim de semana, ` +
    "o grupo fica destacado aqui para você decidir se abre a agenda. " +
    "Você pode mudar esse número em Configurações.";

  const aguardando = estado.alertas.filter((a) => a.status === "waiting");
  if (!aguardando.length) {
    $("lista-alertas").innerHTML =
      '<div class="vazio">Nenhum alerta de fim de semana aguardando.</div>';
    return;
  }

  const grupos = {};
  aguardando.forEach((alerta) => {
    (grupos[alerta.weekend_start] = grupos[alerta.weekend_start] || []).push(alerta);
  });

  $("lista-alertas").innerHTML = Object.entries(grupos)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sabado, lista]) => {
      const domingo = new Date(sabado + "T12:00:00");
      domingo.setDate(domingo.getDate() + 1);
      const formatar = (d) => d.toLocaleDateString("pt-BR",
        { day: "2-digit", month: "2-digit", year: "numeric" });
      const atingiu = lista.length >= limite;
      return `<div class="grupo-alerta ${atingiu ? "destaque" : ""}">
        <h3>Fim de semana de ${formatar(new Date(sabado + "T12:00:00"))}
          e ${formatar(domingo)} · ${lista.length} interessada(s)</h3>
        ${atingiu ? `<p><strong>Demanda suficiente para pensar em abrir a agenda.</strong>
          Abra a data em Disponibilidade e avise as clientes abaixo.</p>` : ""}
        ${lista.map((a) => `
          <div class="linha-admin">
            <span><strong>${escapar(a.client_name)}</strong> ·
              ${a.preferred_day === "sabado" ? "sábado"
                : a.preferred_day === "domingo" ? "domingo" : "sábado ou domingo"} ·
              ${a.preferred_period === "manha" ? "manhã"
                : a.preferred_period === "tarde" ? "tarde" : "qualquer período"}
              ${a.service_name ? "· " + escapar(a.service_name) : ""}</span>
            <a class="botao botao-principal botao-pequeno" target="_blank" rel="noopener"
              href="${linkWhatsApp(a.client_whatsapp,
                `Olá, ${a.client_name}! Aqui é a Carolyne, do ${estado.settings.business_name}. ` +
                "Você pediu atendimento no fim de semana e eu abri alguns horários. " +
                "Quer que eu te passe as opções?")}">Avisar no WhatsApp</a>
            <button class="botao botao-claro botao-pequeno" type="button"
              data-alerta-contatado="${a.id}">Já avisei</button>
            <button class="botao botao-perigo botao-pequeno" type="button"
              data-alerta-descartar="${a.id}">Descartar</button>
          </div>`).join("")}
      </div>`;
    }).join("");

  document.querySelectorAll("[data-alerta-contatado]").forEach((botao) =>
    botao.addEventListener("click", () =>
      mudarAlerta(botao.dataset.alertaContatado, "contacted")));
  document.querySelectorAll("[data-alerta-descartar]").forEach((botao) =>
    botao.addEventListener("click", () =>
      mudarAlerta(botao.dataset.alertaDescartar, "dismissed")));
}

async function mudarAlerta(id, status) {
  const { error } = await db.from("weekend_alerts")
    .update({ status }).eq("id", id);
  if (error) return mostrarErro("erro-painel", error.message);
  await carregarPainel();
}

function preencherConfiguracoes() {
  const s = estado.settings;
  $("config-nome").value = s.business_name || "";
  $("config-whatsapp").value = s.professional_whatsapp || "";
  $("config-endereco").value = s.address || "";
  $("config-limite-alerta").value = s.weekend_alert_threshold || 3;
  $("config-ton-avulsa").value = s.ton_link_single || "";
  $("config-ton-pacote").value = s.ton_link_package || "";
  $("config-minutos").value = s.hold_minutes || 30;
  $("config-porcentagem-espaco").value = s.space_percent ?? 30;
}

async function salvarConfiguracoes() {
  const { error } = await db.from("settings").update({
    business_name: $("config-nome").value.trim(),
    professional_whatsapp: somenteDigitos($("config-whatsapp").value),
    address: $("config-endereco").value.trim(),
    weekend_alert_threshold: Number($("config-limite-alerta").value) || 3,
    ton_link_single: $("config-ton-avulsa").value.trim(),
    ton_link_package: $("config-ton-pacote").value.trim(),
    hold_minutes: Number($("config-minutos").value) || 30,
    space_percent: Number($("config-porcentagem-espaco").value),
    updated_at: new Date().toISOString()
  }).eq("id", 1);
  if (error) return mostrarErro("erro-painel", error.message);
  $("sucesso-configuracoes").hidden = false;
  await carregarPainel();
}

function trocarAbaPainel(nome) {
  document.querySelectorAll("[data-aba-painel]").forEach((aba) =>
    aba.classList.toggle("ativa", aba.dataset.abaPainel === nome));
  ["agenda", "disponibilidade", "servicos-admin", "financeiro", "alertas", "configuracoes"]
    .forEach((aba) => { $("aba-" + aba).hidden = aba !== nome; });
}

function ligarEventos() {
  $("ver-indicacao").addEventListener("click", recomendar);
  $("aba-avulsa").addEventListener("click", () => {
    estado.tipo = "single"; atualizarAbas();
  });
  $("aba-pacote").addEventListener("click", () => {
    estado.tipo = "package"; atualizarAbas();
  });
  $("data-agendamento").addEventListener("change", carregarHorarios);
  $("reservar-horario").addEventListener("click", reservarHorario);
  $("ja-paguei").addEventListener("click", avisarPagamento);
  $("salvar-whatsapp").addEventListener("click", salvarWhatsAppCliente);
  $("novo-agendamento").addEventListener("click", reiniciarAgendamento);
  $("enviar-alerta").addEventListener("click", enviarAlertaFimDeSemana);

  $("abrir-login").addEventListener("click", abrirLogin);
  $("fechar-login").addEventListener("click", () => { $("modal-login").hidden = true; });
  $("modal-login").addEventListener("click", (evento) => {
    if (evento.target === $("modal-login")) $("modal-login").hidden = true;
  });
  $("entrar").addEventListener("click", entrar);
  $("login-senha").addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") entrar();
  });
  $("esqueci-senha").addEventListener("click", esqueciSenha);
  $("sair-painel").addEventListener("click", sair);
  $("fechar-painel").addEventListener("click", () => {
    $("painel").hidden = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $("atualizar-painel").addEventListener("click", carregarPainel);
  document.querySelectorAll("[data-aba-painel]").forEach((aba) =>
    aba.addEventListener("click", () => trocarAbaPainel(aba.dataset.abaPainel)));
  $("filtro-status").addEventListener("change", renderizarAgenda);
  $("salvar-regras").addEventListener("click", salvarRegras);
  $("salvar-excecao").addEventListener("click", salvarExcecao);
  $("salvar-bloqueio").addEventListener("click", salvarBloqueio);
  $("adicionar-servico").addEventListener("click", adicionarServico);
  $("adicionar-despesa").addEventListener("click", adicionarDespesa);
  $("exportar-agendamentos").addEventListener("click", exportarAgendamentos);
  $("exportar-despesas").addEventListener("click", exportarDespesas);
  $("salvar-configuracoes").addEventListener("click", salvarConfiguracoes);
}

function prepararDatas() {
  const hoje = new Date();
  const textoHoje = hoje.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  $("data-agendamento").min = textoHoje;
  $("alerta-data").min = textoHoje;
  $("despesa-data").value = textoHoje;

  let proximoDiaUtil = new Date(hoje);
  while ([0, 6].includes(proximoDiaUtil.getDay())) {
    proximoDiaUtil.setDate(proximoDiaUtil.getDate() + 1);
  }
  $("data-agendamento").value =
    proximoDiaUtil.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

  const sabado = new Date(hoje);
  sabado.setDate(sabado.getDate() + ((6 - sabado.getDay() + 7) % 7 || 7));
  $("alerta-data").value =
    sabado.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

async function iniciar() {
  montarQuiz();
  ligarEventos();
  prepararDatas();
  await carregarDadosPublicos();
  atualizarAbas();
  if (db) {
    await carregarHorarios();
    db.auth.onAuthStateChange(async (evento, sessao) => {
      if (evento === "PASSWORD_RECOVERY") {
        const novaSenha = prompt("Digite sua nova senha (mínimo 6 caracteres):");
        if (novaSenha && novaSenha.length >= 6) {
          const { error } = await db.auth.updateUser({ password: novaSenha });
          alert(error ? "Não foi possível trocar a senha." : "Senha trocada. Faça login de novo.");
          await db.auth.signOut();
        }
        return;
      }
      if (evento === "SIGNED_IN" && sessao?.user && !estado.usuario) {
        await verificarAdmin(sessao.user);
      }
    });
    const { data } = await db.auth.getSession();
    if (data.session?.user && !window.location.hash.includes("type=recovery")) {
      await verificarAdmin(data.session.user);
    }
    if (new URLSearchParams(window.location.search).get("painel") === "1" && !estado.usuario) {
      abrirLogin();
    }
  }
}

document.addEventListener("DOMContentLoaded", iniciar);
