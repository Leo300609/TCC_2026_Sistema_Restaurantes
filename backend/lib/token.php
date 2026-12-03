<?php
declare(strict_types=1);

/**
 * Token de acesso do aplicativo (substitui o cookie de sessão do site).
 *
 * Formato: base64url(dados).base64url(assinatura HMAC-SHA256)
 * A chave secreta fica em backend/config/app_segredo.php, criado sozinho no
 * primeiro uso e fora do Git (.gitignore). Apagar esse arquivo desloga todos os aparelhos.
 */

const TOKEN_VALIDADE_DIAS = 7;

function token_segredo(): string
{
    $arquivo = __DIR__ . '/../config/app_segredo.php';
    if (!is_file($arquivo)) {
        $segredo = bin2hex(random_bytes(32));
        file_put_contents($arquivo, "<?php\n// Gerado automaticamente. Não envie para o Git.\nreturn '" . $segredo . "';\n", LOCK_EX);
    }
    $segredo = require $arquivo;
    if (!is_string($segredo) || strlen($segredo) < 32) {
        throw new RuntimeException('Chave do app inválida em backend/config/app_segredo.php');
    }
    return $segredo;
}

function b64url(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64url_ler(string $s): string
{
    return (string) base64_decode(strtr($s, '-_', '+/'), true);
}

function token_criar(int $usuarioId): string
{
    $dados = b64url(json_encode(['uid' => $usuarioId, 'exp' => time() + TOKEN_VALIDADE_DIAS * 86400]));
    return $dados . '.' . b64url(hash_hmac('sha256', $dados, token_segredo(), true));
}

/** Devolve o ID do usuário, ou null se o token for inválido ou estiver vencido. */
function token_validar(string $token): ?int
{
    $partes = explode('.', trim($token));
    if (count($partes) !== 2) {
        return null;
    }
    [$dados, $assinatura] = $partes;
    $esperada = b64url(hash_hmac('sha256', $dados, token_segredo(), true));
    if (!hash_equals($esperada, $assinatura)) {
        return null;
    }
    $conteudo = json_decode(b64url_ler($dados), true);
    if (!is_array($conteudo) || (int) ($conteudo['exp'] ?? 0) < time() || (int) ($conteudo['uid'] ?? 0) <= 0) {
        return null;
    }
    return (int) $conteudo['uid'];
}
