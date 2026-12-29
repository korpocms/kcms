<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Presentation\Content;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Presentation\Content\AssociationContentEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The favicon below /content/association/, from the address to the
 * response, for an anonymous caller.
 *
 * @internal
 *
 * @coversNothing
 */
final class AssociationContentEntryTest extends TestCase
{
    private const string BYTES = "\x89PNG\r\n\x1a\nfavicon";

    private TemporaryDirectory $storage;

    protected function setUp(): void
    {
        $this->storage = new TemporaryDirectory();
        mkdir($this->storage->path);
    }

    protected function tearDown(): void
    {
        $this->storage->remove();
    }

    public function testTheEntryAnswersBelowAssociation(): void
    {
        self::assertSame('association', $this->entry()->prefix());
    }

    public function testTheFaviconIsDeliveredForRevalidation(): void
    {
        $this->store(self::BYTES);

        $response = $this->respond('favicon');

        self::assertSame(200, $response->status);
        self::assertSame('image/png', $response->header('Content-Type'));
        self::assertSame('no-cache', $response->header('Cache-Control'));
        self::assertSame('"'.hash('sha256', self::BYTES).'"', $response->header('ETag'));
        self::assertStringStartsWith('inline', $response->header('Content-Disposition') ?? '');
        self::assertSame($this->storage->path.'/favicon.png', $response->file?->path);
    }

    public function testAnUnchangedFaviconIsNotSentAgain(): void
    {
        $this->store(self::BYTES);
        $etag = $this->respond('favicon')->header('ETag') ?? '';

        $unchanged = $this->respond('favicon', ['if-none-match' => $etag]);
        self::assertSame(304, $unchanged->status);
        self::assertSame('no-cache', $unchanged->header('Cache-Control'));

        $this->store(self::BYTES.' changed');
        self::assertSame(200, $this->respond('favicon', ['if-none-match' => $etag])->status);
    }

    public function testWithoutAFaviconNothingIsFound(): void
    {
        self::assertSame(404, $this->respond('favicon')->status);
    }

    #[DataProvider('otherAddresses')]
    public function testNothingElseIsFound(string $rest): void
    {
        $this->store(self::BYTES);

        self::assertSame(404, $this->respond($rest)->status);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function otherAddresses(): iterable
    {
        yield 'the file name' => ['favicon.png'];

        yield 'a further segment' => ['favicon/favicon.png'];

        yield 'another name' => ['logo'];
    }

    private function store(string $bytes): void
    {
        file_put_contents($this->storage->path.'/favicon.png', $bytes);
    }

    /**
     * @param array<string, string> $headers
     */
    private function respond(string $rest, array $headers = []): Response
    {
        return $this->entry()->respond($rest, new Request('GET', '/content/association/'.$rest, $headers));
    }

    private function entry(): AssociationContentEntry
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', '/nonexistent/kcms-data', '1.0.0');

        return new AssociationContentEntry(new AssociationFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory())),
            new FrozenClock(),
            new Security(new NullLogger()),
            new NullLogger(),
            $this->storage->path,
        ));
    }
}
