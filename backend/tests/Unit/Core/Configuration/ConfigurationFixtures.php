<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use PHPUnit\Framework\Assert;

/**
 * Configuration value objects that tests build from values known to be
 * valid. A rejected value fails the test.
 */
final class ConfigurationFixtures
{
    private function __construct() {}

    public static function paths(string $codeDirectory, string $dataDirectory, string $releaseId): InstallationPaths
    {
        $paths = InstallationPaths::parse($codeDirectory, $dataDirectory, $releaseId);
        Assert::assertInstanceOf(InstallationPaths::class, $paths);

        return $paths;
    }

    public static function database(string $host, int $port, string $name, string $user, string $password): DatabaseSettings
    {
        $settings = DatabaseSettings::parse($host, $port, $name, $user, $password);
        Assert::assertInstanceOf(DatabaseSettings::class, $settings);

        return $settings;
    }
}
