// Estoque: insumos, validade, níveis mínimos e movimentações
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useDados } from '../../src/useDados';
import { GerenciarCategorias } from '../../src/componentes/Categorias';
import {
  Botao,
  Busca,
  Campo,
  CampoEscolha,
  Cartao,
  Carregando,
  Chips,
  Contador,
  ErroCarga,
  Escolher,
  Folha,
  Linha,
  Metrica,
  Paginacao,
  Secao,
  Selo,
  Tela,
  Vazio,
  avisar,
  avisarErro,
  confirmar,
  estilos as ui,
} from '../../src/componentes/ui';
import { dataBR, decimalCampo, moeda, numero } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

const SITUACOES = {
  OK: ['Em dia', 'verde'],
  CRITICO: ['Abaixo do mínimo', 'vermelho'],
  VENCIDO: ['Vencido', 'vermelho'],
  VENCENDO: ['Vence em breve', 'amarelo'],
  INATIVO: ['Inativo', 'cinza'],
};
const UNIDADES = ['UN', 'KG', 'G', 'L', 'ML', 'CX', 'PCT'];
const VAZIO = { id: 0, nome: '', descricao: '', preco: '', categoria_id: 0, codigo_barras: '', ncm: '', unidade: 'UN', estoque_minimo: '0', estoque: '0', validade: '', status: 'ATIVO' };

