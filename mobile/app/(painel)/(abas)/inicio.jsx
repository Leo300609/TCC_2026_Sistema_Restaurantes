// Visão Geral: indicadores do dia, gráfico da semana, alertas e equipe online
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../src/auth';
import { useDados } from '../../../src/useDados';
import { Botao, Cartao, Carregando, ErroCarga, Linha, Metrica, Secao, Selo, Tela, Titulo, Vazio } from '../../../src/componentes/ui';
import { ETAPAS, moeda, rotuloCargo } from '../../../src/formatos';
import { cores, espaco } from '../../../src/tema';

export default function Inicio() {
  const { usuario, permissoes } = useAuth();
  const { dados, erro, carregando, atualizando, recarregar } = useDados('dashboard');
  const primeiroNome = (usuario?.nome ?? '').split(' ')[0];

  return (
    <Tela atualizando={atualizando} aoAtualizar={recarregar}>
      <Titulo subtitulo={`${rotuloCargo(usuario?.cargo, usuario?.nivel)} · Nível ${usuario?.nivel_acesso}`}>Olá, {primeiroNome}</Titulo>

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : (
        <>
          <View style={estilos.grade}>
            {dados.financeiro ? (
              <Metrica
                titulo="Faturamento hoje"
                icone="cash-outline"
                valor={moeda(dados.financeiro.faturamento_hoje_valor)}
                detalhe={variacao(dados.financeiro.faturamento_hoje_valor, dados.financeiro.faturamento_ontem)}
              />
            ) : null}
            <Metrica titulo="Pedidos hoje" icone="receipt-outline" valor={String(dados.pedidos_hoje)} detalhe={`${dados.pedidos_ultima_hora} na última hora`} />
            <Metrica titulo="Ticket médio" icone="pricetag-outline" valor={dados.ticket_medio === null ? '–' : moeda(dados.ticket_medio)} detalhe="Pedidos finalizados hoje" />
            {dados.estoque ? (
              <Metrica titulo="Alertas de estoque" icone="warning-outline" tom="vermelho" valor={String(dados.estoque.total_alertas)} detalhe="Críticos ou vencendo" />
            ) : (
              <Metrica titulo="Em entrega" icone="bicycle-outline" tom="amarelo" valor={String(dados.em_entrega)} detalhe="Delivery a caminho" />
            )}
          </View>

          <Secao titulo="Pedidos nos últimos 7 dias">
            <Cartao>
              <Grafico valores={dados.pedidos_semana} rotulos={dados.pedidos_semana_labels} />
            </Cartao>
          </Secao>

          <Secao titulo="Últimos pedidos" direita={<Botao titulo="Ver todos" variante="fantasma" pequeno aoTocar={() => router.navigate('/pedidos')} />}>
            {dados.ultimos_pedidos.length === 0 ? (
              <Vazio icone="receipt-outline" texto="Nenhum pedido ainda." />
            ) : (
              dados.ultimos_pedidos.map((p) => (
                <Cartao key={p.id} estilo={{ paddingVertical: espaco.m }}>
                  <Linha>
                    <Text style={estilos.pedidoNumero}>#{p.id}</Text>
                    <Text style={estilos.pedidoCliente} numberOfLines={1}>{p.cliente}</Text>
                    <Text style={estilos.pedidoTotal}>{moeda(p.total)}</Text>
                  </Linha>
                  <Linha estilo={{ marginTop: 6, justifyContent: 'space-between' }}>
                    <Text style={estilos.pedidoItens} numberOfLines={1}>{p.itens || 'Sem itens'}</Text>
                    <Selo texto={ETAPAS[p.etapa]?.rotulo ?? p.etapa} tom={ETAPAS[p.etapa]?.tom} />
                  </Linha>
                </Cartao>
              ))
            )}
          </Secao>

          {dados.financeiro ? (
            <Secao titulo="Lucro x despesas (hoje)">
              <Cartao>
                <View style={estilos.barraDupla}>
                  <View style={{ flex: Math.max(1, dados.financeiro.lucro), backgroundColor: cores.verde }} />
                  <View style={{ flex: Math.max(1, dados.financeiro.despesas), backgroundColor: cores.primaria }} />
                </View>
                <Linha estilo={{ justifyContent: 'space-between', marginTop: espaco.s }}>
                  <Text style={{ color: cores.verde, fontWeight: '700' }}>Entradas {dados.financeiro.lucro}%</Text>
                  <Text style={{ color: cores.primaria, fontWeight: '700' }}>Despesas {dados.financeiro.despesas}%</Text>
                </Linha>
                <Text style={[estilos.pedidoItens, { marginTop: espaco.s }]}>Capital atual: {moeda(dados.financeiro.capital_atual)}</Text>
              </Cartao>
            </Secao>
          ) : null}

          {dados.estoque ? (
            <Secao titulo="Alertas de estoque" direita={<Botao titulo="Abrir estoque" variante="fantasma" pequeno aoTocar={() => router.push('/estoque')} />}>
              {dados.estoque.lista.length === 0 ? (
                <Vazio icone="checkmark-circle-outline" texto="Nenhum item crítico." />
              ) : (
                <Cartao estilo={{ paddingVertical: espaco.s }}>
                  {dados.estoque.lista.slice(0, 6).map((a, i) => (
                    <Linha key={`${a.nome}-${i}`} estilo={[estilos.alertaLinha, i === 0 && { borderTopWidth: 0 }]}>
                      <Ionicons name={a.critico ? 'alert-circle' : 'time-outline'} size={18} color={a.critico ? cores.primaria : cores.amarelo} />
                      <Text style={estilos.alertaNome} numberOfLines={1}>{a.nome}</Text>
                      <Text style={estilos.alertaMotivo}>{a.motivo}</Text>
                    </Linha>
                  ))}
                </Cartao>
              )}
            </Secao>
          ) : null}

          {permissoes.gestao ? (
            <Secao titulo="Equipe online agora">
              <Cartao>
                {dados.equipe_online.length === 0 ? (
                  <Text style={estilos.pedidoItens}>Ninguém entrou nos últimos 15 minutos.</Text>
                ) : (
                  dados.equipe_online.map((m, i) => (
                    <Linha key={`${m.nome}-${i}`} estilo={{ paddingVertical: 4 }}>
                      <View style={estilos.online} />
                      <Text style={{ color: cores.texto, flex: 1 }}>{m.nome}</Text>
                      <Text style={estilos.pedidoItens}>{rotuloCargo(m.cargo)}</Text>
                    </Linha>
                  ))
                )}
              </Cartao>
              <Botao titulo="Convidar funcionário" icone="person-add-outline" variante="secundario" aoTocar={() => router.push('/convidar')} />
            </Secao>
          ) : null}
        </>
      )}
    </Tela>
  );
}

