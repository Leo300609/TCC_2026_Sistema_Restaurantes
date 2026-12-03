// Clientes: cadastro, situação e quanto cada um já consumiu
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';
import { useDados } from '../../src/useDados';
import { Botao, Busca, Campo, CampoEscolha, Cartao, Carregando, Chips, ErroCarga, Escolher, Folha, Linha, Paginacao, Selo, Tela, Vazio, avisar, avisarErro, confirmar, estilos as ui } from '../../src/componentes/ui';
import { moeda } from '../../src/formatos';
import { cores, espaco } from '../../src/tema';

const VAZIO = { id: 0, nome: '', documento: '', telefone: '', endereco: '', endereco_numero: '', estado: 'SP', cidade: '', contato: '', status: 'ATIVO' };

export default function Clientes() {
  const { permissoes } = useAuth();
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [status, setStatus] = useState('');
  const [pagina, setPagina] = useState(1);
  const [form, setForm] = useState(null);
  const [estados, setEstados] = useState([]);
  const [escolherEstado, setEscolherEstado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const { dados, erro, carregando, atualizando, recarregar } = useDados('clientes.listar', { q: termo, status, pagina });

  if (!permissoes.clientes) return <Redirect href="/inicio" />;

  async function abrir(cliente) {
    try {
      if (!estados.length) setEstados(await api('estados'));
      setForm(cliente ? { ...VAZIO, ...(await api('clientes.obter', { params: { id: cliente.id } })) } : { ...VAZIO });
    } catch (e) {
      avisarErro(e);
    }
  }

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

  async function excluir() {
    if (!(await confirmar(`Excluir ${form.nome}?`, 'Clientes com pedidos são apenas inativados.', 'Excluir'))) return;
    enviar('clientes.excluir', { id: form.id }, () => setForm(null));
  }

  const c = dados?.contagem;
  const mudarFiltro = (v) => {
    setStatus(v);
    setPagina(1);
  };

  return (
    <Tela
      bordas={[]}
      atualizando={atualizando}
      aoAtualizar={recarregar}
      rodape={<Botao titulo="Novo cliente" icone="person-add-outline" aoTocar={() => abrir(null)} estilo={{ borderRadius: 999, minHeight: 52, paddingHorizontal: 22 }} />}
    >
      <Busca valor={busca} aoMudar={(v) => { setBusca(v); if (!v) { setTermo(''); setPagina(1); } }} aoEnviar={() => { setTermo(busca); setPagina(1); }} placeholder="Nome, CPF/CNPJ ou telefone" />
      <Chips
        valor={status}
        aoMudar={mudarFiltro}
        opcoes={[
          { valor: '', rotulo: 'Todos', contagem: c?.todos },
          { valor: 'ATIVO', rotulo: 'Ativos', contagem: c?.ativos },
          { valor: 'INATIVO', rotulo: 'Inativos', contagem: c?.inativos },
        ]}
      />

      {carregando ? (
        <Carregando />
      ) : erro ? (
        <ErroCarga mensagem={erro} aoTentar={recarregar} />
      ) : dados.clientes.length === 0 ? (
        <Vazio icone="people-outline" texto="Nenhum cliente encontrado." />
      ) : (
        dados.clientes.map((cl) => {
          const ativo = cl.status === 'ATIVO';
          return (
            <Cartao key={cl.id} aoTocar={() => abrir(cl)}>
              <Linha>
                <View style={estilos.avatar}>
                  <Text style={estilos.avatarTexto}>{cl.nome.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.nome}>{cl.nome}</Text>
                  <Text style={ui.ajuda}>{[cl.telefone, cl.cidade && `${cl.cidade}, ${cl.estado}`].filter(Boolean).join(' · ')}</Text>
                </View>
                <Selo texto={ativo ? 'Ativo' : 'Inativo'} tom={ativo ? 'verde' : 'cinza'} />
              </Linha>
              <Linha estilo={{ marginTop: espaco.m, justifyContent: 'space-between' }}>
                <Text style={ui.ajuda}>{cl.pedidos} {Number(cl.pedidos) === 1 ? 'pedido' : 'pedidos'}</Text>
                <Text style={estilos.total}>{moeda(cl.total_gasto)}</Text>
              </Linha>
            </Cartao>
          );
        })
      )}
      <Paginacao pagina={dados?.pagina} paginas={dados?.paginas} aoMudar={setPagina} />

      <Folha
        visivel={!!form}
        titulo={form?.id ? 'Editar cliente' : 'Novo cliente'}
        aoFechar={() => setForm(null)}
        rodape={
          <Linha>
            {form?.id ? (
              <Botao
                icone={form.status === 'ATIVO' ? 'person-remove-outline' : 'person-outline'}
                variante="secundario"
                rotuloAcessivel={form.status === 'ATIVO' ? 'Inativar cliente' : 'Reativar cliente'}
                aoTocar={() => enviar('clientes.status', { id: form.id, status: form.status === 'ATIVO' ? 'INATIVO' : 'ATIVO' }, () => setForm(null))}
              />
            ) : null}
            {form?.id && permissoes.gestao ? <Botao icone="trash-outline" variante="perigo" aoTocar={excluir} rotuloAcessivel="Excluir cliente" /> : null}
            <Botao titulo="Salvar" icone="checkmark" carregando={salvando} estilo={{ flex: 1 }} aoTocar={() => enviar('clientes.salvar', form, () => setForm(null))} />
          </Linha>
        }
      >
        {form ? (
          <>
            <Campo rotulo="Nome" value={form.nome} onChangeText={(v) => setForm({ ...form, nome: v })} maxLength={255} />
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="CPF / CNPJ" value={form.documento ?? ''} onChangeText={(v) => setForm({ ...form, documento: v })} keyboardType="number-pad" maxLength={18} estilo={{ flex: 1 }} />
              <Campo rotulo="Telefone" value={form.telefone ?? ''} onChangeText={(v) => setForm({ ...form, telefone: v })} keyboardType="phone-pad" maxLength={20} estilo={{ flex: 1 }} />
            </Linha>
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="Endereço" value={form.endereco ?? ''} onChangeText={(v) => setForm({ ...form, endereco: v })} estilo={{ flex: 3 }} />
              <Campo rotulo="Nº" value={form.endereco_numero ?? ''} onChangeText={(v) => setForm({ ...form, endereco_numero: v })} estilo={{ flex: 1 }} maxLength={10} />
            </Linha>
            <Linha estilo={{ alignItems: 'flex-start' }}>
              <Campo rotulo="Cidade" value={form.cidade ?? ''} onChangeText={(v) => setForm({ ...form, cidade: v })} estilo={{ flex: 2 }} />
              <View style={{ flex: 1 }}>
                <CampoEscolha rotulo="UF" texto={form.estado} aoTocar={() => setEscolherEstado(true)} />
              </View>
            </Linha>
            <Campo rotulo="Contato / observação" value={form.contato ?? ''} onChangeText={(v) => setForm({ ...form, contato: v })} maxLength={255} />
          </>
        ) : null}
        <Escolher
          visivel={escolherEstado}
          titulo="Estado"
          itens={estados.map((e) => ({ valor: e.sigla, rotulo: e.nome, direita: e.sigla }))}
          aoEscolher={(v) => {
            setForm((f) => ({ ...f, estado: v }));
            setEscolherEstado(false);
          }}
          aoFechar={() => setEscolherEstado(false)}
        />
      </Folha>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.cartaoAlto, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { color: cores.texto, fontWeight: '800' },
  nome: { color: cores.texto, fontSize: 16, fontWeight: '700' },
  total: { color: cores.texto, fontSize: 16, fontWeight: '800' },
});
