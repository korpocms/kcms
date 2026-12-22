<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Internal\MediaTypes;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The media type of an upload comes from its content, and only types
 * that cannot run scripts are shown in the browser (ADR 040, ADR 041).
 *
 * @internal
 *
 * @coversNothing
 */
final class MediaTypesTest extends TestCase
{
    private string $file = '';

    protected function tearDown(): void
    {
        if ('' !== $this->file) {
            @unlink($this->file);
        }
    }

    #[DataProvider('contents')]
    public function testTheTypeComesFromTheContent(string $bytes, string $expected): void
    {
        self::assertSame($expected, MediaTypes::detect($this->fileWith($bytes)));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function contents(): iterable
    {
        yield 'PDF' => ["%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", 'application/pdf'];

        yield 'PNG' => [(string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', true), 'image/png'];

        yield 'GIF' => ["GIF89a\x01\x00\x01\x00\x00\x00\x00;", 'image/gif'];

        yield 'HTML' => ["<!DOCTYPE html><html><script>alert(1)</script></html>\n", 'text/html'];

        yield 'text' => ["Protokoll des Conventes\n", 'text/plain'];
    }

    public function testAnEmptyFileHasAType(): void
    {
        self::assertMatchesRegularExpression('~^[a-z]+/[a-z0-9.+-]+$~', MediaTypes::detect($this->fileWith('')));
    }

    public function testOnlyPdfAndCommonImagesAreShownInline(): void
    {
        foreach (['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'] as $inline) {
            self::assertTrue(MediaTypes::isInline($inline), $inline);
        }
        foreach (['image/svg+xml', 'text/html', 'text/plain', 'application/xhtml+xml', 'application/javascript', 'application/octet-stream', 'video/mp4'] as $attachment) {
            self::assertFalse(MediaTypes::isInline($attachment), $attachment);
        }
    }

    private function fileWith(string $bytes): string
    {
        $this->file = (string) tempnam(sys_get_temp_dir(), 'kcms-media-');
        file_put_contents($this->file, $bytes);

        return $this->file;
    }
}