function variacao(hoje, ontem) {
  if (!ontem) return 'Sem vendas ontem para comparar';
  const p = Math.round(((hoje - ontem) / ontem) * 100);
  return `${p >= 0 ? '+' : ''}${p}% em relação a ontem`;
}

/** Gráfico de barras simples feito com Views (sem biblioteca extra). */
function Grafico({ valores, rotulos }) {
  const maior = Math.max(1, ...valores);
  return (
    <View>
      <View style={estilos.grafico}>
        {valores.map((v, i) => (
          <View key={i} style={estilos.colunaGrafico} accessibilityLabel={`${rotulos[i]}: ${v} pedidos`}>
            <Text style={estilos.valorGrafico}>{v}</Text>
            <View style={[estilos.barra, { height: `${Math.max(4, (v / maior) * 100)}%`, opacity: i === valores.length - 1 ? 1 : 0.55 }]} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {rotulos.map((r, i) => (
          <Text key={i} style={estilos.rotuloGrafico}>{r}</Text>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m },
  grafico: { flexDirection: 'row', height: 130, alignItems: 'flex-end', gap: 8 },
  colunaGrafico: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  valorGrafico: { color: cores.textoSuave, fontSize: 11, marginBottom: 4 },
  barra: { width: '100%', backgroundColor: cores.primaria, borderRadius: 6 },
  rotuloGrafico: { flex: 1, textAlign: 'center', color: cores.textoApagado, fontSize: 11, marginTop: 6 },
  pedidoNumero: { color: cores.textoSuave, fontWeight: '700', fontSize: 13 },
  pedidoCliente: { color: cores.texto, fontWeight: '600', flex: 1 },
  pedidoTotal: { color: cores.texto, fontWeight: '700' },
  pedidoItens: { color: cores.textoSuave, fontSize: 13, flex: 1 },
  barraDupla: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  alertaLinha: { paddingVertical: 10, borderTopColor: cores.borda, borderTopWidth: 1 },
  alertaNome: { color: cores.texto, flex: 1 },
  alertaMotivo: { color: cores.textoSuave, fontSize: 12 },
  online: { width: 8, height: 8, borderRadius: 4, backgroundColor: cores.verde },
});
