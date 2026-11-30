<?php
declare(strict_types=1);

require __DIR__ . '/_comum.php';

header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

function responder(int $status, array $dados): never
{
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    responder(405, ['sucesso' => false, 'mensagem' => 'Método não permitido.']);
}

// Só quem está logado pode gerar convites
if (!isset($_SESSION['usuario_id'])) {
    responder(401, ['sucesso' => false, 'mensagem' => 'Sua sessão expirou. Faça login novamente.']);
}

$token = $_POST['csrf_token'] ?? '';
if (!is_string($token) || empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
    responder(403, ['sucesso' => false, 'mensagem' => 'Sessão inválida. Recarregue a página e tente novamente.']);
}

// Só administrador ou gerente convida funcionários
if (!atualizar_sessao_usuario()) {
    responder(401, ['sucesso' => false, 'mensagem' => 'Sua conta está inativa. Faça login novamente.']);
}
$permissoes = permissoes_da_sessao();
$souAdmin = $permissoes['admin'];
if (!$permissoes['gestao']) {
    responder(403, ['sucesso' => false, 'mensagem' => 'Apenas administradores e gerentes podem convidar funcionários.']);
}

$cargo = auth_post('funcao');
$nivelAcesso = (int) auth_post('nivel_acesso');

if (!in_array($cargo, CARGOS_CONVITE, true)) {
    responder(422, ['sucesso' => false, 'mensagem' => 'Selecione uma função válida.']);
}
if ($nivelAcesso < 1 || $nivelAcesso > 3) {
    responder(422, ['sucesso' => false, 'mensagem' => 'Selecione um nível de acesso válido.']);
}
// Gerente não pode criar outro gerente nem um acesso total (evita escalar privilégios)
if (!$souAdmin && ($cargo === 'Gerente' || $nivelAcesso === 3)) {
    responder(403, ['sucesso' => false, 'mensagem' => 'Somente o administrador pode convidar gerentes ou dar acesso total.']);
}

$idEmpresa = (int) ($_SESSION['id_empresa'] ?? 1);
$criadoPor = (int) $_SESSION['usuario_id'];

// Alfabeto sem caracteres ambíguos (0/O, 1/I/L)
$alfabeto = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

try {
    $con = auth_bd();
    $stmt = $con->prepare(
        "INSERT INTO convites_equipe (id_empresa, codigo, cargo, nivel_acesso, status) VALUES (?, ?, ?, ?, 'pendente')"
    );

    for ($tentativa = 0; $tentativa < 5; $tentativa++) {
        $codigo = 'XTEC-';
        for ($i = 0; $i < 6; $i++) {
            $codigo .= $alfabeto[random_int(0, strlen($alfabeto) - 1)];
        }
        try {
            $stmt->bind_param('issi', $idEmpresa, $codigo, $cargo, $nivelAcesso);
            $stmt->execute();
            $stmt->close();
            responder(200, [
                'sucesso'  => true,
                'codigo'   => $codigo,
                'validade' => CONVITE_VALIDADE_DIAS,
            ]);
        } catch (mysqli_sql_exception $e) {
            if ($e->getCode() !== 1062) { // 1062 = código duplicado: tenta outro
                throw $e;
            }
        }
    }
    throw new RuntimeException('Não foi possível gerar um código único.');
} catch (Throwable $e) {
    error_log('[tcc][convite] usuario ' . $criadoPor . ': ' . $e->getMessage());
    responder(500, ['sucesso' => false, 'mensagem' => 'Não foi possível gerar o código agora. Tente novamente.']);
}
