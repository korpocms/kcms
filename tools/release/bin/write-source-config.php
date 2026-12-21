<?php

declare(strict_types=1);

/*
 * Prints config/repositories.php for an installation that uses one
 * official repository (ADR 019); install-archive.sh puts it into the
 * interim install zip.
 *
 * Usage: php write-source-config.php --url <repository URL> --repository <name> --root-key <root_key.pub file>
 */

require_once __DIR__.'/../src/IndexSignature.php';

require_once __DIR__.'/../src/SourceConfiguration.php';

use Kcms\Tools\Release\SourceConfiguration;

$options = getopt('', ['url:', 'repository:', 'root-key:'], $restIndex);
$url = $options['url'] ?? null;
$repository = $options['repository'] ?? null;
$rootKeyPath = $options['root-key'] ?? null;

if (!is_string($url) || !is_string($repository) || !is_string($rootKeyPath) || '' === $rootKeyPath || $restIndex !== count($argv ?? [])) {
    fwrite(STDERR, "usage: php write-source-config.php --url <repository URL> --repository <name> --root-key <root_key.pub file>\n");

    exit(2);
}

$rootKey = is_file($rootKeyPath) ? file_get_contents($rootKeyPath) : false;
if (false === $rootKey) {
    fwrite(STDERR, "error: cannot read the root public key: {$rootKeyPath}\n");

    exit(1);
}

try {
    echo new SourceConfiguration($url, $repository, $rootKey)->toPhpFile();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}
