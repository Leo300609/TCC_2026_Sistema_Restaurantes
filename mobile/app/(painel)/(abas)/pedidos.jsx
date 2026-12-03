// Quadro de pedidos: da cozinha até a entrega
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../src/api';
import { useAuth } from '../../../src/auth';
import { useDados } from '../../../src/useDados';
import { Botao, Busca, Cartao, Carregando, Chips, ErroCarga, Linha, Selo, Tela, Titulo, Vazio, avisar, avisarErro, confirmar } from '../../../src/componentes/ui';
import { ETAPAS, FORMAS, moeda, tempoDecorrido } from '../../../src/formatos';
import { cores, espaco } from '../../../src/tema';

const PROXIMA = {
  NOVO: ['PREPARO', 'Aceitar'],
  PREPARO: ['PRONTO', 'Marcar pronto'],
  PRONTO: ['ENTREGUE', 'Confirmar entrega'],
};
const ANTERIOR = { PREPARO: 'NOVO', PRONTO: 'PREPARO' };

export default function Pedidos() {
  const { permissoes } = useAuth();
  const { dados, erro, carregando, atualizando, recarregar } = useDados('pedidos.listar');
  const [filtro, setFiltro] = useState('ATIVOS');
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState(null);

  const pedidos = useMemo(() => {
    const termo = busca.trim().toLowerCase().replace(/^#/, '');
    return (dados?.pedidos ?? []).filter(
      (p) => !termo || String(p.id).includes(termo) || (p.cliente ?? '').toLowerCase().includes(termo) || String(p.mesa ?? '').toLowerCase().includes(termo)
    );
  }, [dados, busca]);

  const conta = (etapa) => pedidos.filter((p) => (etapa === 'ATIVOS' ? ['NOVO', 'PREPARO', 'PRONTO'].includes(p.etapa) : p.etapa === etapa)).length;
  const lista = pedidos
    .filter((p) => (filtro === 'ATIVOS' ? ['NOVO', 'PREPARO', 'PRONTO'].includes(p.etapa) : p.etapa === filtro))
    .sort((a, b) => (filtro === 'ENTREGUE' ? b.id - a.id : a.id - b.id));

  async function acao(rota, corpo, pergunta) {
    if (pergunta && !(await confirmar(...pergunta))) return;
    setOcupado(corpo.id);
    try {
      const r = await api(rota, { corpo });
      avisar(r.mensagem);
      await recarregar();
    } catch (e) {
      avisarErro(e);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <Tela
      atualizando={atualizando}
      aoAtualizar={recarregar}
      rodape={<Botao titulo="Novo pedido" icone="add" aoTocar={() => router.push('/pedido')} estilo={estilos.fab} />}
    >
      <Titulo subtitulo="Comandas do dia, da cozinha até a entrega">Pedidos</Titulo>
      <Busca valor={busca} aoMudar={setBusca} placeholder="Buscar por número, cliente ou mesa" />
      <Chips
        valor={filtro}
        aoMudar={setFiltro}
        opcoes={[
          { valor: 'ATIVOS', rotulo: 'Em andamento', contagem: conta('ATIVOS') },
          { valor: 'NOVO', rotulo: 'Novos', contagem: conta('NOVO') },
          { valor: 'PREPARO', rotulo: 'Em preparo', contagem: conta('PREPARO') },
          { valor: 'PRONTO', rotulo: 'Prontos', contagem: conta('PRONTO') },
          { valor: 'ENTREGUE', rotulo: 'Entregues', contagem: conta('ENTREGUE') },
        ]}
      />

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : lista.length === 0 ? (
        <Vazio icone="receipt-outline" texto={busca ? 'Nenhum pedido encontrado.' : 'Nenhum pedido nesta etapa.'} />
      ) : (
        lista.map((p) => (
          <Comanda
            key={p.id}
            pedido={p}
            limite={dados.tempo_preparo}
            ocupado={ocupado === p.id}
            gerente={permissoes.gestao}
            aoAvancar={() => acao('pedidos.etapa', { id: p.id, etapa: PROXIMA[p.etapa][0] })}
            aoVoltar={() => acao('pedidos.etapa', { id: p.id, etapa: ANTERIOR[p.etapa] })}
            aoCancelar={() =>
              acao('pedidos.cancelar', { id: p.id }, [
                `Cancelar o pedido #${p.id}?`,
                p.etapa === 'ENTREGUE' ? 'O valor será estornado do Fluxo de Caixa.' : 'Os itens voltam para o estoque.',
                'Cancelar pedido',
              ])
            }
            aoExcluir={() => acao('pedidos.excluir', { id: p.id }, [`Excluir o pedido #${p.id}?`, 'Esta ação não pode ser desfeita.', 'Excluir'])}
          />
        ))
      )}
    </Tela>
  );
}

function Comanda({ pedido: p, limite, ocupado, gerente, aoAvancar, aoVoltar, aoCancelar, aoExcluir }) {
  const ativo = ['NOVO', 'PREPARO', 'PRONTO'].includes(p.etapa);
  const atrasado = ['NOVO', 'PREPARO'].includes(p.etapa) && Number(p.minutos) > limite;
  const origem =
    p.tipo === 'SALAO'
      ? { icone: 'grid-outline', texto: `Mesa ${p.mesa}${p.cliente ? ' · ' + p.cliente : ''}` }
      : p.tipo === 'BALCAO'
        ? { icone: 'bag-handle-outline', texto: `Balcão${p.cliente ? ' · ' + p.cliente : ''}` }
        : { icone: 'bicycle-outline', texto: `Delivery · ${p.cliente || 'sem cliente'}` };

  return (
    <Cartao estilo={atrasado && { borderColor: 'rgba(250,68,68,0.55)' }}>
      <Linha>
        <Text style={estilos.numero}>#{p.id}</Text>
        <Selo texto={ETAPAS[p.etapa]?.rotulo ?? p.etapa} tom={ETAPAS[p.etapa]?.tom} />
        <View style={{ flex: 1 }} />
        <Ionicons name="time-outline" size={14} color={atrasado ? cores.primaria : cores.textoSuave} />
        <Text style={[estilos.tempo, atrasado && { color: cores.primaria, fontWeight: '700' }]}>
          {ativo ? (p.etapa === 'PRONTO' ? `pronto há ${tempoDecorrido(p.minutos_etapa)}` : `há ${tempoDecorrido(p.minutos)}`) : p.hora_etapa}
        </Text>
      </Linha>

      <Linha estilo={{ marginTop: espaco.s }}>
        <Ionicons name={origem.icone} size={15} color={cores.textoSuave} />
        <Text style={estilos.origem} numberOfLines={1}>{origem.texto}</Text>
      </Linha>

      <View style={estilos.itens}>
        {p.itens.map((it, i) => (
          <Text key={i} style={estilos.item}>
            <Text style={estilos.qtd}>{it.quantidade}x </Text>
            {it.nome}
            {it.observacao ? <Text style={estilos.obsItem}> — {it.observacao}</Text> : null}
          </Text>
        ))}
      </View>
      {p.observacao ? (
        <Linha estilo={estilos.obs}>
          <Ionicons name="document-text-outline" size={14} color={cores.amarelo} />
          <Text style={{ color: cores.amarelo, flex: 1, fontSize: 13 }}>{p.observacao}</Text>
        </Linha>
      ) : null}

      <Linha estilo={estilos.rodape}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.total}>{moeda(p.total)}</Text>
          <Text style={estilos.tempo}>{FORMAS[p.forma_pagamento] ?? p.forma_pagamento}</Text>
        </View>
        {ANTERIOR[p.etapa] ? <Botao icone="arrow-undo-outline" variante="fantasma" pequeno aoTocar={aoVoltar} desativado={ocupado} rotuloAcessivel="Voltar etapa" /> : null}
        {ativo ? <Botao icone="create-outline" variante="fantasma" pequeno aoTocar={() => router.push({ pathname: '/pedido', params: { id: p.id } })} rotuloAcessivel="Editar pedido" /> : null}
        {ativo || (gerente && p.etapa === 'ENTREGUE') ? (
          <Botao icone="close-circle-outline" variante="fantasma" pequeno aoTocar={aoCancelar} desativado={ocupado} rotuloAcessivel="Cancelar pedido" />
        ) : null}
        {gerente ? <Botao icone="trash-outline" variante="perigo" pequeno aoTocar={aoExcluir} desativado={ocupado} rotuloAcessivel="Excluir pedido" /> : null}
      </Linha>
      {PROXIMA[p.etapa] ? (
        <Botao
          titulo={PROXIMA[p.etapa][1]}
          variante={p.etapa === 'NOVO' ? 'primario' : 'secundario'}
          carregando={ocupado}
          aoTocar={aoAvancar}
          estilo={{ marginTop: espaco.m }}
        />
      ) : null}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  fab: { borderRadius: 999, paddingHorizontal: 22, minHeight: 52, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  numero: { color: cores.texto, fontSize: 17, fontWeight: '800' },
  tempo: { color: cores.textoSuave, fontSize: 12 },
  origem: { color: cores.textoSuave, fontSize: 14, flex: 1 },
  itens: { marginTop: espaco.m, gap: 4 },
  item: { color: cores.texto, fontSize: 15 },
  qtd: { color: cores.primaria, fontWeight: '800' },
  obsItem: { color: cores.textoSuave, fontStyle: 'italic', fontSize: 13 },
  obs: { marginTop: espaco.s, backgroundColor: cores.amareloFundo, padding: espaco.s, borderRadius: 8 },
  rodape: { marginTop: espaco.m, paddingTop: espaco.m, borderTopWidth: 1, borderTopColor: cores.borda },
  total: { color: cores.texto, fontSize: 18, fontWeight: '800' },
});
