const angularCentral = 1000;
export const emHz = angular => angular / (2 * Math.PI);
const inferior = 500 * (Math.sqrt(5) - 1);
const superior = 500 * (Math.sqrt(5) + 1);

export const filtros = {
  baixa: {
    nome: "Passa-baixa", indice: "₁", cor: "#cef395", traco: [],
    numerador: [1000], denominador: [1, 1000],
    formula: ["1000", "s + 1000"],
    polos: [[-1000, 0]], zeros: [],
    textoPolos: "−1000 s⁻¹", textoZeros: "Nenhum zero finito",
    pontos: [{ nome: "Corte", freq: emHz(1000) }],
    resumo: "Transmite as componentes de baixa frequência, incluindo a componente contínua. Em altas frequências, o ganho cai a aproximadamente 20 dB por década.",
  },
  alta: {
    nome: "Passa-alta", indice: "₂", cor: "#ffc48c", traco: [9, 5],
    numerador: [1, 0], denominador: [1, 1000],
    formula: ["s", "s + 1000"],
    polos: [[-1000, 0]], zeros: [[0, 0]],
    textoPolos: "−1000 s⁻¹", textoZeros: "0",
    pontos: [{ nome: "Corte", freq: emHz(1000) }],
    resumo: "Atenua as componentes lentas e bloqueia a componente contínua. O ganho cresce na região de baixas frequências e tende a 0 dB nas altas.",
  },
  faixa: {
    nome: "Passa-faixa", indice: "₃", cor: "#d5c2ff", traco: [9, 4, 2, 4],
    numerador: [1000, 0], denominador: [1, 1000, 1e6],
    formula: ["1000s", "s² + 1000s + 10⁶"],
    polos: [[-500, 500 * Math.sqrt(3)], [-500, -500 * Math.sqrt(3)]], zeros: [[0, 0]],
    textoPolos: "(−500 ± j866,03) s⁻¹", textoZeros: "0",
    pontos: [
      { nome: "Corte inferior", freq: emHz(inferior) },
      { nome: "Centro", freq: emHz(angularCentral), centro: true },
      { nome: "Corte superior", freq: emHz(superior) },
    ],
    resumo: "Atinge ganho de 0 dB no centro e atenua frequências nos dois extremos. A banda de meia potência vai de 98,36 a 257,52 Hz.",
  },
};

export const centralHz = emHz(angularCentral);
export const meiaPotencia = -10 * Math.log10(2);

function avaliarEmJw(coeficientes, omega) {
  let real = 0;
  let imaginario = 0;
  for (const coeficiente of coeficientes) {
    [real, imaginario] = [coeficiente - imaginario * omega, real * omega];
  }
  return { real, imaginario };
}

export function resposta(filtro, frequencia) {
  const omega = 2 * Math.PI * frequencia;
  const n = avaliarEmJw(filtro.numerador, omega);
  const d = avaliarEmJw(filtro.denominador, omega);
  const modulo = Math.hypot(n.real, n.imaginario) / Math.hypot(d.real, d.imaginario);
  const argumento = Math.atan2(n.imaginario, n.real) - Math.atan2(d.imaginario, d.real);
  return { magnitude: 20 * Math.log10(modulo), fase: argumento * 180 / Math.PI };
}
