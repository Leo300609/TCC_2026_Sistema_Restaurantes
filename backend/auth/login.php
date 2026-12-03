<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';
session_start();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    auth_voltar('login.html');
}

// Bloqueio temporário após várias tentativas erradas na mesma sessão
$bloqueadoAte = (int) ($_SESSION['login_bloqueado_ate'] ?? 0);
if ($bloqueadoAte > time()) {
    auth_voltar('login.html', ['erro' => 'bloqueado', 'espera' => $bloqueadoAte - time()]);
}

$senha = is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '';
$resultado = autenticar_usuario(auth_post('email'), $senha);

if (isset($resultado['erro'])) {
    if ($resultado['erro'] === 'credenciais') {
        $falhas = (int) ($_SESSION['login_falhas'] ?? 0) + 1;
        $_SESSION['login_falhas'] = $falhas;
        if ($falhas >= LOGIN_MAX_TENTATIVAS) {
            $_SESSION['login_falhas'] = 0;
            $_SESSION['login_bloqueado_ate'] = time() + LOGIN_BLOQUEIO_SEGUNDOS;
            auth_voltar('login.html', ['erro' => 'bloqueado', 'espera' => LOGIN_BLOQUEIO_SEGUNDOS]);
        }
    }
    auth_voltar('login.html', ['erro' => $resultado['erro']]);
}

$usuario = $resultado['usuario'];

// Nova sessão limpa (evita fixação de sessão)
session_regenerate_id(true);
$_SESSION = [];
$_SESSION['usuario_id'] = (int) $usuario['ID'];
$_SESSION['usuario_nome'] = $usuario['NOME'];
$_SESSION['usuario_nivel'] = $usuario['NIVEL'];
$_SESSION['usuario_cargo'] = $usuario['CARGO'] ?: 'FUNCIONARIO';
$_SESSION['usuario_nivel_acesso'] = nivel_acesso_do_registro($usuario);
$_SESSION['id_empresa'] = 1;
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));

header('Location: ../../frontend/painel/dashboard.php');
exit;
