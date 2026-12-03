// Formatação de valores para exibir na tela

export function moeda(valor) {
  const n = Number(valor) || 0;
  return 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "2026-12-03" -> "03/12/2026" */
export function dataBR(data) {
  if (!data) return '–';
  const [a, m, d] = String(data).slice(0, 10).split('-');
  return d && m && a ? `${d}/${m}/${a}` : String(data);
}

/** Hoje no formato do banco (AAAA-MM-DD) */
export function hojeISO() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Texto digitado ("12,50") para número */
export function numero(texto) {
  if (typeof texto === 'number') return texto;
  let t = String(texto ?? '').trim();
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}

/** Número para o campo de texto ("12.5" -> "12,50") */
export function decimalCampo(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && valor !== '' && valor !== null ? n.toFixed(2).replace('.', ',') : '';
}

export function tempoDecorrido(minutos) {
  const m = Number(minutos) || 0;
  if (m >= 60) return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`;
  return `${m} min`;
}

export const FORMAS = { PIX: 'Pix', CREDITO: 'Crédito', DEBITO: 'Débito', DINHEIRO: 'Dinheiro', BOLETO: 'Boleto' };

export const CARGOS = ['Atendente / Caixa', 'Cozinheiro', 'Entregador', 'Gerente'];

export function rotuloCargo(cargo, nivel) {
  if (!cargo || cargo === 'FUNCIONARIO' || cargo === 'ADMIN') return nivel === 'ADMIN' ? 'Administrador' : 'Funcionário';
  return cargo;
}

export const ETAPAS = {
  NOVO: { rotulo: 'Novo', tom: 'azul' },
  PREPARO: { rotulo: 'Em preparo', tom: 'amarelo' },
  PRONTO: { rotulo: 'Pronto', tom: 'verde' },
  ENTREGUE: { rotulo: 'Entregue', tom: 'cinza' },
  CANCELADO: { rotulo: 'Cancelado', tom: 'vermelho' },
};
