<?php

declare(strict_types=1);

/*
 * Signs a repository index with an Ed25519 secret key (ADR 016).
 *
 * Usage: php sign-index.php --key <secret key file> <index.json>
 * Writes <index.json>.sig with a Base64 detached signature over the raw index bytes.
 */

require_once __DIR__.'/../src/IndexSignature.php';

use Kcms\Tools\Release\IndexSignature;

$options = getopt('', ['key:'], $restIndex);
$keyPath = $options['key'] ?? null;
$positional = array_slice($argv ?? [], $restIndex);

if (!is_string($keyPath) || '' === $keyPath || 1 !== count($positional)) {
    fwrite(STDERR, "usage: php sign-index.php --key <secret key file> <index.json>\n");

    exit(2);
}

$indexPath = $positional[0];
$secretKey = @file_get_contents($keyPath);

if (false === $secretKey) {
    fwrite(STDERR, "error: cannot read secret key: {$keyPath}\n");

    exit(1);
}

$indexBytes = @file_get_contents($indexPath);

if (false === $indexBytes) {
    fwrite(STDERR, "error: cannot read index: {$indexPath}\n");

    exit(1);
}

try {
    $signature = IndexSignature::sign($indexBytes, $secretKey);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
} finally {
    sodium_memzero($secretKey);
}

$signaturePath = $indexPath.'.sig';

if (false === file_put_contents($signaturePath, $signature."\n", LOCK_EX)) {
    fwrite(STDERR, "error: cannot write signature: {$signaturePath}\n");

    exit(1);
}

echo "Wrote {$signaturePath}\n";
