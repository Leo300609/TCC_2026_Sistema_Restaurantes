<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    auth_voltar('login.html');
}

// Bloqueio temporário após várias tentativas erradas na mesma sessão
$bloqueadoAte = (int) ($_SESSION['login_bloqueado_ate'] ?? 0);
if ($bloqueadoAte > time()) {
    auth_voltar('login.html', ['erro' => 'bloqueado', 'espera' => $bloqueadoAte - time()]);
}

$email = mb_strtolower(auth_post('email'));
$senha = $_POST['senha'] ?? '';
$senha = is_string($senha) ? $senha : '';

function falha_login(): never
{
    $falhas = (int) ($_SESSION['login_falhas'] ?? 0) + 1;
    $_SESSION['login_falhas'] = $falhas;
    if ($falhas >= LOGIN_MAX_TENTATIVAS) {
        $_SESSION['login_falhas'] = 0;
        $_SESSION['login_bloqueado_ate'] = time() + LOGIN_BLOQUEIO_SEGUNDOS;
        auth_voltar('login.html', ['erro' => 'bloqueado', 'espera' => LOGIN_BLOQUEIO_SEGUNDOS]);
    }
    auth_voltar('login.html', ['erro' => 'credenciais']);
}

if ($email === '' || $senha === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    falha_login();
}

try {
    $con = auth_bd();
    $stmt = $con->prepare('SELECT * FROM USUARIOS WHERE LOWER(EMAIL) = ? LIMIT 1');
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $usuario = $stmt->get_result()->fetch_assoc();
    $stmt->close();
} catch (Throwable $e) {
    error_log('[tcc][login] ' . $e->getMessage());
    auth_voltar('login.html', ['erro' => 'servidor']);
}

if (!$usuario) {
    // Gasta o mesmo tempo de uma verificação real para não revelar quais e-mails existem
    password_verify($senha, '$2y$10$jUCMQZSeK1IALsj56v32Y.GDpATgn4zM2cDxe7M/VJJNAv.pqsmvW');
    falha_login();
}

$hashGuardado = (string) $usuario['SENHA'];
$ehHash = str_starts_with($hashGuardado, '$2y$') || str_starts_with($hashGuardado, '$argon');
$senhaValida = $ehHash
    ? password_verify($senha, $hashGuardado)
    : hash_equals($hashGuardado, $senha); // senhas antigas em texto puro (dados de exemplo)

if (!$senhaValida) {
    falha_login();
}

if ($usuario['ATIVO'] !== 'ATIVO') {
    auth_voltar('login.html', ['erro' => 'inativo']);
}

$id = (int) $usuario['ID'];

try {
    // Converte senhas em texto puro (ou com hash antigo) para hash seguro no primeiro login
    if (!$ehHash || password_needs_rehash($hashGuardado, PASSWORD_DEFAULT)) {
        $novoHash = password_hash($senha, PASSWORD_DEFAULT);
        $up = $con->prepare('UPDATE USUARIOS SET SENHA = ? WHERE ID = ?');
        $up->bind_param('si', $novoHash, $id);
        $up->execute();
        $up->close();
    }

    // Registra o acesso (usado em "Equipe online" e na tela Empresa)
    $up = $con->prepare('UPDATE USUARIOS SET ULTIMO_LOGIN = NOW() WHERE ID = ?');
    $up->bind_param('i', $id);
    $up->execute();
    $up->close();
} catch (Throwable $e) {
    error_log('[tcc][login] ' . $e->getMessage());
}

// Nova sessão limpa (evita fixação de sessão)
session_regenerate_id(true);
$_SESSION = [];
$_SESSION['usuario_id'] = $id;
$_SESSION['usuario_nome'] = $usuario['NOME'];
$_SESSION['usuario_nivel'] = $usuario['NIVEL'];
$_SESSION['usuario_cargo'] = $usuario['CARGO'] ?: 'FUNCIONARIO';
$_SESSION['usuario_nivel_acesso'] = nivel_acesso_do_registro($usuario);
$_SESSION['id_empresa'] = 1;
$_SESSION['csrf_token'] = bin2hex(random_bytes(32));

header('Location: ../../frontend/painel/dashboard.php');
exit;
