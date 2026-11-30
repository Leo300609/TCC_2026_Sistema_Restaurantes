<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    auth_voltar('cadastro.html');
}

$codigo   = strtoupper(auth_post('codigo_equipe'));
$nome     = preg_replace('/\s+/', ' ', auth_post('nome')) ?? '';
$email    = mb_strtolower(auth_post('email'));
$senha    = is_string($_POST['senha'] ?? null) ? $_POST['senha'] : '';
$confirma = is_string($_POST['confirmar_senha'] ?? null) ? $_POST['confirmar_senha'] : '';

$erro = fn(string $codigoErro) => auth_voltar('cadastro.html', ['erro' => $codigoErro]);

// ---------- validações ----------
if ($codigo === '' || $nome === '' || $email === '' || $senha === '') {
    $erro('campos');
}
if (!preg_match('/^XTEC-[A-Z0-9]{5,10}$/', $codigo)) {
    $erro('codigo');
}
if (mb_strlen($nome) < 3 || mb_strlen($nome) > 100) {
    $erro('nome');
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 255) {
    $erro('email');
}
if (strlen($senha) < 8 || strlen($senha) > 72 || !preg_match('/[A-Za-z]/', $senha) || !preg_match('/\d/', $senha)) {
    $erro('senha_fraca');
}
if (!hash_equals($senha, $confirma)) {
    $erro('senha_diferente');
}

try {
    $con = auth_bd();
    $con->begin_transaction();

    // Trava o convite para que o mesmo código não seja usado duas vezes ao mesmo tempo
    $stmt = $con->prepare(
        "SELECT id, cargo, nivel_acesso FROM convites_equipe
          WHERE codigo = ? AND status = 'pendente'
            AND data_criacao >= NOW() - INTERVAL " . CONVITE_VALIDADE_DIAS . " DAY
          LIMIT 1 FOR UPDATE"
    );
    $stmt->bind_param('s', $codigo);
    $stmt->execute();
    $convite = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$convite) {
        $con->rollback();
        $erro('codigo');
    }

    $stmt = $con->prepare('SELECT 1 FROM USUARIOS WHERE LOWER(EMAIL) = ? LIMIT 1');
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $existe = $stmt->get_result()->fetch_row();
    $stmt->close();

    if ($existe) {
        $con->rollback();
        $erro('email_existe');
    }

    $cargo = in_array($convite['cargo'], CARGOS_CONVITE, true) ? $convite['cargo'] : 'FUNCIONARIO';
    $nivelAcesso = max(1, min(3, (int) $convite['nivel_acesso']));
    $nivel = nivel_do_convite($nivelAcesso);
    $hash  = password_hash($senha, PASSWORD_DEFAULT);

    // NIVEL_ACESSO vem do database/migracao_crud.sql; sem ela o cadastro não pode guardar o nível
    $stmt = $con->prepare("INSERT INTO USUARIOS (NOME, EMAIL, SENHA, NIVEL, CARGO, NIVEL_ACESSO, ATIVO) VALUES (?, ?, ?, ?, ?, ?, 'ATIVO')");
    $stmt->bind_param('sssssi', $nome, $email, $hash, $nivel, $cargo, $nivelAcesso);
    $stmt->execute();
    $stmt->close();

    $idConvite = (int) $convite['id'];
    $stmt = $con->prepare("UPDATE convites_equipe SET status = 'usado' WHERE id = ?");
    $stmt->bind_param('i', $idConvite);
    $stmt->execute();
    $stmt->close();

    $con->commit();
} catch (Throwable $e) {
    if (isset($con)) {
        try {
            $con->rollback();
        } catch (Throwable) {
        }
    }
    error_log('[tcc][cadastro] ' . $e->getMessage());
    $erro('servidor');
}

auth_voltar('login.html', ['cadastro' => 'ok']);
