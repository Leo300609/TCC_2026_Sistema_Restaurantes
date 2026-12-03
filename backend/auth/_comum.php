<?php
declare(strict_types=1);

/**
 * Regras de autenticação compartilhadas pelo site (backend/auth/*.php)
 * e pelo aplicativo React Native (backend/api/app.php).
 */

require_once __DIR__ . '/../config/conexao.php';
require_once __DIR__ . '/../lib/permissoes.php';

/** Cargos que podem ser atribuídos por convite. */
const CARGOS_CONVITE = ['Atendente / Caixa', 'Cozinheiro', 'Entregador', 'Gerente'];

/** Validade de um código de convite, em dias. */
const CONVITE_VALIDADE_DIAS = 7;

/** Tentativas de login erradas antes do bloqueio temporário. */
const LOGIN_MAX_TENTATIVAS = 5;
const LOGIN_BLOQUEIO_SEGUNDOS = 120;

/** Hash qualquer, usado só para gastar o mesmo tempo quando o e-mail não existe. */
const HASH_FALSO = '$2y$10$jUCMQZSeK1IALsj56v32Y.GDpATgn4zM2cDxe7M/VJJNAv.pqsmvW';

function auth_bd(): mysqli
{
    static $con = null;
    if ($con === null) {
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
        $banco = new BancodeDados();
        $banco->conecta();
        $con = $banco->con;
        $con->set_charset('utf8mb4');
    }
    return $con;
}

/** Redireciona para uma página pública (frontend/html) com parâmetros na URL. */
function auth_voltar(string $pagina, array $params = []): never
{
    $q = $params ? '?' . http_build_query($params) : '';
    header('Location: ../../frontend/html/' . $pagina . $q);
    exit;
}

function auth_post(string $campo): string
{
    $v = $_POST[$campo] ?? '';
    return is_string($v) ? trim($v) : '';
}

/** Converte o "nível" do convite (1, 2, 3) no NIVEL da tabela USUARIOS. */
function nivel_do_convite(int $nivelAcesso): string
{
    return $nivelAcesso >= 3 ? 'ADMIN' : 'FUNCIONARIO';
}

/**
 * Confere e-mail e senha.
 * Devolve ['usuario' => linha de USUARIOS] ou ['erro' => 'credenciais' | 'inativo' | 'servidor'].
 * Também converte senhas antigas em texto puro para hash e registra o último acesso.
 */
function autenticar_usuario(string $email, string $senha): array
{
    $email = mb_strtolower(trim($email));
    if ($email === '' || $senha === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        return ['erro' => 'credenciais'];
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
        return ['erro' => 'servidor'];
    }

    if (!$usuario) {
        password_verify($senha, HASH_FALSO); // não revela quais e-mails existem
        return ['erro' => 'credenciais'];
    }

    $hashGuardado = (string) $usuario['SENHA'];
    $ehHash = str_starts_with($hashGuardado, '$2y$') || str_starts_with($hashGuardado, '$argon');
    $senhaValida = $ehHash
        ? password_verify($senha, $hashGuardado)
        : hash_equals($hashGuardado, $senha); // senhas antigas em texto puro (dados de exemplo)

    if (!$senhaValida) {
        return ['erro' => 'credenciais'];
    }
    if ($usuario['ATIVO'] !== 'ATIVO') {
        return ['erro' => 'inativo'];
    }

    $id = (int) $usuario['ID'];
    try {
        if (!$ehHash || password_needs_rehash($hashGuardado, PASSWORD_DEFAULT)) {
            $novoHash = password_hash($senha, PASSWORD_DEFAULT);
            $up = $con->prepare('UPDATE USUARIOS SET SENHA = ? WHERE ID = ?');
            $up->bind_param('si', $novoHash, $id);
            $up->execute();
            $up->close();
        }
        // usado em "Equipe online" e na tela Empresa
        $up = $con->prepare('UPDATE USUARIOS SET ULTIMO_LOGIN = NOW() WHERE ID = ?');
        $up->bind_param('i', $id);
        $up->execute();
        $up->close();
    } catch (Throwable $e) {
        error_log('[tcc][login] ' . $e->getMessage());
    }

    return ['usuario' => $usuario];
}

