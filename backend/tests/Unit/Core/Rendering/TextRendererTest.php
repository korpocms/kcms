<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Rendering;

use Kcms\Core\Rendering\Internal\RenderTemplateFailure;
use Kcms\Core\Rendering\PublicApi\RenderFailure;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Tests\Unit\Core\Rendering\Fixtures\GreetingState;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class TextRendererTest extends TestCase
{
    private const string ROOT = __DIR__.'/Fixtures/templates';

    private TemporaryDirectory $cache;

    /** @var list<array{message: string, context: array<mixed>}> */
    private array $logged = [];

    protected function setUp(): void
    {
        $this->cache = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->cache->remove();
    }

    public function testTheStatesPublicPropertiesAreRenderedWithoutEscaping(): void
    {
        $text = $this->renderer()->render('greeting.latte', new GreetingState('<Anna & "Ben">', 'a < b && c > d'));

        self::assertSame("Hallo <Anna & \"Ben\">,\nHinweis: a < b && c > d\nViele Grüße\n", $text);
    }

    public function testOptionalValuesMayBeAbsent(): void
    {
        $text = $this->renderer()->render('greeting.latte', new GreetingState('Anna', null));

        self::assertSame("Hallo Anna,\nViele Grüße\n", $text);
    }

    public function testAnAbsolutePathInsideTheRootIsAccepted(): void
    {
        $text = $this->renderer()->render(self::ROOT.'/../templates/./greeting.latte', new GreetingState('Anna', null));

        self::assertIsString($text);
        self::assertStringStartsWith('Hallo Anna,', $text);
    }

    public function testPrivatePropertiesAreNotPassedToTheTemplate(): void
    {
        $text = $this->renderer()->render('private.latte', new GreetingState('Anna', null));

        self::assertSame("absent\n", $text);
    }

    #[DataProvider('pathsOutsideTheRoot')]
    public function testAPathOutsideTheRootIsABug(string $path): void
    {
        $this->expectException(Unrecoverable::class);

        (void) $this->renderer()->render($path, new GreetingState('Anna', null));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function pathsOutsideTheRoot(): iterable
    {
        yield 'relative traversal' => ['../outside.latte'];

        yield 'nested traversal' => ['sub/../../outside.latte'];

        yield 'absolute path outside' => [__DIR__.'/Fixtures/outside.latte'];

        yield 'absolute traversal' => [self::ROOT.'/../outside.latte'];

        yield 'sibling with the root as prefix' => [self::ROOT.'-other/greeting.latte'];

        yield 'the root itself' => ['.'];

        yield 'empty' => [''];

        yield 'NUL byte' => ["greeting.latte\0.txt"];
    }

    public function testTemplatesCompileIntoTheCacheDirectory(): void
    {
        // A template of its own: a template class already loaded by an
        // earlier test in this process is not compiled again.
        self::assertIsString($this->renderer()->render('cached.latte', new GreetingState('Anna', null)));

        $compiled = glob($this->cache->path.'/*.php') ?: [];
        self::assertCount(1, $compiled);
        self::assertStringStartsWith('cached.latte--', basename($compiled[0]));
    }

    public function testAnInvalidTemplateIsLoggedAndReportedWithoutEngineExceptions(): void
    {
        self::assertSame(RenderFailure::TemplateInvalid, $this->renderer()->render('broken.latte', new GreetingState('Anna', null)));

        self::assertCount(1, $this->logged);
        self::assertSame('Template rendering failed', $this->logged[0]['message']);
        self::assertSame('broken.latte', $this->logged[0]['context']['template'] ?? null);
        self::assertSame(RenderTemplateFailure::TemplateInvalid, $this->logged[0]['context']['failure'] ?? null);
    }

    public function testATemplateThatDoesNotExistFails(): void
    {
        self::assertSame(RenderFailure::TemplateMissing, $this->renderer()->render('missing.latte', new GreetingState('Anna', null)));
    }

    public function testTheCacheDirectoryIsCreatedWithItsParents(): void
    {
        $renderer = new TextRenderer($this->cache->path.'/cache/latte', self::ROOT, $this->logger());

        self::assertIsString($renderer->render('nested.latte', new GreetingState('Anna', null)));
        self::assertDirectoryExists($this->cache->path.'/cache/latte');
    }

    public function testAnUnwritableCacheFails(): void
    {
        // A file where the cache directory should be created.
        mkdir($this->cache->path);
        $file = $this->cache->path.'/file';
        file_put_contents($file, '');

        $renderer = new TextRenderer($file.'/latte', self::ROOT, $this->logger());

        // A template of its own, which no earlier test has loaded.
        self::assertSame(RenderFailure::FileAccessFailed, $renderer->render('uncachable.latte', new GreetingState('Anna', null)));
    }

    public function testTheTemplateRootMustBeAbsolute(): void
    {
        $this->expectException(Unrecoverable::class);

        new TextRenderer($this->cache->path, 'templates', $this->logger());
    }

    private function renderer(): TextRenderer
    {
        return new TextRenderer($this->cache->path, self::ROOT, $this->logger());
    }

    private function logger(): AbstractLogger
    {
        $logged = &$this->logged;

        return new class($logged) extends AbstractLogger {
            /**
             * @param list<array{message: string, context: array<mixed>}> $logged
             */
            public function __construct(private array &$logged) {}

            /**
             * @param array<mixed> $context
             */
            public function log(mixed $level, string|\Stringable $message, array $context = []): void
            {
                $this->logged[] = ['message' => (string) $message, 'context' => $context];
            }
        };
    }
}
