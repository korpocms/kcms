<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\PackageManifest;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PackageEntryTest extends TestCase
{
    private const string SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

    public function testFromManifestCopiesTheManifestFields(): void
    {
        $manifest = new PackageManifest('kcms-core', 'core', '1.2.0', ['php' => '>=8.5']);

        $entry = PackageEntry::fromManifest($manifest, 'packages/kcms-core/kcms-core-1.2.0.zip', 1024, self::SHA256);

        self::assertSame([
            'id' => 'kcms-core',
            'type' => 'core',
            'version' => '1.2.0',
            'requires' => ['php' => '>=8.5'],
            'location' => 'packages/kcms-core/kcms-core-1.2.0.zip',
            'size' => 1024,
            'sha256' => self::SHA256,
        ], $entry->toArray());
    }

    public function testFromArrayRoundTrip(): void
    {
        $entry = new PackageEntry('kcms-core', 'core', '1.2.0', [], 'packages/kcms-core/a.zip', 1, self::SHA256);

        self::assertEquals($entry, PackageEntry::fromArray($entry->toArray()));
    }

    public function testProvidedContractsRoundTrip(): void
    {
        $entry = new PackageEntry('kcms-core', 'core', '1.2.0', [], 'packages/kcms-core/a.zip', 1, self::SHA256, ['1.2.0']);

        self::assertSame(['contracts' => ['1.2.0']], $entry->toArray()['provides'] ?? null);
        self::assertEquals($entry, PackageEntry::fromArray($entry->toArray()));
    }

    /**
     * @param array<string, mixed> $override
     */
    #[DataProvider('invalidEntries')]
    public function testFromArrayRejectsInvalidFields(array $override, string $message): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($message);

        PackageEntry::fromArray($override + self::validData());
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidEntries(): iterable
    {
        yield 'uppercase sha256' => [['sha256' => strtoupper(self::SHA256)], 'SHA-256'];

        yield 'short sha256' => [['sha256' => 'abc'], 'SHA-256'];

        yield 'absolute location' => [['location' => '/packages/a.zip'], 'relative path'];

        yield 'dot-dot segment' => [['location' => 'packages/../../a.zip'], '".." segment'];

        yield 'backslash' => [['location' => 'packages\a.zip'], 'relative path'];

        yield 'url' => [['location' => 'https://example.org/a.zip'], 'not a URL'];

        yield 'empty location' => [['location' => ''], 'relative path'];

        yield 'zero size' => [['size' => 0], 'greater than zero'];

        yield 'string size' => [['size' => '10'], '"size" must be an integer'];

        yield 'bad version' => [['version' => '1.2'], 'SemVer'];

        yield 'bad type' => [['type' => 'theme'], 'type'];

        yield 'unknown field' => [['extra' => true], 'unknown fields: extra'];
    }

    public function testFromArrayRejectsMissingFields(): void
    {
        $data = self::validData();
        unset($data['sha256'], $data['requires']);

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('missing: requires, sha256');

        PackageEntry::fromArray($data);
    }

    /**
     * @return array<string, mixed>
     */
    private static function validData(): array
    {
        return [
            'id' => 'kcms-core',
            'type' => 'core',
            'version' => '1.2.0',
            'requires' => ['php' => '>=8.5'],
            'location' => 'packages/kcms-core/kcms-core-1.2.0.zip',
            'size' => 1024,
            'sha256' => self::SHA256,
        ];
    }
}
