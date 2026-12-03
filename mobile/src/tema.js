// Cores e medidas do app (mesma paleta do painel web: frontend/css/painel/dashboard.css)
export const cores = {
  fundo: '#0b0d12',
  cartao: '#12151c',
  cartaoAlto: '#191d26',
  borda: '#252a35',
  bordaForte: '#353c4b',
  texto: '#f2ede4',
  textoSuave: '#9aa3b2',
  textoApagado: '#7c8594',
  primaria: '#fa4444',
  primariaEscura: '#dc3434',
  primariaFundo: 'rgba(250, 68, 68, 0.12)',
  verde: '#34bb78',
  verdeFundo: 'rgba(52, 187, 120, 0.14)',
  amarelo: '#f0b84b',
  amareloFundo: 'rgba(240, 184, 75, 0.14)',
  azul: '#8faee8',
  azulFundo: 'rgba(143, 174, 232, 0.14)',
};

export const espaco = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };

export const raio = { s: 8, m: 12, l: 16, xl: 22 };

// Tons usados nos selos de situação (Ativo, Pendente, Atrasado...)
export const tons = {
  verde: { cor: cores.verde, fundo: cores.verdeFundo },
  vermelho: { cor: cores.primaria, fundo: cores.primariaFundo },
  amarelo: { cor: cores.amarelo, fundo: cores.amareloFundo },
  azul: { cor: cores.azul, fundo: cores.azulFundo },
  cinza: { cor: cores.textoSuave, fundo: 'rgba(154, 163, 178, 0.12)' },
};
