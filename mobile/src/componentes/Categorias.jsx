// Gerenciar categorias (do cardápio ou de insumos). Só administrador e gerente.
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo, Chips, Folha, Linha, Selo, Vazio, avisar, avisarErro, confirmar, estilos } from './ui';
import { cores, espaco } from '../tema';

export function GerenciarCategorias({ visivel, tipo, aoFechar, aoMudar }) {
  const [lista, setLista] = useState([]);
  const [editando, setEditando] = useState(null); // null = lista; {} = nova; {id...} = editar
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      setLista(await api('categorias.listar', { params: { tipo } }));
    } catch (e) {
      avisarErro(e);
    }
  }

  useEffect(() => {
    if (visivel) {
      setEditando(null);
      carregar();
    }
  }, [visivel]); // eslint-disable-line react-hooks/exhaustive-deps

  async function salvar() {
    setSalvando(true);
    try {
      const r = await api('categorias.salvar', { corpo: { ...editando, tipo } });
      avisar(r.mensagem);
      setEditando(null);
      await carregar();
      aoMudar?.();
    } catch (e) {
      avisarErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(c) {
    if (!(await confirmar(`Excluir "${c.nome}"?`, 'Só é possível excluir categorias sem itens.', 'Excluir'))) return;
    try {
      const r = await api('categorias.excluir', { corpo: { id: c.id } });
      avisar(r.mensagem);
      await carregar();
      aoMudar?.();
    } catch (e) {
      avisarErro(e);
    }
  }

  const titulo = tipo === 'INSUMO' ? 'Categorias de insumos' : 'Categorias do cardápio';

  if (editando) {
    return (
      <Folha
        visivel={visivel}
        titulo={editando.id ? 'Editar categoria' : 'Nova categoria'}
        aoFechar={() => setEditando(null)}
        rodape={<Botao titulo="Salvar" icone="checkmark" carregando={salvando} aoTocar={salvar} />}
      >
        <Campo rotulo="Nome" value={editando.nome ?? ''} onChangeText={(v) => setEditando({ ...editando, nome: v })} maxLength={100} />
        <Campo rotulo="Descrição" value={editando.descricao ?? ''} onChangeText={(v) => setEditando({ ...editando, descricao: v })} maxLength={255} />
        <Text style={estilos.rotulo}>Situação</Text>
        <Chips
          rolar={false}
          valor={editando.status ?? 'ATIVO'}
          aoMudar={(v) => setEditando({ ...editando, status: v })}
          opcoes={[
            { valor: 'ATIVO', rotulo: 'Ativa' },
            { valor: 'INATIVO', rotulo: 'Inativa' },
          ]}
        />
      </Folha>
    );
  }

  return (
    <Folha
      visivel={visivel}
      titulo={titulo}
      aoFechar={aoFechar}
      rodape={<Botao titulo="Nova categoria" icone="add" aoTocar={() => setEditando({ nome: '', descricao: '', status: 'ATIVO' })} />}
    >
      {lista.length === 0 ? <Vazio texto="Nenhuma categoria ainda." /> : null}
      {lista.map((c) => (
        <Linha key={c.id} estilo={{ paddingVertical: espaco.m, borderBottomWidth: 1, borderBottomColor: cores.borda }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: cores.texto, fontSize: 15, fontWeight: '600' }}>{c.nome}</Text>
            <Text style={estilos.ajuda}>{c.itens} {Number(c.itens) === 1 ? 'item' : 'itens'}</Text>
          </View>
          {c.status !== 'ATIVO' ? <Selo texto="Inativa" /> : null}
          <Botao icone="create-outline" variante="fantasma" pequeno aoTocar={() => setEditando({ ...c })} rotuloAcessivel={`Editar ${c.nome}`} />
          <Botao icone="trash-outline" variante="perigo" pequeno aoTocar={() => excluir(c)} rotuloAcessivel={`Excluir ${c.nome}`} />
        </Linha>
      ))}
    </Folha>
  );
}