export default function Estoque() {
  const { permissoes } = useAuth();
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [situacao, setSituacao] = useState('TODOS');
  const [pagina, setPagina] = useState(1);
  const [form, setForm] = useState(null);
  const [mov, setMov] = useState(null); // { tipo, produto_id, nome, quantidade, observacao }
  const [escolha, setEscolha] = useState(null); // 'categoria' | 'produto'
  const [produtosMov, setProdutosMov] = useState([]);
  const [categoriasAbertas, setCategoriasAbertas] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { dados, erro, carregando, atualizando, recarregar } = useDados('estoque.listar', { q: termo, situacao, pagina });

  if (!permissoes.estoque) return <Redirect href="/inicio" />;
  const gerente = permissoes.gestao;

  const filtrar = (fn) => (v) => {
    fn(v);
    setPagina(1);
  };

  async function abrirMovimento(tipo, item) {
    setMov({ tipo, produto_id: item?.id ?? 0, nome: item?.nome ?? '', quantidade: 1, observacao: '' });
    if (!item) {
      try {
        setProdutosMov(await api('estoque.produtos'));
      } catch (e) {
        avisarErro(e);
      }
    }
  }

  async function enviar(rota, corpo, fechar) {
    setSalvando(true);
    try {
      const r = await api(rota, { corpo });
      avisar(r.mensagem);
      fechar();
      recarregar();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!(await confirmar(`Excluir "${form.nome}"?`, 'Se o item tem histórico, ele só será inativado.', 'Excluir'))) return;
    enviar('estoque.excluir', { id: form.id }, () => setForm(null));
  }

  const r = dados?.resumo;
  const c = dados?.contagem;
  const categoriaForm = dados?.categorias.find((x) => Number(x.id) === Number(form?.categoria_id));

  return (
    <Tela bordas={[]} atualizando={atualizando} aoAtualizar={recarregar}>
      <Linha estilo={{ marginBottom: espaco.l }}>
        <Botao titulo="Entrada" icone="arrow-down-circle-outline" variante="sucesso" aoTocar={() => abrirMovimento('ENTRADA')} estilo={{ flex: 1 }} />
        <Botao titulo="Saída" icone="arrow-up-circle-outline" variante="perigo" aoTocar={() => abrirMovimento('SAIDA')} estilo={{ flex: 1 }} />
        <Botao icone="add" aoTocar={() => setForm({ ...VAZIO })} rotuloAcessivel="Novo item" />
        {gerente ? <Botao icone="pricetags-outline" variante="secundario" aoTocar={() => setCategoriasAbertas(true)} rotuloAcessivel="Categorias" /> : null}
      </Linha>

      {r ? (
        <View style={estilos.grade}>
          <Metrica titulo="Itens" icone="cube-outline" valor={String(r.itens)} detalhe={`${r.categorias} categorias`} />
          <Metrica titulo="Valor em estoque" icone="cash-outline" valor={moeda(r.valor_estoque)} />
          <Metrica titulo="Abaixo do mínimo" icone="alert-circle-outline" tom="vermelho" valor={String(r.abaixo_minimo)} />
          <Metrica titulo="Vencendo" icone="time-outline" tom="amarelo" valor={String(r.vencendo)} />
        </View>
      ) : null}

      <View style={{ height: espaco.l }} />
      <Busca valor={busca} aoMudar={(v) => { setBusca(v); if (!v) filtrar(setTermo)(''); }} aoEnviar={() => filtrar(setTermo)(busca)} placeholder="Buscar insumo ou código" />
      <Chips
        valor={situacao}
        aoMudar={filtrar(setSituacao)}
        opcoes={[
          { valor: 'TODOS', rotulo: 'Todos', contagem: c?.todos },
          { valor: 'CRITICO', rotulo: 'Críticos', contagem: c?.critico },
          { valor: 'VENCENDO', rotulo: 'Vencendo', contagem: c?.vencendo },
          { valor: 'OK', rotulo: 'Em dia', contagem: c?.ok },
        ]}
      />

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : dados.itens.length === 0 ? (
        <Vazio icone="cube-outline" texto="Nenhum item encontrado." />
      ) : (
        dados.itens.map((it) => {
          const [rotulo, tom] = SITUACOES[it.situacao] ?? [it.situacao, 'cinza'];
          const nivel = Math.min(100, Math.max(0, Number(it.nivel) || 0));
          return (
            <Cartao key={it.id} aoTocar={() => setForm({ ...VAZIO, ...it, preco: decimalCampo(it.preco), estoque_minimo: String(it.estoque_minimo), estoque: String(it.estoque), validade: it.validade ?? '' })}>
              <Linha>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nome}>{it.nome}</Text>
                  <Text style={ui.ajuda}>{it.categoria}{it.validade ? ` · validade ${dataBR(it.validade)}` : ''}</Text>
                </View>
                <Selo texto={rotulo} tom={tom} />
              </Linha>
              <Linha estilo={{ marginTop: espaco.m }}>
                <Text style={estilos.qtd}>{it.estoque} {it.unidade}</Text>
                <View style={estilos.barraFundo}>
                  <View style={[estilos.barra, { width: `${nivel}%`, backgroundColor: tom === 'vermelho' ? cores.primaria : tom === 'amarelo' ? cores.amarelo : cores.verde }]} />
                </View>
                <Text style={ui.ajuda}>mín. {it.estoque_minimo}</Text>
              </Linha>
              <Linha estilo={{ marginTop: espaco.m }}>
                <Botao titulo="Entrada" icone="add" variante="fantasma" pequeno aoTocar={() => abrirMovimento('ENTRADA', it)} estilo={{ flex: 1 }} />
                <Botao titulo="Saída" icone="remove" variante="fantasma" pequeno aoTocar={() => abrirMovimento('SAIDA', it)} estilo={{ flex: 1 }} />
              </Linha>
            </Cartao>
          );
        })
      )}
      <Paginacao pagina={dados?.pagina} paginas={dados?.paginas} aoMudar={setPagina} />

      {dados?.movimentos?.length ? (
        <Secao titulo="Movimentações de hoje">
          <Cartao estilo={{ paddingVertical: espaco.s }}>
            {dados.movimentos.slice(0, 10).map((m, i) => (
              <Linha key={i} estilo={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: cores.borda }}>
                <Selo texto={m.tipo === 'ENTRADA' ? `+${m.quantidade}` : `−${m.quantidade}`} tom={m.tipo === 'ENTRADA' ? 'verde' : 'vermelho'} />
                <Text style={{ color: cores.texto, flex: 1 }} numberOfLines={1}>{m.produto}</Text>
                <Text style={ui.ajuda}>{m.hora} · {(m.usuario ?? '').split(' ')[0]}</Text>
              </Linha>
            ))}
          </Cartao>
        </Secao>
      ) : null}

      {/* Movimentação (entrada / saída) */}
      <Folha
        visivel={!!mov}
        titulo={mov?.tipo === 'SAIDA' ? 'Registrar saída' : 'Registrar entrada'}
        aoFechar={() => setMov(null)}
        rodape={
          <Botao
            titulo="Registrar"
            icone="checkmark"
            carregando={salvando}
            aoTocar={() => (mov.produto_id ? enviar('estoque.movimentar', mov, () => setMov(null)) : avisar('Escolha o item.', 'erro'))}
          />
        }
      >
        {mov ? (
          <>
            <CampoEscolha rotulo="Item" texto={mov.nome} aoTocar={() => setEscolha('produto')} />
            <Text style={ui.rotulo}>Quantidade</Text>
            <Linha estilo={{ marginBottom: espaco.m }}>
              <Contador valor={mov.quantidade} aoMudar={(q) => setMov({ ...mov, quantidade: q })} />
              <Campo value={String(mov.quantidade)} onChangeText={(v) => setMov({ ...mov, quantidade: Math.max(1, parseInt(v, 10) || 1) })} keyboardType="number-pad" estilo={{ flex: 1, marginBottom: 0 }} />
            </Linha>
            <Campo rotulo="Observação" value={mov.observacao} onChangeText={(v) => setMov({ ...mov, observacao: v })} placeholder={mov.tipo === 'SAIDA' ? 'Ex.: perda, uso na cozinha' : 'Ex.: compra do fornecedor'} maxLength={255} />
          </>
        ) : null}
        <Escolher
          visivel={escolha === 'produto'}
          titulo="Escolher item"
          itens={produtosMov.map((p) => ({ valor: p.id, rotulo: p.nome, direita: `${p.estoque} ${p.unidade}` }))}
          aoEscolher={(v) => {
            const p = produtosMov.find((x) => Number(x.id) === Number(v));
            setMov((m) => ({ ...m, produto_id: Number(v), nome: p?.nome ?? '' }));
            setEscolha(null);
          }}
          aoFechar={() => setEscolha(null)}
        />
      </Folha>

      {/* Cadastro / edição de item */}
      <Folha
        visivel={!!form}
        titulo={form?.id ? 'Editar item' : 'Novo item de estoque'}
        aoFechar={() => setForm(null)}
        rodape={
          <Linha>
            {form?.id && gerente ? <Botao icone="trash-outline" variante="perigo" aoTocar={excluir} rotuloAcessivel="Excluir item" /> : null}
            <Botao
              titulo="Salvar"
              icone="checkmark"
              carregando={salvando}
              estilo={{ flex: 1 }}
              aoTocar={() => enviar('estoque.salvar', { ...form, preco: numero(form.preco) }, () => setForm(null))}
            />
          </Linha>
        }
      >
        {form ? (
          <>
            <Campo rotulo="Nome" value={form.nome} onChangeText={(v) => setForm({ ...form, nome: v })} maxLength={255} />
            <CampoEscolha rotulo="Categoria" texto={categoriaForm?.nome} aoTocar={() => setEscolha('categoria')} />
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="Custo (R$)" value={String(form.preco)} onChangeText={(v) => setForm({ ...form, preco: v })} keyboardType="decimal-pad" estilo={{ flex: 1 }} />
              <Campo rotulo="Validade" value={form.validade ?? ''} onChangeText={(v) => setForm({ ...form, validade: v })} placeholder="AAAA-MM-DD" maxLength={10} estilo={{ flex: 1 }} />
            </Linha>
            <Linha estilo={{ alignItems: 'flex-start' }}>
              {!form.id ? <Campo rotulo="Estoque inicial" value={form.estoque} onChangeText={(v) => setForm({ ...form, estoque: v.replace(/\D/g, '') })} keyboardType="number-pad" estilo={{ flex: 1 }} /> : null}
              <Campo rotulo="Estoque mínimo" value={form.estoque_minimo} onChangeText={(v) => setForm({ ...form, estoque_minimo: v.replace(/\D/g, '') })} keyboardType="number-pad" estilo={{ flex: 1 }} />
            </Linha>
            <Text style={ui.rotulo}>Unidade</Text>
            <Chips valor={form.unidade} aoMudar={(v) => setForm({ ...form, unidade: v })} opcoes={UNIDADES.map((u) => ({ valor: u, rotulo: u }))} />
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="Código de barras" value={form.codigo_barras ?? ''} onChangeText={(v) => setForm({ ...form, codigo_barras: v })} keyboardType="number-pad" maxLength={14} estilo={{ flex: 1 }} />
              <Campo rotulo="NCM" value={form.ncm ?? ''} onChangeText={(v) => setForm({ ...form, ncm: v })} keyboardType="number-pad" maxLength={8} estilo={{ flex: 1 }} />
            </Linha>
            <Campo rotulo="Descrição" value={form.descricao ?? ''} onChangeText={(v) => setForm({ ...form, descricao: v })} maxLength={500} />
            <Text style={ui.rotulo}>Situação</Text>
            <Chips rolar={false} valor={form.status} aoMudar={(v) => setForm({ ...form, status: v })} opcoes={[{ valor: 'ATIVO', rotulo: 'Ativo' }, { valor: 'INATIVO', rotulo: 'Inativo' }]} />
          </>
        ) : null}
        <Escolher
          visivel={escolha === 'categoria'}
          titulo="Categoria"
          itens={(dados?.categorias ?? []).map((x) => ({ valor: x.id, rotulo: x.nome, detalhe: x.tipo === 'INSUMO' ? 'Insumo' : 'Cardápio' }))}
          aoEscolher={(v) => {
            setForm((f) => ({ ...f, categoria_id: Number(v) }));
            setEscolha(null);
          }}
          aoFechar={() => setEscolha(null)}
        />
      </Folha>

      <GerenciarCategorias visivel={categoriasAbertas} tipo="INSUMO" aoFechar={() => setCategoriasAbertas(false)} aoMudar={recarregar} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.m },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  qtd: { color: cores.texto, fontSize: 15, fontWeight: '700', minWidth: 70 },
  barraFundo: { flex: 1, height: 8, borderRadius: 4, backgroundColor: cores.cartaoAlto, overflow: 'hidden' },
  barra: { height: '100%', borderRadius: 4 },
});
