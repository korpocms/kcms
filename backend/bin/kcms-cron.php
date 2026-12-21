<?php

declare(strict_types=1);

// The cron trigger of the scheduled work (ADR 033). It runs due work with
// the same lock and budget as the request triggers:
//
//     php backend/bin/kcms-cron.php [<path to kcms-paths.php>]
//
// Without an argument it reads public/kcms-paths.php next to backend/, as
// in a development checkout. The system settings will show the command
// with the paths file of the installation.

if ('cli' !== PHP_SAPI) {
    // The script refuses to run through the web server.
    http_response_code(404);

    return;
}

require dirname(__DIR__).'/bootstrap.php';

$kcmsPathsFile = $argv[1] ?? dirname(__DIR__, 2).'/public/kcms-paths.php';
$kcmsPaths = is_file($kcmsPathsFile) ? require $kcmsPathsFile : null;
if (!is_array($kcmsPaths) || !is_string($kcmsPaths['code'] ?? null)) {
    fwrite(STDERR, "kcms-cron: {$kcmsPathsFile} is not a paths file.\n");

    exit(2);
}

require $kcmsPaths['code'].'/backend/vendor/autoload.php';

exit(Kcms\App\Composition\Kernel::fromPathsFile($kcmsPaths, dirname($kcmsPathsFile))->runCron());
