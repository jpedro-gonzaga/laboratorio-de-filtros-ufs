import { filtros, centralHz, meiaPotencia, resposta } from "./modelo.js";

const intervalos = {
  amplo: { min: 2, max: 10000, ganho: [-42, 4], marcas: [2, 10, 100, 1000, 10000] },
  cortes: { min: 40, max: 600, ganho: [-16, 3], marcas: [40, 60, 100, 159, 260, 400, 600] },
};
let modo = "baixa";
let zoom = "amplo";
let frequencia = centralHz;
let atualizacaoPendente = false;
let leituras = [];
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const magnitude = document.querySelector("#magnitude");
const fase = document.querySelector("#fase");
const mapa = document.querySelector("#mapa");
const controle = document.querySelector("#frequencia");
const botoesModo = [...document.querySelectorAll("[data-modo]")];
const botoesZoom = [...document.querySelectorAll("[data-zoom]")];

const selecionar = seletor => document.querySelector(seletor);
const ativos = () => modo === "todos" ? Object.values(filtros) : [filtros[modo]];
const pontos = () => modo === "todos" ? filtros.faixa.pontos : filtros[modo].pontos;
const formatar = valor => decimal.format(Math.abs(valor) < .005 ? 0 : valor).replace("-", "−");

function preparar(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const fator = Math.min(window.devicePixelRatio || 1, 3);
  const largura = Math.round(width * fator);
  const altura = Math.round(height * fator);
  if (canvas.width !== largura || canvas.height !== altura) {
    canvas.width = largura;
    canvas.height = altura;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(fator, 0, 0, fator, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function linha(ctx, x1, y1, x2, y2, cor, largura = 1, traco = []) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = cor;
  ctx.lineWidth = largura;
  ctx.setLineDash(traco);
  ctx.stroke();
  ctx.setLineDash([]);
}

function circulo(ctx, x, y, raio, preenchimento, borda = preenchimento) {
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fillStyle = preenchimento;
  ctx.strokeStyle = borda;
  ctx.lineWidth = 1.6;
  ctx.fill();
  ctx.stroke();
}

function geometriaBode(width, height, eixo) {
  return { esquerda: 43, direita: width - 29, topo: 12, base: height - (eixo ? 29 : 10) };
}

function plotarBode(canvas, propriedade) {
  const { ctx, width, height } = preparar(canvas);
  const temEixo = propriedade === "fase";
  const { esquerda, direita, topo, base } = geometriaBode(width, height, temEixo);
  const { min, max, marcas, ganho } = intervalos[zoom];
  const intervaloY = temEixo ? [-100, 100] : ganho;
  const marcasY = temEixo ? [-90, -45, 0, 45, 90] : zoom === "amplo" ? [-40, -30, -20, -10, 0] : [-15, -10, -5, 0];
  const proporcao = f => Math.log(f / min) / Math.log(max / min);
  const x = f => esquerda + (direita - esquerda) * proporcao(f);
  const y = v => base - (base - topo) * (v - intervaloY[0]) / (intervaloY[1] - intervaloY[0]);

  ctx.font = "12px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "#c6d0c3";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (const valor of marcasY) {
    linha(ctx, esquerda, y(valor), direita, y(valor), valor === 0 ? "#576656" : "#374439");
    ctx.fillText(numero.format(valor).replace("-", "−"), esquerda - 9, y(valor));
  }
  ctx.textAlign = "center";
  const marcasX = width < 440 && zoom === "cortes" ? [40, 100, 260, 600] : marcas;
  for (const valor of marcasX) {
    linha(ctx, x(valor), topo, x(valor), base, "#354138");
    if (temEixo) ctx.fillText(numero.format(valor), x(valor), base + 16);
  }
  linha(ctx, esquerda, base, direita, base, "#536052");
  if (!temEixo) {
    linha(ctx, esquerda, y(meiaPotencia), direita, y(meiaPotencia), "#929b8f", 1, [2, 4]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(esquerda - 1, topo, direita - esquerda + 2, base - topo);
  ctx.clip();
  for (const ponto of pontos()) {
    linha(ctx, x(ponto.freq), topo, x(ponto.freq), base, "#758473", .9, ponto.centro ? [2, 3] : [5, 5]);
  }
  const valores = ativos();
  for (const filtro of valores) {
    ctx.beginPath();
    for (let passo = 0; passo <= 320; passo += 1) {
      const f = min * (max / min) ** (passo / 320);
      const dy = y(resposta(filtro, f)[propriedade]);
      if (passo === 0) ctx.moveTo(x(f), dy);
      else ctx.lineTo(x(f), dy);
    }
    ctx.strokeStyle = filtro.cor;
    ctx.lineWidth = 2.45;
    ctx.lineJoin = "round";
    ctx.setLineDash(modo === "todos" ? filtro.traco : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  linha(ctx, x(frequencia), topo, x(frequencia), base, "#f1f5ec", 1.15);
  for (const filtro of valores) {
    circulo(ctx, x(frequencia), y(resposta(filtro, frequencia)[propriedade]), 4.3, "#171e19", filtro.cor);
  }
  ctx.restore();
}

function desenharMapa() {
  const { ctx, width, height } = preparar(mapa);
  const escala = Math.min((width - 80) / 1950, (height - 52) / 2200);
  const x = real => width / 2 + (real + 480) * escala;
  const y = imaginario => (height - 26) / 2 - imaginario * escala;
  const x0 = x(-1450);
  const x1 = x(490);
  const y0 = y(1100);
  const y1 = y(-1100);
  ctx.font = "12px Segoe UI, system-ui, sans-serif";
  ctx.fillStyle = "#485548";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (const real of [-1000, -500, 0]) {
    linha(ctx, x(real), y0, x(real), y1, real === 0 ? "#727e74" : "#dde2dc");
    ctx.fillText(numero.format(real).replace("-", "−"), x(real), y1 + 13);
  }
  ctx.textAlign = "right";
  for (const imaginario of [-1000, -500, 0, 500, 1000]) {
    linha(ctx, x0, y(imaginario), x1, y(imaginario), imaginario === 0 ? "#727e74" : "#dde2dc");
    ctx.fillText(numero.format(imaginario).replace("-", "−"), x0 - 7, y(imaginario));
  }
  ctx.strokeStyle = "#c5cec4";
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.textAlign = "center";
  ctx.fillText("Re(s) · s⁻¹", (x0 + x1) / 2, height - 5);
  ctx.save();
  ctx.translate(x0 - 56, (y0 + y1) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Im(s) · s⁻¹", 0, 0);
  ctx.restore();
  const encontrados = new Set();
  for (const filtro of ativos()) {
    for (const [real, imaginario] of filtro.polos) {
      const chave = `p,${real},${imaginario}`;
      if (encontrados.has(chave)) continue;
      encontrados.add(chave);
      linha(ctx, x(real) - 5, y(imaginario) - 5, x(real) + 5, y(imaginario) + 5, "#23382b", 2);
      linha(ctx, x(real) - 5, y(imaginario) + 5, x(real) + 5, y(imaginario) - 5, "#23382b", 2);
    }
    for (const [real, imaginario] of filtro.zeros) {
      const chave = `z,${real},${imaginario}`;
      if (encontrados.has(chave)) continue;
      encontrados.add(chave);
      circulo(ctx, x(real), y(imaginario), 5, "#fff", "#8a4d24");
    }
  }
}

function atualizarLeitura() {
  selecionar("#valor-frequencia").textContent = formatar(frequencia);
  selecionar("#valor-angular").textContent = `${formatar(2 * Math.PI * frequencia)} rad/s`;
  controle.setAttribute("aria-valuetext", `${formatar(frequencia)} hertz`);
  for (const { filtro, ganho, angulo } of leituras) {
    const valores = resposta(filtro, frequencia);
    ganho.textContent = `${formatar(valores.magnitude)} dB`;
    angulo.textContent = `${formatar(valores.fase)}°`;
  }
}

function desenhar() {
  atualizacaoPendente = false;
  atualizarLeitura();
  plotarBode(magnitude, "magnitude");
  plotarBode(fase, "fase");
}

function solicitarAtualizacao() {
  if (atualizacaoPendente) return;
  atualizacaoPendente = true;
  requestAnimationFrame(desenhar);
}

function definirFrequencia(valor) {
  const { min, max } = intervalos[zoom];
  frequencia = Math.min(Math.max(valor, min), max);
  controle.value = Math.round(1000 * Math.log(frequencia / min) / Math.log(max / min));
  solicitarAtualizacao();
}

function montarPainel() {
  const leitura = selecionar("#leituras");
  leitura.innerHTML = ativos().map(filtro => `
    <div class="leitura">
      <h3><span class="amostra" aria-hidden="true" style="color:${filtro.cor}"></span>${filtro.nome}</h3>
      <dl>
        <div><dt>Ganho</dt><dd data-ganho></dd></div>
        <div><dt>Fase</dt><dd data-fase></dd></div>
      </dl>
    </div>`).join("");
  leituras = ativos().map((filtro, i) => ({
    filtro, ganho: leitura.children[i].querySelector("[data-ganho]"), angulo: leitura.children[i].querySelector("[data-fase]"),
  }));
  const atalhos = selecionar("#atalhos");
  atalhos.replaceChildren();
  for (const ponto of pontos()) {
    const botao = document.createElement("button");
    botao.type = "button";
    const nome = document.createElement("span");
    nome.textContent = ponto.nome;
    const valor = document.createElement("span");
    valor.textContent = `${formatar(ponto.freq)} Hz`;
    botao.append(nome, valor);
    botao.addEventListener("click", () => definirFrequencia(ponto.freq));
    atalhos.append(botao);
  }
}

function escreverModelo() {
  const selecionados = ativos();
  selecionar("#nome-filtro").textContent = modo === "todos" ? "Comparação dos filtros" : selecionados[0].nome;
  selecionar("#formulas").innerHTML = selecionados.map(filtro => `
    <div class="equacao" aria-label="H${filtro.indice} de s igual a ${filtro.formula[0]} dividido por ${filtro.formula[1]}">
      <span><i>H</i>${filtro.indice}(<i>s</i>) =</span>
      <span class="fracao"><span>${filtro.formula[0]}</span><span>${filtro.formula[1]}</span></span>
    </div>`).join("");
  selecionar("#raizes").innerHTML = modo === "todos"
    ? selecionados.map(filtro => `<div><dt>${filtro.nome}</dt><dd>Polos: ${filtro.textoPolos}. Zeros: ${filtro.textoZeros}.</dd></div>`).join("")
    : `<div><dt>Polos</dt><dd>${selecionados[0].textoPolos}</dd></div><div><dt>Zeros</dt><dd>${selecionados[0].textoZeros}</dd></div>`;
  selecionar("#explicacao").textContent = modo === "todos"
    ? "Os dois filtros de primeira ordem compartilham o polo em −1000 s⁻¹. O passa-alta e o passa-faixa compartilham o zero na origem."
    : selecionados[0].resumo;
}

for (const botao of botoesModo) {
  botao.addEventListener("click", () => {
    modo = botao.dataset.modo;
    botoesModo.forEach(item => item.setAttribute("aria-pressed", String(item === botao)));
    montarPainel();
    escreverModelo();
    desenharMapa();
    solicitarAtualizacao();
  });
}
for (const botao of botoesZoom) {
  botao.addEventListener("click", () => {
    zoom = botao.dataset.zoom;
    botoesZoom.forEach(item => item.setAttribute("aria-pressed", String(item === botao)));
    definirFrequencia(frequencia);
  });
}
controle.addEventListener("input", () => {
  const { min, max } = intervalos[zoom];
  frequencia = min * (max / min) ** (Number(controle.value) / 1000);
  solicitarAtualizacao();
});

for (const canvas of [magnitude, fase]) {
  function lerPonteiro(evento) {
    const caixa = canvas.getBoundingClientRect();
    const { esquerda, direita, topo, base } = geometriaBode(caixa.width, caixa.height, canvas === fase);
    const px = evento.clientX - caixa.left;
    const py = evento.clientY - caixa.top;
    if (px < esquerda || px > direita || py < topo || py > base) return;
    const { min, max } = intervalos[zoom];
    definirFrequencia(min * (max / min) ** ((px - esquerda) / (direita - esquerda)));
  }
  canvas.addEventListener("pointerdown", lerPonteiro);
  canvas.addEventListener("pointermove", evento => {
    if (evento.pointerType === "mouse" || evento.buttons === 1) lerPonteiro(evento);
  });
}

montarPainel();
escreverModelo();
definirFrequencia(centralHz);
const tamanho = new ResizeObserver(() => {
  desenharMapa();
  solicitarAtualizacao();
});
[magnitude, fase, mapa].forEach(canvas => tamanho.observe(canvas));
