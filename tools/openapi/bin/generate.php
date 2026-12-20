<?php

declare(strict_types=1);

/*
 * Generates the PHP permission and error code enums, models, and request
 * hydrators and the TypeScript permission constants of every feature from
 * the bundled spec (ADR 029). Run npm run api:bundle first, or use
 * npm run api:generate, which runs every step.
 *
 * Usage: php generate.php [--check]
 * --check regenerates in memory and fails if the committed files differ.
 */

require_once __DIR__.'/../../../backend/vendor/autoload.php';

use Kcms\Tools\OpenApi\GenerationFailed;
use Kcms\Tools\OpenApi\Generator;
use Kcms\Tools\OpenApi\Layout;
use Kcms\Tools\OpenApi\OutputSync;

$arguments = array_slice($argv ?? [], 1);
if ([] !== array_diff($arguments, ['--check'])) {
    fwrite(STDERR, "usage: php generate.php [--check]\n");

    exit(2);
}
$check = in_array('--check', $arguments, true);

try {
    $layout = Layout::forRepository(dirname(__DIR__, 3));
    $output = (new Generator($layout))->generate();
    $sync = new OutputSync($layout);
    $lines = $check ? $sync->check($output) : $sync->write($output);
} catch (GenerationFailed $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}

foreach ($lines as $line) {
    fwrite($check ? STDERR : STDOUT, $line."\n");
}
if ($check && [] !== $lines) {
    fwrite(STDERR, "error: generated code is not current; run npm run api:generate and commit the result (ARCH-18).\n");

    exit(1);
}
fwrite(STDOUT, $check ? "Generated code is current.\n" : sprintf("%d generated files are current.\n", count($output->files)));
