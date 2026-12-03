import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/auth';
import { Botao, Campo } from '../src/componentes/ui';
import { Marca } from '../src/componentes/Marca';
import { ConfigServidor } from '../src/componentes/Servidor';
import { cores, espaco } from '../src/tema';
import { estilos } from '../src/componentes/estilosEntrada';

export default function Login() {
  const { usuario, entrar } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [servidorAberto, setServidorAberto] = useState(false);

  if (usuario) return <Redirect href="/inicio" />;

  async function enviar() {
    if (!email.trim() || !senha) {
      setErro('Informe e-mail e senha.');
      return;
    }
    setErro('');
    setEnviando(true);
    try {
      await entrar(email.trim(), senha);
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={estilos.tela}>
      <View style={estilos.bola1} />
      <View style={estilos.bola2} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <Pressable style={estilos.servidor} onPress={() => setServidorAberto(true)} accessibilityLabel="Configurar servidor">
            <Ionicons name="server-outline" size={16} color={cores.textoSuave} />
            <Text style={estilos.servidorTexto}>Servidor</Text>
          </Pressable>

          <Marca />
          <View style={estilos.selo}>
            <View style={estilos.seloPonto} />
            <Text style={estilos.seloTexto}>SISTEMA DE GESTÃO</Text>
          </View>
          <Text style={estilos.titulo}>Boas-vindas ao seu restaurante.</Text>
          <Text style={estilos.descricao}>Pedidos, estoque e caixa na palma da mão.</Text>

          <View style={estilos.cartao}>
            <Text style={estilos.cartaoTitulo}>Entrar</Text>
            {erro ? (
              <View style={estilos.alerta} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle" size={18} color={cores.primaria} />
                <Text style={estilos.alertaTexto}>{erro}</Text>
              </View>
            ) : null}
            <Campo
              rotulo="E-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="voce@restaurante.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
            />
            <View>
              <Campo
                rotulo="Senha"
                value={senha}
                onChangeText={setSenha}
                placeholder="Sua senha"
                secureTextEntry={!verSenha}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={enviar}
              />
              <Pressable style={estilos.olho} onPress={() => setVerSenha(!verSenha)} hitSlop={10} accessibilityLabel={verSenha ? 'Esconder senha' : 'Mostrar senha'}>
                <Ionicons name={verSenha ? 'eye-off-outline' : 'eye-outline'} size={20} color={cores.textoSuave} />
              </Pressable>
            </View>
            <Botao titulo="Entrar no sistema" icone="log-in-outline" carregando={enviando} aoTocar={enviar} estilo={{ marginTop: espaco.s }} />
            <Text style={estilos.link}>
              Recebeu um código do gestor?{' '}
              <Link href="/cadastro" style={estilos.linkForte}>
                Cadastre-se
              </Link>
            </Text>
          </View>

          <Text style={estilos.nota}>
            <Ionicons name="lock-closed" size={12} color={cores.textoApagado} /> Senhas protegidas com hash seguro.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <ConfigServidor visivel={servidorAberto} aoFechar={() => setServidorAberto(false)} />
    </SafeAreaView>
  );
}
