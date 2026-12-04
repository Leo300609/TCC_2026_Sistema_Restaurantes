// Formulário de pedido (novo ou editar). Abre como janela por cima das abas.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api';
import {
  Botao,
  Campo,
  CampoEscolha,
  Cartao,
  Carregando,
  Chips,
  Contador,
  ErroCarga,
  Escolher,
  Linha,
  Secao,
  Tela,
  Vazio,
  avisar,
  avisarErro,
} from '../../src/componentes/ui';
import { decimalCampo, moeda, numero } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

export default function FormPedido() {
  const { id } = useLocalSearchParams();
  const editando = Number(id) > 0;

  const [opcoes, setOpcoes] = useState(null);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [escolhendo, setEscolhendo] = useState(null); // 'produto' | 'cliente'

  const [tipo, setTipo] = useState('SALAO');
  const [mesa, setMesa] = useState('');
  const [clienteId, setClienteId] = useState(0);
  const [forma, setForma] = useState('');
  const [desconto, setDesconto] = useState('');
  const [observacao, setObservacao] = useState('');
  const [itens, setItens] = useState([]); // { produto_id, nome, preco, quantidade, observacao }

  useEffect(() => {
    (async () => {
      try {
        const o = await api('pedidos.opcoes');
        setOpcoes(o);
        setForma(o.formas[0]?.valor ?? 'PIX');
        if (editando) {
          const { pedido, itens: lista } = await api('pedidos.obter', { params: { id } });
          if (!['NOVO', 'PREPARO', 'PRONTO'].includes(pedido.etapa)) throw new Error('Esse pedido não pode mais ser editado.');
          setTipo(pedido.tipo);
          setMesa(pedido.mesa ?? '');
          setClienteId(Number(pedido.cliente_id) || 0);
          setForma(pedido.forma_pagamento);
          setDesconto(Number(pedido.desconto) > 0 ? decimalCampo(pedido.desconto) : '');
          setObservacao(pedido.observacao ?? '');
          setItens(lista.map((i) => ({ produto_id: i.produto_id, nome: i.nome, preco: Number(i.preco), quantidade: Number(i.quantidade), observacao: i.observacao ?? '' })));
        }
      } catch (e) {
        setErro(e.message);
      }
    })();
  }, [id, editando]);

  const subtotal = itens.reduce((s, i) => s + i.preco * i.quantidade, 0);
  const total = Math.max(0, subtotal - numero(desconto));
  const cliente = opcoes?.clientes.find((c) => Number(c.id) === clienteId);

  const formas = useMemo(() => {
    if (!opcoes) return [];
    const lista = [...opcoes.formas];
    if (forma && !lista.some((f) => f.valor === forma)) lista.push({ valor: forma, rotulo: forma });
    return lista;
  }, [opcoes, forma]);

  function adicionarProduto(produtoId) {
    const p = opcoes.produtos.find((x) => Number(x.id) === Number(produtoId));
    setEscolhendo(null);
    if (!p) return;
    setItens((lista) => {
      const existente = lista.find((i) => i.produto_id === p.id && !i.observacao);
      if (existente) return lista.map((i) => (i === existente ? { ...i, quantidade: i.quantidade + 1 } : i));
      return [...lista, { produto_id: p.id, nome: p.nome, preco: Number(p.preco), quantidade: 1, observacao: '' }];
    });
  }

  const mudarItem = (indice, campo, valor) => setItens((lista) => lista.map((i, n) => (n === indice ? { ...i, [campo]: valor } : i)));

  async function salvar() {
    if (itens.length === 0) return avisar('Adicione ao menos um item ao pedido.', 'erro');
    if (tipo === 'SALAO' && !mesa.trim()) return avisar('Informe a mesa.', 'erro');
    if (tipo === 'DELIVERY' && !clienteId) return avisar('Escolha o cliente da entrega.', 'erro');
    setSalvando(true);
    try {
      const r = await api('pedidos.salvar', {
        corpo: {
          id: editando ? Number(id) : 0,
          tipo_pedido: tipo,
          mesa: tipo === 'SALAO' ? mesa.trim() : '',
          cliente_id: clienteId,
          forma_pagamento: forma,
          desconto: numero(desconto),
          observacao,
          itens: itens.map(({ produto_id, quantidade, observacao: obs }) => ({ produto_id, quantidade, observacao: obs })),
        },
      });
      avisar(r.mensagem);
      router.canGoBack() ? router.back() : router.replace('/pedidos');
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  if (erro) return <Tela bordas={[]}><ErroCarga mensagem={erro} /></Tela>;
  if (!opcoes) return <Tela bordas={[]} rolar={false}><Carregando /></Tela>;

  const tipos = [
    { valor: 'SALAO', rotulo: 'Salão', icone: 'grid-outline' },
    { valor: 'BALCAO', rotulo: 'Balcão', icone: 'bag-handle-outline' },
  ];
  if (opcoes.aceita_delivery || tipo === 'DELIVERY') tipos.push({ valor: 'DELIVERY', rotulo: 'Delivery', icone: 'bicycle-outline' });

  return (
    <Tela bordas={['bottom']}>
      <Stack.Screen options={{ title: editando ? `Editar pedido #${id}` : 'Novo pedido' }} />

      <Text style={estilos.rotulo}>Tipo do pedido</Text>
      <Chips opcoes={tipos} valor={tipo} aoMudar={setTipo} rolar={false} />

      {tipo === 'SALAO' ? <Campo rotulo="Mesa" value={mesa} onChangeText={setMesa} placeholder="Ex.: 12" maxLength={20} /> : null}

      <CampoEscolha
        rotulo={tipo === 'DELIVERY' ? 'Cliente (obrigatório)' : 'Cliente (opcional)'}
        texto={cliente ? cliente.nome : ''}
        placeholder="Selecionar cliente"
        aoTocar={() => setEscolhendo('cliente')}
      />
      {clienteId ? (
        <Pressable onPress={() => setClienteId(0)} style={{ marginTop: -6, marginBottom: espaco.m }}>
          <Text style={{ color: cores.primaria, fontSize: 13 }}>Remover cliente</Text>
        </Pressable>
      ) : null}

      <Secao titulo={`Itens (${itens.length})`} direita={<Botao titulo="Adicionar" icone="add" pequeno variante="secundario" aoTocar={() => setEscolhendo('produto')} />}>
        {itens.length === 0 ? (
          <Cartao>
            <Vazio icone="fast-food-outline" texto="Toque em Adicionar para escolher do cardápio." />
          </Cartao>
        ) : (
          itens.map((item, n) => (
            <Cartao key={`${item.produto_id}-${n}`} estilo={{ padding: espaco.m }}>
              <Linha>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.itemNome}>{item.nome}</Text>
                  <Text style={estilos.itemPreco}>{moeda(item.preco)} · subtotal {moeda(item.preco * item.quantidade)}</Text>
                </View>
                <Contador valor={item.quantidade} aoMudar={(q) => mudarItem(n, 'quantidade', q)} />
                <Pressable onPress={() => setItens((l) => l.filter((_, i) => i !== n))} hitSlop={8} accessibilityLabel={`Remover ${item.nome}`}>
                  <Ionicons name="trash-outline" size={20} color={cores.primaria} />
                </Pressable>
              </Linha>
              <Campo
                value={item.observacao}
                onChangeText={(v) => mudarItem(n, 'observacao', v)}
                placeholder="Observação (ex.: sem cebola)"
                estilo={{ marginTop: espaco.s, marginBottom: 0 }}
                maxLength={255}
              />
            </Cartao>
          ))
        )}
      </Secao>

      <Secao titulo="Pagamento">
        <Chips opcoes={formas} valor={forma} aoMudar={setForma} rolar={false} />
        <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" placeholder="0,00" />
        <Campo rotulo="Observação do pedido" value={observacao} onChangeText={setObservacao} multilinha maxLength={255} placeholder="Ex.: troco para 50" />
      </Secao>

      <Cartao estilo={{ marginTop: espaco.s }}>
        <Linha estilo={{ justifyContent: 'space-between' }}>
          <Text style={estilos.itemPreco}>Subtotal</Text>
          <Text style={estilos.itemPreco}>{moeda(subtotal)}</Text>
        </Linha>
        {numero(desconto) > 0 ? (
          <Linha estilo={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={estilos.itemPreco}>Desconto</Text>
            <Text style={estilos.itemPreco}>− {moeda(numero(desconto))}</Text>
          </Linha>
        ) : null}
        <Linha estilo={{ justifyContent: 'space-between', marginTop: espaco.s }}>
          <Text style={estilos.total}>Total</Text>
          <Text style={estilos.total}>{moeda(total)}</Text>
        </Linha>
      </Cartao>

      <Botao titulo={editando ? 'Salvar alterações' : 'Criar pedido'} icone="checkmark" carregando={salvando} aoTocar={salvar} />

      <Escolher
        visivel={escolhendo === 'produto'}
        titulo="Adicionar item"
        placeholder="Buscar no cardápio"
        itens={opcoes.produtos.map((p) => ({ valor: p.id, rotulo: p.nome, detalhe: p.categoria, direita: moeda(p.preco) }))}
        aoEscolher={adicionarProduto}
        aoFechar={() => setEscolhendo(null)}
      />
      <Escolher
        visivel={escolhendo === 'cliente'}
        titulo="Escolher cliente"
        placeholder="Buscar cliente"
        itens={opcoes.clientes.map((c) => ({ valor: c.id, rotulo: c.nome, detalhe: c.telefone ?? c.detalhe ?? '' }))}
        aoEscolher={(v) => {
          setClienteId(Number(v));
          setEscolhendo(null);
        }}
        aoFechar={() => setEscolhendo(null)}
      />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  rotulo: { color: cores.textoSuave, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  itemNome: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  itemPreco: { color: cores.textoSuave, fontSize: 13 },
  total: { color: cores.texto, fontSize: 18, fontWeight: '800' },
});
