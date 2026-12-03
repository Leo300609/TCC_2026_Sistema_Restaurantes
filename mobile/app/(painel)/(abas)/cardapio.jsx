// Cardápio: itens à venda, preços e disponibilidade
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { api } from '../../../src/api';
import { useAuth } from '../../../src/auth';
import { useDados } from '../../../src/useDados';
import { GerenciarCategorias } from '../../../src/componentes/Categorias';
import { Botao, Busca, Campo, CampoEscolha, Cartao, Carregando, Chips, ErroCarga, Escolher, Folha, Linha, Secao, Selo, Tela, Titulo, Vazio, avisar, avisarErro, confirmar, estilos as ui } from '../../../src/componentes/ui';
import { decimalCampo, moeda, numero } from '../../../src/formatos';
import { cores, espaco } from '../../../src/tema';

const VAZIO = { id: 0, nome: '', descricao: '', preco: '', categoria_id: 0, codigo_barras: '', status: 'ATIVO' };

export default function Cardapio() {
  const { permissoes } = useAuth();
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [categoria, setCategoria] = useState(0);
  const [form, setForm] = useState(null);
  const [escolherCategoria, setEscolherCategoria] = useState(false);
  const [categoriasAbertas, setCategoriasAbertas] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { dados, erro, carregando, atualizando, recarregar } = useDados('cardapio.listar', { q: termo });

  if (!permissoes.cardapio) return <Redirect href="/inicio" />;
  const gerente = permissoes.gestao;
  const podeDisponibilidade = gerente || permissoes.estoque;

  const itens = dados?.itens ?? [];
  const categorias = dados?.categorias ?? [];
  const visiveis = categoria ? itens.filter((i) => Number(i.categoria_id) === categoria) : itens;
  const grupos = visiveis.reduce((g, i) => ({ ...g, [i.categoria]: [...(g[i.categoria] ?? []), i] }), {});

  async function alternar(item) {
    try {
      const r = await api('cardapio.disponibilidade', { corpo: { id: item.id, disponivel: item.status !== 'ATIVO' } });
      avisar(r.mensagem);
      recarregar();
    } catch (e) {
      avisarErro(e);
    }
  }

  async function salvar() {
    setSalvando(true);
    try {
      const r = await api('cardapio.salvar', { corpo: { ...form, preco: numero(form.preco) } });
      avisar(r.mensagem);
      setForm(null);
      recarregar();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!(await confirmar(`Excluir "${form.nome}"?`, 'Se o item já foi vendido, ele só fica indisponível.', 'Excluir'))) return;
    try {
      const r = await api('cardapio.excluir', { corpo: { id: form.id } });
      avisar(r.mensagem);
      setForm(null);
      recarregar();
    } catch (e) {
      avisarErro(e);
    }
  }

  const categoriaForm = categorias.find((c) => Number(c.id) === Number(form?.categoria_id));

  return (
    <Tela
      atualizando={atualizando}
      aoAtualizar={recarregar}
      rodape={gerente ? <Botao titulo="Novo item" icone="add" aoTocar={() => setForm({ ...VAZIO })} estilo={{ borderRadius: 999, minHeight: 52, paddingHorizontal: 22 }} /> : null}
    >
      <Titulo
        subtitulo="Pratos, bebidas e preços"
        direita={gerente ? <Botao icone="pricetags-outline" variante="secundario" pequeno aoTocar={() => setCategoriasAbertas(true)} rotuloAcessivel="Categorias" /> : null}
      >
        Cardápio
      </Titulo>
      <Busca valor={busca} aoMudar={(v) => { setBusca(v); if (!v) setTermo(''); }} aoEnviar={() => setTermo(busca)} placeholder="Buscar item" />
      <Chips
        valor={categoria}
        aoMudar={setCategoria}
        opcoes={[{ valor: 0, rotulo: 'Todos', contagem: itens.length }, ...categorias.filter((c) => c.status === 'ATIVO').map((c) => ({ valor: Number(c.id), rotulo: c.nome, contagem: itens.filter((i) => Number(i.categoria_id) === Number(c.id)).length }))]}
      />

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : visiveis.length === 0 ? (
        <Vazio icone="restaurant-outline" texto={termo ? 'Nenhum item encontrado.' : 'O cardápio ainda está vazio.'} />
      ) : (
        Object.entries(grupos).map(([nome, lista]) => (
          <Secao key={nome} titulo={nome}>
            {lista.map((item) => {
              const disponivel = item.status === 'ATIVO';
              return (
                <Cartao key={item.id} aoTocar={gerente ? () => setForm({ ...item, preco: decimalCampo(item.preco) }) : undefined} estilo={!disponivel && { opacity: 0.6 }}>
                  <Linha estilo={{ alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={estilos.nome}>{item.nome}</Text>
                      {item.descricao ? <Text style={estilos.descricao} numberOfLines={2}>{item.descricao}</Text> : null}
                      <Linha estilo={{ marginTop: espaco.s }}>
                        <Text style={estilos.preco}>{moeda(item.preco)}</Text>
                        {!disponivel ? <Selo texto="Indisponível" tom="vermelho" /> : null}
                      </Linha>
                    </View>
                    {podeDisponibilidade ? (
                      <View style={{ alignItems: 'center' }}>
                        <Switch
                          value={disponivel}
                          onValueChange={() => alternar(item)}
                          trackColor={{ false: cores.bordaForte, true: cores.verde }}
                          thumbColor="#fff"
                          accessibilityLabel={`${item.nome} disponível`}
                        />
                        <Text style={ui.ajuda}>{disponivel ? 'Disponível' : 'Esgotado'}</Text>
                      </View>
                    ) : null}
                  </Linha>
                </Cartao>
              );
            })}
          </Secao>
        ))
      )}

      <Folha
        visivel={!!form}
        titulo={form?.id ? 'Editar item' : 'Novo item do cardápio'}
        aoFechar={() => setForm(null)}
        rodape={
          <Linha>
            {form?.id ? <Botao icone="trash-outline" variante="perigo" aoTocar={excluir} rotuloAcessivel="Excluir item" /> : null}
            <Botao titulo="Salvar" icone="checkmark" carregando={salvando} aoTocar={salvar} estilo={{ flex: 1 }} />
          </Linha>
        }
      >
        {form ? (
          <>
            <Campo rotulo="Nome" value={form.nome} onChangeText={(v) => setForm({ ...form, nome: v })} maxLength={255} />
            <Campo rotulo="Descrição" value={form.descricao ?? ''} onChangeText={(v) => setForm({ ...form, descricao: v })} multilinha maxLength={500} />
            <Campo rotulo="Preço (R$)" value={String(form.preco)} onChangeText={(v) => setForm({ ...form, preco: v })} keyboardType="decimal-pad" placeholder="0,00" />
            <CampoEscolha rotulo="Categoria" texto={categoriaForm?.nome} aoTocar={() => setEscolherCategoria(true)} />
            <Campo rotulo="Código de barras (opcional)" value={form.codigo_barras ?? ''} onChangeText={(v) => setForm({ ...form, codigo_barras: v })} keyboardType="number-pad" maxLength={14} />
            <Text style={ui.rotulo}>Situação</Text>
            <Chips rolar={false} valor={form.status} aoMudar={(v) => setForm({ ...form, status: v })} opcoes={[{ valor: 'ATIVO', rotulo: 'Disponível' }, { valor: 'INATIVO', rotulo: 'Indisponível' }]} />
          </>
        ) : null}
        <Escolher
          visivel={escolherCategoria}
          titulo="Categoria"
          itens={categorias.filter((c) => c.status === 'ATIVO').map((c) => ({ valor: c.id, rotulo: c.nome }))}
          aoEscolher={(v) => {
            setForm((f) => ({ ...f, categoria_id: Number(v) }));
            setEscolherCategoria(false);
          }}
          aoFechar={() => setEscolherCategoria(false)}
        />
      </Folha>

      <GerenciarCategorias visivel={categoriasAbertas} tipo="CARDAPIO" aoFechar={() => setCategoriasAbertas(false)} aoMudar={recarregar} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  nome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  descricao: { color: cores.textoSuave, fontSize: 13, marginTop: 2 },
  preco: { color: cores.texto, fontSize: 16, fontWeight: '800' },
});
