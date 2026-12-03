// Janela para configurar o endereço do backend PHP (útil para apresentar o TCC em outra rede)
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { api, definirServidor, obterServidor } from '../api';
import { Botao, Campo, Folha, Linha, avisar, avisarErro, estilos } from './ui';

export function ConfigServidor({ visivel, aoFechar }) {
  const [url, setUrl] = useState('');
  const [testando, setTestando] = useState(false);

  useEffect(() => {
    if (visivel) setUrl(obterServidor());
  }, [visivel]);

  async function testarESalvar() {
    setTestando(true);
    const anterior = obterServidor();
    try {
      await definirServidor(url);
      await api('ping');
      avisar('Conectado ao servidor!');
      aoFechar();
    } catch (e) {
      await definirServidor(anterior);
      avisarErro(e);
    } finally {
      setTestando(false);
    }
  }

  return (
    <Folha
      visivel={visivel}
      titulo="Endereço do servidor"
      aoFechar={aoFechar}
      rodape={
        <Linha>
          <Botao titulo="Cancelar" variante="secundario" aoTocar={aoFechar} estilo={{ flex: 1 }} />
          <Botao titulo="Testar e salvar" icone="wifi" carregando={testando} aoTocar={testarESalvar} estilo={{ flex: 1 }} />
        </Linha>
      }
    >
      <Text style={[estilos.subtitulo, { marginBottom: 12 }]}>
        Use o IP do computador que roda o WampServer (no Windows: comando ipconfig). O celular precisa estar na mesma rede Wi-Fi.
      </Text>
      <Campo
        rotulo="URL da API"
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.0.10/TCC_2026_Sistema_Restaurantes/backend/api/app.php"
      />
    </Folha>
  );
}
