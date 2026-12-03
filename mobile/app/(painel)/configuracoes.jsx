// Configurações: conta, senha, notificações e operação da loja
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useDados } from '../../src/useDados';
import { ConfigServidor } from '../../src/componentes/Servidor';
import { Botao, Campo, Cartao, Carregando, Chips, ErroCarga, Interruptor, Secao, Tela, avisar, avisarErro, estilos as ui } from '../../src/componentes/ui';

const NOTIFICACOES = [
  ['notif_pedido', 'Novos pedidos'],
  ['notif_minimo', 'Estoque abaixo do mínimo'],
  ['notif_validade', 'Produtos perto da validade'],
  ['notif_contas', 'Contas a vencer'],
];

export default function Configuracoes() {
  const { atualizarPerfil } = useAuth();
  const { dados, erro, carregando, recarregar } = useDados('config.obter');
  const [f, setF] = useState(null);
  const [servidor, setServidor] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!dados) return;
    const c = dados.config;
    setF({
      nome: dados.conta.nome,
      email: dados.conta.email,
      senha_atual: '',
      senha_nova: '',
      ...Object.fromEntries(NOTIFICACOES.map(([k]) => [k, c[k] === '1'])),
      dias_validade: String(c.dias_validade),
      aceita_delivery: c.aceita_delivery === '1',
      tempo_preparo: String(c.tempo_preparo),
      pagamentos: String(c.pagamentos || '').split(',').filter(Boolean),
    });
  }, [dados]);

  async function salvar() {
    setSalvando(true);
    try {
      const r = await api('config.salvar', { corpo: f });
      avisar(r.mensagem);
      setF((x) => ({ ...x, senha_atual: '', senha_nova: '' }));
      atualizarPerfil();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  const alternarForma = (forma) =>
    setF((x) => ({ ...x, pagamentos: x.pagamentos.includes(forma) ? x.pagamentos.filter((p) => p !== forma) : [...x.pagamentos, forma] }));

  if (carregando || !f) return <Tela bordas={[]}>{erro ? <ErroCarga mensagem={erro} aoTentar={recarregar} /> : <Carregando />}</Tela>;

  return (
    <Tela bordas={[]} rodape={<Botao titulo="Salvar configurações" icone="checkmark" carregando={salvando} aoTocar={salvar} estilo={{ minHeight: 52 }} />}>
      <Secao titulo="Minha conta">
        <Cartao>
          <Campo rotulo="Nome" value={f.nome} onChangeText={(v) => setF({ ...f, nome: v })} maxLength={255} />
          <Campo rotulo="E-mail" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" />
        </Cartao>
      </Secao>

      <Secao titulo="Trocar senha">
        <Cartao>
          <Campo rotulo="Senha atual" value={f.senha_atual} onChangeText={(v) => setF({ ...f, senha_atual: v })} secureTextEntry autoCapitalize="none" />
          <Campo rotulo="Nova senha" ajuda="Mínimo de 8 caracteres, com letras e números. Deixe em branco para manter." value={f.senha_nova} onChangeText={(v) => setF({ ...f, senha_nova: v })} secureTextEntry autoCapitalize="none" />
        </Cartao>
      </Secao>

      <Secao titulo="Notificações">
        <Cartao>
          {NOTIFICACOES.map(([k, rotulo]) => (
            <Interruptor key={k} rotulo={rotulo} valor={f[k]} aoMudar={(v) => setF({ ...f, [k]: v })} />
          ))}
          <Campo rotulo="Avisar validade com quantos dias de antecedência" value={f.dias_validade} onChangeText={(v) => setF({ ...f, dias_validade: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={2} />
        </Cartao>
      </Secao>

      {dados.pode_operacao ? (
        <Secao titulo="Operação da loja">
          <Cartao>
            <Interruptor rotulo="Aceitar pedidos para entrega" valor={f.aceita_delivery} aoMudar={(v) => setF({ ...f, aceita_delivery: v })} />
            <Campo rotulo="Tempo médio de preparo (min)" value={f.tempo_preparo} onChangeText={(v) => setF({ ...f, tempo_preparo: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={3} />
            <Text style={ui.rotulo}>Formas de pagamento aceitas</Text>
            <Chips
              valor={null}
              aoMudar={alternarForma}
              opcoes={Object.entries(dados.formas).map(([v, rotulo]) => ({ valor: v, rotulo, icone: f.pagamentos.includes(v) ? 'checkmark-circle' : 'ellipse-outline' }))}
            />
          </Cartao>
        </Secao>
      ) : null}

      <Secao titulo="Aplicativo">
        <Botao titulo="Endereço do servidor" icone="server-outline" variante="secundario" aoTocar={() => setServidor(true)} />
      </Secao>
      <ConfigServidor visivel={servidor} aoFechar={() => setServidor(false)} />
    </Tela>
  );
}