/**
 * Cadastra um funcionário a partir de um código de convite.
 * Devolve null quando deu certo, ou o código do erro:
 * campos | codigo | nome | email | email_existe | senha_fraca | senha_diferente | servidor
 */
function cadastrar_por_convite(string $codigo, string $nome, string $email, string $senha, string $confirma): ?string
{
    $codigo = strtoupper(trim($codigo));
    $nome = preg_replace('/\s+/', ' ', trim($nome)) ?? '';
    $email = mb_strtolower(trim($email));

    if ($codigo === '' || $nome === '' || $email === '' || $senha === '') {
        return 'campos';
    }
    if (!preg_match('/^XTEC-[A-Z0-9]{5,10}$/', $codigo)) {
        return 'codigo';
    }
    if (mb_strlen($nome) < 3 || mb_strlen($nome) > 100) {
        return 'nome';
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 255) {
        return 'email';
    }
    if (strlen($senha) < 8 || strlen($senha) > 72 || !preg_match('/[A-Za-z]/', $senha) || !preg_match('/\d/', $senha)) {
        return 'senha_fraca';
    }
    if (!hash_equals($senha, $confirma)) {
        return 'senha_diferente';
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
            return 'codigo';
        }

        $stmt = $con->prepare('SELECT 1 FROM USUARIOS WHERE LOWER(EMAIL) = ? LIMIT 1');
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $existe = $stmt->get_result()->fetch_row();
        $stmt->close();

        if ($existe) {
            $con->rollback();
            return 'email_existe';
        }

        $cargo = in_array($convite['cargo'], CARGOS_CONVITE, true) ? $convite['cargo'] : 'FUNCIONARIO';
        $nivelAcesso = max(1, min(3, (int) $convite['nivel_acesso']));
        $nivel = nivel_do_convite($nivelAcesso);
        $hash = password_hash($senha, PASSWORD_DEFAULT);

        // NIVEL_ACESSO vem do database/migracao_crud.sql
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
        return null;
    } catch (Throwable $e) {
        if (isset($con)) {
            try {
                $con->rollback();
            } catch (Throwable) {
            }
        }
        error_log('[tcc][cadastro] ' . $e->getMessage());
        return 'servidor';
    }
}

/**
 * Gera um código de convite. $permissoes vem de permissoes_da_sessao().
 * Devolve [status HTTP, resposta].
 */
function gerar_convite(string $cargo, int $nivelAcesso, array $permissoes, int $idEmpresa): array
{
    if (!$permissoes['gestao']) {
        return [403, ['sucesso' => false, 'mensagem' => 'Apenas administradores e gerentes podem convidar funcionários.']];
    }
    if (!in_array($cargo, CARGOS_CONVITE, true)) {
        return [422, ['sucesso' => false, 'mensagem' => 'Selecione uma função válida.']];
    }
    if ($nivelAcesso < 1 || $nivelAcesso > 3) {
        return [422, ['sucesso' => false, 'mensagem' => 'Selecione um nível de acesso válido.']];
    }
    // Gerente não pode criar outro gerente nem um acesso total (evita escalar privilégios)
    if (!$permissoes['admin'] && ($cargo === 'Gerente' || $nivelAcesso === 3)) {
        return [403, ['sucesso' => false, 'mensagem' => 'Somente o administrador pode convidar gerentes ou dar acesso total.']];
    }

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
                return [200, ['sucesso' => true, 'codigo' => $codigo, 'validade' => CONVITE_VALIDADE_DIAS]];
            } catch (mysqli_sql_exception $e) {
                if ($e->getCode() !== 1062) { // 1062 = código duplicado: tenta outro
                    throw $e;
                }
            }
        }
        throw new RuntimeException('Não foi possível gerar um código único.');
    } catch (Throwable $e) {
        error_log('[tcc][convite] ' . $e->getMessage());
        return [500, ['sucesso' => false, 'mensagem' => 'Não foi possível gerar o código agora. Tente novamente.']];
    }
}
