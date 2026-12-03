// Estado de login compartilhado por todas as telas
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, carregarServidor, definirToken, quandoExpirar } from './api';
import * as armazenamento from './armazenamento';

const CHAVE_TOKEN = 'xtec_token';
const AuthContexto = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [iniciando, setIniciando] = useState(true);

  const sair = useCallback(async () => {
    definirToken(null);
    setUsuario(null);
    await armazenamento.apagar(CHAVE_TOKEN);
  }, []);

  // Ao abrir o app: recupera o token salvo e confere no servidor se ainda vale
  useEffect(() => {
    quandoExpirar(sair);
    (async () => {
      await carregarServidor();
      const salvo = await armazenamento.ler(CHAVE_TOKEN);
      if (salvo) {
        definirToken(salvo);
        try {
          setUsuario(await api('auth.eu'));
        } catch (e) {
          if (e.status === 401) await sair();
          else definirToken(null); // servidor fora do ar: pede login de novo
        }
      }
      setIniciando(false);
    })();
  }, [sair]);

  const entrar = useCallback(async (email, senha) => {
    const r = await api('auth.login', { corpo: { email, senha } });
    definirToken(r.token);
    await armazenamento.gravar(CHAVE_TOKEN, r.token);
    setUsuario(r.usuario);
  }, []);

  // Relê cargo/nível (ex.: depois que o administrador muda as permissões)
  const atualizarPerfil = useCallback(async () => {
    try {
      setUsuario(await api('auth.eu'));
    } catch {
      // mantém o perfil atual
    }
  }, []);

  const valor = useMemo(
    () => ({ usuario, permissoes: usuario?.permissoes ?? {}, iniciando, entrar, sair, atualizarPerfil }),
    [usuario, iniciando, entrar, sair, atualizarPerfil]
  );

  return createElement(AuthContexto.Provider, { value: valor }, children);
}

export function useAuth() {
  return useContext(AuthContexto);
}
