<?php

declare(strict_types=1);

use PhpCsFixer\Config;
use PhpCsFixer\Finder;

$finder = Finder::create()
    ->files()
    ->name('*.php')
    ->in(__DIR__ . '/../public')
    ->in(__DIR__ . '/src')
    ->in(__DIR__ . '/migrations')
    ->in(__DIR__ . '/tests')
    ->in(__DIR__ . '/../tools')
    ->in(__DIR__ . '/../packages/plugin-api-php/src')
    ->in(__DIR__ . '/../plugins')
    ->append([__DIR__ . '/bootstrap.php']);

return (new Config())
    ->setRiskyAllowed(false)
    ->setRules([
        '@PhpCsFixer' => true,
    ])
    ->setFinder($finder)
    ->setCacheFile(__DIR__ . '/var/php-cs-fixer.cache');
