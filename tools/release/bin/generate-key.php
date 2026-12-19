<?php

declare(strict_types=1);

/*
 * Generates an Ed25519 signing key pair for a repository index (ADR 016).
 *
 * Usage: php generate-key.php --out-dir <dir>
 * Writes <dir>/signing_key (secret, mode 0600) and <dir>/signing_key.pub.
 */

require_once __DIR__.'/../src/IndexSignature.php';

use Kcms\Tools\Release\IndexSignature;

$options = getopt('', ['out-dir:'], $restIndex);
$outDir = $options['out-dir'] ?? null;

if (!is_string($outDir) || '' === $outDir || $restIndex !== count($argv ?? [])) {
    fwrite(STDERR, "usage: php generate-key.php --out-dir <dir>\n");

    exit(2);
}

$secretPath = rtrim($outDir, '/').'/signing_key';
$publicPath = $secretPath.'.pub';

if (!is_dir($outDir)) {
    fwrite(STDERR, "error: output directory does not exist: {$outDir}\n");

    exit(1);
}

foreach ([$secretPath, $publicPath] as $path) {
    if (file_exists($path)) {
        fwrite(STDERR, "error: refusing to overwrite existing file: {$path}\n");

        exit(1);
    }
}

$keyPair = IndexSignature::generateKeyPair();

// Create the secret key file with restrictive permissions before writing to it.
$previousUmask = umask(0o077);
$handle = fopen($secretPath, 'x');
umask($previousUmask);

if (false === $handle || !chmod($secretPath, 0o600) || false === fwrite($handle, $keyPair['secret']."\n") || !fclose($handle)) {
    fwrite(STDERR, "error: cannot write secret key: {$secretPath}\n");

    exit(1);
}

if (false === file_put_contents($publicPath, $keyPair['public']."\n", LOCK_EX)) {
    fwrite(STDERR, "error: cannot write public key: {$publicPath}\n");

    exit(1);
}

echo "Wrote {$secretPath}\nWrote {$publicPath}\n";
