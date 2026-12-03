// Hook para carregar dados de uma rota da API, com "puxar para atualizar"
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from './api';

export function useDados(rota, params = {}) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const chave = JSON.stringify(params);
  const primeiraVez = useRef(true);

  const carregar = useCallback(
    async (puxou = false) => {
      if (puxou) setAtualizando(true);
      try {
        setDados(await api(rota, { params: JSON.parse(chave) }));
        setErro(null);
      } catch (e) {
        setErro(e.message);
      } finally {
        setCarregando(false);
        setAtualizando(false);
      }
    },
    [rota, chave]
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Recarrega ao voltar para a tela (ex.: depois de salvar um pedido)
  useFocusEffect(
    useCallback(() => {
      if (primeiraVez.current) {
        primeiraVez.current = false;
        return;
      }
      carregar();
    }, [carregar])
  );

  return { dados, erro, carregando, atualizando, recarregar: carregar };
}
