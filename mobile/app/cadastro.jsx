// Cadastro de funcionário usando o código de acesso gerado pelo gestor
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../src/api';
import { Botao, Campo, avisar } from '../src/componentes/ui';
import { Marca } from '../src/componentes/Marca';
import { cores, espaco } from '../src/tema';
import { estilos } from '../src/componentes/estilosEntrada';

export default function Cadastro() {
  const [form, setForm] = useState({ codigo: '', nome: '', email: '', senha: '', confirmar_senha: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const mudar = (campo) => (valor) => setForm((f) => ({ ...f, [campo]: valor }));

  async function enviar() {
    const { codigo, nome, email, senha, confirmar_senha } = form;
    if (!codigo || !nome || !email || !senha) return setErro('Preencha todos os campos.');
    if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return setErro('A senha precisa ter no mínimo 8 caracteres, com letras e números.');
    if (senha !== confirmar_senha) return setErro('A senha e a confirmação não coincidem.');
    setErro('');
    setEnviando(true);
    try {
      const r = await api('auth.cadastro', { corpo: form });
      avisar(r.mensagem);
      router.replace('/login');
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={estilos.tela}>
      <View style={estilos.bola1} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: espaco.xl }} accessibilityRole="button">
            <Ionicons name="arrow-back" size={18} color={cores.textoSuave} />
            <Text style={{ color: cores.textoSuave }}>Voltar ao login</Text>
          </Pressable>
          <Marca tamanho={36} />
          <Text style={estilos.titulo}>Junte-se à equipe.</Text>
          <Text style={estilos.descricao}>Use o código de acesso fornecido pelo seu gestor.</Text>

          <View style={estilos.cartao}>
            {erro ? (
              <View style={estilos.alerta} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle" size={18} color={cores.primaria} />
                <Text style={estilos.alertaTexto}>{erro}</Text>
              </View>
            ) : null}
            <Campo
              rotulo="Código de acesso"
              value={form.codigo}
              onChangeText={(v) => mudar('codigo')(v.toUpperCase().replace(/\s+/g, ''))}
              placeholder="XTEC-XXXXXX"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={15}
              style={{ backgroundColor: cores.primariaFundo, borderColor: 'rgba(250,68,68,0.5)', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 46, color: cores.texto, fontSize: 16, fontWeight: '800', letterSpacing: 2 }}
            />
            <Campo rotulo="Nome completo" value={form.nome} onChangeText={mudar('nome')} autoComplete="name" maxLength={100} />
            <Campo rotulo="E-mail" value={form.email} onChangeText={mudar('email')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Campo rotulo="Senha" value={form.senha} onChangeText={mudar('senha')} secureTextEntry autoComplete="new-password" ajuda="Mínimo de 8 caracteres, com letras e números." />
            <Campo rotulo="Confirmar senha" value={form.confirmar_senha} onChangeText={mudar('confirmar_senha')} secureTextEntry autoComplete="new-password" onSubmitEditing={enviar} />
            <Botao titulo="Finalizar cadastro" icone="person-add-outline" carregando={enviando} aoTocar={enviar} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
