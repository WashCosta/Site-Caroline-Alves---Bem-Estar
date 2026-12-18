exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Metodo nao permitido" };
  }
  let dados = {};
  try { dados = JSON.parse(event.body || "{}"); } catch (e) {}
  const mensagem = String(dados.mensagem || "Nova pre-reserva aguardando confirmacao.").slice(0, 500);
  const resposta = await fetch("https://ntfy.sh/carolyne-reservas-b945298cb0a84b986475325b", {
    method: "POST",
    headers: {
      "Title": "Nova pre-reserva aguardando confirmacao",
      "Priority": "high",
      "Tags": "bell",
      "Click": "https://sitecabemestar.netlify.app/?painel=1"
    },
    body: mensagem
  });
  return { statusCode: resposta.ok ? 200 : 502, body: resposta.ok ? "ok" : "erro" };
};
