// Primeira tela: decide entre login e painel
import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth';
import { Carregando, Tela } from '../src/componentes/ui';

export default function Inicio() {
  const { usuario, iniciando } = useAuth();
  if (iniciando) {
    return (
      <Tela rolar={false}>
        <Carregando />
      </Tela>
    );
  }
  return <Redirect href={usuario ? '/inicio' : '/login'} />;
}
