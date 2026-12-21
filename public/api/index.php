<?php

declare(strict_types=1);
use Kcms\App\Composition\Kernel;

require dirname(__DIR__, 2).'/backend/bootstrap.php';

// The paths file names the active code release and the data directory
// (ADR 019). It is written by the installer, switched by updates, and in
// development by docker/php/dev-entrypoint.sh.
$kcmsPaths = is_file(dirname(__DIR__).'/kcms-paths.php') ? require dirname(__DIR__).'/kcms-paths.php' : null;
if (!is_array($kcmsPaths) || !is_string($kcmsPaths['code'] ?? null)) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Service unavailable: this installation has no paths file.\n";

    return;
}

require $kcmsPaths['code'].'/backend/vendor/autoload.php';

Kernel::fromPathsFile($kcmsPaths, dirname(__DIR__))->handleApi();
