// Guarda pequenos dados no aparelho (token de acesso e endereço do servidor).
// No celular usa o armazenamento seguro do sistema; no navegador (expo web) usa o localStorage.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const naWeb = Platform.OS === 'web';

export async function ler(chave) {
  try {
    if (naWeb) return globalThis.localStorage?.getItem(chave) ?? null;
    return await SecureStore.getItemAsync(chave);
  } catch {
    return null;
  }
}

export async function gravar(chave, valor) {
  try {
    if (naWeb) globalThis.localStorage?.setItem(chave, valor);
    else await SecureStore.setItemAsync(chave, valor);
  } catch {
    // sem armazenamento disponível: o app continua funcionando, só não lembra entre aberturas
  }
}

export async function apagar(chave) {
  try {
    if (naWeb) globalThis.localStorage?.removeItem(chave);
    else await SecureStore.deleteItemAsync(chave);
  } catch {
    // nada a fazer
  }
}
