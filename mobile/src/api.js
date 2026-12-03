// Comunicação com o backend PHP (backend/api/app.php)
import Constants from 'expo-constants';
import * as armazenamento from './armazenamento';

const CHAVE_SERVIDOR = 'xtec_servidor';

let servidor = Constants.expoConfig?.extra?.apiUrl ?? '';
let token = null;
let aoExpirar = () => {};

export class ErroApi extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status;
  }
}

/** Carrega o endereço do servidor salvo pelo usuário (tela "Servidor" no login). */
export async function carregarServidor() {
  const salvo = await armazenamento.ler(CHAVE_SERVIDOR);
  if (salvo) servidor = salvo;
  return servidor;
}

export function obterServidor() {
  return servidor;
}

export async function definirServidor(url) {
  servidor = url.trim();
  await armazenamento.gravar(CHAVE_SERVIDOR, servidor);
}

export function definirToken(novo) {
  token = novo;
}

/** Função chamada quando o servidor responde 401 (sessão expirada ou conta desativada). */
export function quandoExpirar(fn) {
  aoExpirar = fn;
}

/**
 * Chama uma rota da API.
 *   api('clientes.listar', { params: { q: 'ana' } })      -> GET
 *   api('clientes.salvar', { corpo: { nome: 'Ana' } })    -> POST
 */
export async function api(rota, { params = {}, corpo } = {}) {
  if (!servidor) throw new ErroApi('Configure o endereço do servidor na tela de login.', 0);

  const consulta = new URLSearchParams({ r: rota });
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') consulta.append(k, String(v));
  });

  const cabecalhos = { Accept: 'application/json' };
  if (token) cabecalhos['X-Auth-Token'] = token;
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';

  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 15000);

  let resposta;
  try {
    resposta = await fetch(`${servidor}${servidor.includes('?') ? '&' : '?'}${consulta}`, {
      method: corpo !== undefined ? 'POST' : 'GET',
      headers: cabecalhos,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      signal: controle.signal,
    });
  } catch {
    throw new ErroApi('Não foi possível falar com o servidor. Confira o endereço e se o computador está na mesma rede Wi-Fi.', 0);
  } finally {
    clearTimeout(limite);
  }

  let dados = null;
  const texto = await resposta.text();
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    throw new ErroApi('O servidor respondeu algo inesperado. Confira se o endereço aponta para backend/api/app.php.', resposta.status);
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && token) aoExpirar();
    throw new ErroApi(dados?.erro ?? `Erro ${resposta.status}`, resposta.status);
  }
  return dados;
}
