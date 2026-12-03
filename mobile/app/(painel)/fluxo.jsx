// Fluxo de caixa: entradas, saídas, contas a pagar e a receber
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useDados } from '../../src/useDados';
import { Botao, Campo, Cartao, Carregando, Chips, ErroCarga, Folha, Linha, Metrica, Paginacao, Selo, Tela, Vazio, avisar, avisarErro, confirmar, estilos as ui } from '../../src/componentes/ui';
import { dataBR, decimalCampo, hojeISO, moeda, numero } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

const SITUACOES = {
  PENDENTE: ['Pendente', 'amarelo'],
  PAGO: ['Pago', 'verde'],
  ATRASADO: ['Atrasado', 'vermelho'],
  CANCELADO: ['Cancelado', 'cinza'],
};
const ORIGENS = { VENDA: 'Pedido', COMPRA: 'Compra', MANUAL: 'Lançamento manual' };
const VAZIO = { id: 0, tipo: 'ENTRADA', descricao: '', categoria: '', valor: '', data_movimentacao: hojeISO(), status: 'PENDENTE' };

export default function Fluxo() {
  const { permissoes } = useAuth();
  const [periodo, setPeriodo] = useState('mes');
  const [tipo, setTipo] = useState('TODOS');
  const [pagina, setPagina] = useState(1);
  const [form, setForm] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const { dados, erro, carregando, atualizando, recarregar } = useDados('fluxo.listar', { periodo, tipo, pagina });

  if (!permissoes.financeiro) return <Redirect href="/inicio" />;

  async function enviar(rota, corpo, depois) {
    setSalvando(true);
    try {
      const r = await api(rota, { corpo });
      avisar(r.mensagem);
      depois?.();
      recarregar();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function editar(l) {
    try {
      const d = await api('fluxo.obter', { params: { id: l.id } });
      setForm({ ...VAZIO, ...d, valor: decimalCampo(d.valor) });
    } catch (e) {
      avisarErro(e);
    }
  }

  async function cancelar(l) {
    if (!(await confirmar('Cancelar lançamento?', `${l.contraparte} · ${moeda(l.total)}`, 'Cancelar lançamento'))) return;
    enviar('fluxo.status', { id: l.id, tipo: l.tipo, origem: l.origem, status: 'CANCELADO' });
  }

  async function excluir() {
    if (!(await confirmar('Excluir lançamento?', 'Essa ação não pode ser desfeita.', 'Excluir'))) return;
    enviar('fluxo.excluir', { id: form.id }, () => setForm(null));
  }

  const r = dados?.resumo;
  const c = dados?.contagem;
  const saldo = r ? Number(r.entradas_pagas) - Number(r.saidas_pagas) : 0;
  const mudar = (fn) => (v) => {
    fn(v);
    setPagina(1);
  };

  return (
    <Tela
      bordas={[]}
      atualizando={atualizando}
      aoAtualizar={recarregar}
      rodape={<Botao titulo="Novo lançamento" icone="add" aoTocar={() => setForm({ ...VAZIO })} estilo={{ borderRadius: 999, minHeight: 52, paddingHorizontal: 22 }} />}
    >
      <Chips
        valor={periodo}
        aoMudar={mudar(setPeriodo)}
        opcoes={[
          { valor: 'mes', rotulo: 'Este mês' },
          { valor: 'passado', rotulo: 'Mês passado' },
          { valor: '30dias', rotulo: '30 dias' },
          { valor: 'ano', rotulo: 'Ano' },
        ]}
      />
      {r ? (
        <View style={estilos.grade}>
          <Metrica titulo="Saldo realizado" icone="wallet-outline" tom={saldo >= 0 ? 'verde' : 'vermelho'} valor={moeda(saldo)} />
          <Metrica titulo="Entradas pagas" icone="arrow-down-outline" tom="verde" valor={moeda(r.entradas_pagas)} />
          <Metrica titulo="Saídas pagas" icone="arrow-up-outline" tom="vermelho" valor={moeda(r.saidas_pagas)} />
          <Metrica titulo="A receber" icone="time-outline" valor={moeda(r.a_receber)} />
          <Metrica titulo="A pagar" icone="receipt-outline" tom="amarelo" valor={moeda(r.a_pagar)} />
          <Metrica titulo="Atrasado" icone="alert-circle-outline" tom="vermelho" valor={moeda(r.atrasado_valor)} detalhe={`${r.atrasado_qtd} lançamento(s)`} />
        </View>
      ) : null}

      <View style={{ height: espaco.l }} />
      <Chips
        valor={tipo}
        aoMudar={mudar(setTipo)}
        opcoes={[
          { valor: 'TODOS', rotulo: 'Todos', contagem: c?.todos },
          { valor: 'ENTRADA', rotulo: 'Entradas', contagem: c?.entradas },
          { valor: 'SAIDA', rotulo: 'Saídas', contagem: c?.saidas },
        ]}
      />

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : dados.lancamentos.length === 0 ? (
        <Vazio icone="wallet-outline" texto="Nenhum lançamento neste período." />
      ) : (
        dados.lancamentos.map((l) => {
          const [rotulo, tom] = SITUACOES[l.situacao] ?? [l.situacao, 'cinza'];
          const entrada = l.tipo === 'ENTRADA';
          const manual = l.origem === 'MANUAL';
          const cancelado = l.status === 'CANCELADO';
          const detalhe = manual ? l.categoria : `${ORIGENS[l.origem] ?? l.origem} #${l.referencia}`;
          return (
            <Cartao key={`${l.origem}-${l.id}`} estilo={cancelado && { opacity: 0.6 }}>
              <Linha>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nome} numberOfLines={1}>{l.contraparte}</Text>
                  <Text style={ui.ajuda}>{[detalhe, `vence ${dataBR(l.vencimento)}`].filter(Boolean).join(' · ')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[estilos.valor, { color: entrada ? cores.verde : cores.primaria }]}>{entrada ? '+' : '−'} {moeda(l.total)}</Text>
                  <Selo texto={rotulo} tom={tom} />
                </View>
              </Linha>
              {!cancelado ? (
                <Linha estilo={{ marginTop: espaco.m }}>
                  {l.status === 'PAGO' ? (
                    <Botao titulo="Desfazer" variante="fantasma" pequeno estilo={{ flex: 1 }} aoTocar={() => enviar('fluxo.status', { id: l.id, tipo: l.tipo, origem: l.origem, status: 'PENDENTE' })} />
                  ) : (
                    <Botao titulo="Marcar como pago" icone="checkmark" variante="sucesso" pequeno estilo={{ flex: 1 }} aoTocar={() => enviar('fluxo.status', { id: l.id, tipo: l.tipo, origem: l.origem, status: 'PAGO' })} />
                  )}
                  {manual ? <Botao icone="create-outline" variante="fantasma" pequeno aoTocar={() => editar(l)} rotuloAcessivel="Editar lançamento" /> : null}
                  <Botao icone="ban-outline" variante="perigo" pequeno aoTocar={() => cancelar(l)} rotuloAcessivel="Cancelar lançamento" />
                </Linha>
              ) : null}
            </Cartao>
          );
        })
      )}
      <Paginacao pagina={dados?.pagina} paginas={dados?.paginas} aoMudar={setPagina} />

      <Folha
        visivel={!!form}
        titulo={form?.id ? 'Editar lançamento' : 'Novo lançamento'}
        aoFechar={() => setForm(null)}
        rodape={
          <Linha>
            {form?.id ? <Botao icone="trash-outline" variante="perigo" aoTocar={excluir} rotuloAcessivel="Excluir lançamento" /> : null}
            <Botao titulo="Salvar" icone="checkmark" carregando={salvando} estilo={{ flex: 1 }} aoTocar={() => enviar('fluxo.salvar', { ...form, valor: numero(form.valor) }, () => setForm(null))} />
          </Linha>
        }
      >
        {form ? (
          <>
            <Text style={ui.rotulo}>Tipo</Text>
            <Chips rolar={false} valor={form.tipo} aoMudar={(v) => setForm({ ...form, tipo: v })} opcoes={[{ valor: 'ENTRADA', rotulo: 'Entrada', icone: 'arrow-down' }, { valor: 'SAIDA', rotulo: 'Saída', icone: 'arrow-up' }]} />
            <Campo rotulo="Descrição" value={form.descricao ?? ''} onChangeText={(v) => setForm({ ...form, descricao: v })} placeholder="Ex.: Conta de luz" maxLength={255} />
            <Campo rotulo="Categoria" value={form.categoria ?? ''} onChangeText={(v) => setForm({ ...form, categoria: v })} placeholder="Ex.: Despesas fixas" maxLength={100} />
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="Valor (R$)" value={String(form.valor)} onChangeText={(v) => setForm({ ...form, valor: v })} keyboardType="decimal-pad" placeholder="0,00" estilo={{ flex: 1 }} />
              <Campo rotulo="Data" value={form.data_movimentacao ?? ''} onChangeText={(v) => setForm({ ...form, data_movimentacao: v })} placeholder="AAAA-MM-DD" maxLength={10} estilo={{ flex: 1 }} />
            </Linha>
            <Text style={ui.rotulo}>Situação</Text>
            <Chips rolar={false} valor={form.status} aoMudar={(v) => setForm({ ...form, status: v })} opcoes={[{ valor: 'PENDENTE', rotulo: 'Pendente' }, { valor: 'PAGO', rotulo: 'Pago' }]} />
          </>
        ) : null}
      </Folha>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m, marginTop: espaco.m },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  valor: { fontSize: 16, fontWeight: '800' },
});
