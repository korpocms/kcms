<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Content;

use Kcms\App\Composition\Kernel;
use Kcms\App\Presentation\TransferLimit;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\App\Presentation\Fixtures\StubContentEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Psr\Log\NullLogger;

/**
 * The content entry /content/ through the kernel against the database
 * (ADR 041), with a stub entry under the prefix "stub" that delivers a
 * file. The test removes the rows it creates, so the development data
 * survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContentDeliveryTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string BYTES = "%PDF-1.7\nProtokoll des Conventes\n";

    private TemporaryDirectory $data;

    private string $dataDirectory;

    private string $file;

    private string $token = '';

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<null|Principal> */
    private array $principals = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->setAsideAccessRows();
        $this->data = new TemporaryDirectory();
        $this->dataDirectory = $this->data->path;
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        $this->file = $this->dataDirectory.'/protokoll.pdf';
        file_put_contents($this->file, self::BYTES);
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/access.login',
            ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'],
            json_encode(['email' => self::EMAIL, 'password' => self::PASSWORD], JSON_THROW_ON_ERROR),
            remoteAddress: '192.0.2.10',
        ));
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
        self::assertNotSame('', $this->token);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        $this->data->remove();
        parent::tearDown();
    }

    public function testGetDeliversTheEntrysFile(): void
    {
        $response = $this->content('GET', '/content/stub/f-1/Protokoll%20WS.pdf');

        self::assertSame(200, $response->status);
        self::assertSame('application/pdf', $response->header('Content-Type'));
        self::assertSame('nosniff', $response->header('X-Content-Type-Options'));
        self::assertSame('private', $response->header('Cache-Control'));
        self::assertSame((string) strlen(self::BYTES), $response->header('Content-Length'));
        self::assertSame(self::BYTES, self::sent($response));
    }

    public function testHeadAnswersWithoutBody(): void
    {
        $response = $this->content('HEAD', '/content/stub/f-1/Protokoll.pdf');

        self::assertSame(200, $response->status);
        self::assertSame((string) strlen(self::BYTES), $response->header('Content-Length'));
        self::assertSame('', self::sent($response));
    }

    public function testAnUnknownPrefixIsNotFound(): void
    {
        self::assertSame(404, $this->content('GET', '/content/media/m-1/logo.png')->status);
        self::assertSame(404, $this->content('GET', '/content/stub/../x')->status);
        self::assertSame([], $this->principals, 'No entry is asked.');
    }

    public function testOtherMethodsAreNotAllowed(): void
    {
        $response = $this->content('POST', '/content/stub/f-1/Protokoll.pdf');

        self::assertSame(405, $response->status);
        self::assertSame('GET, HEAD', $response->header('Allow'));
        self::assertSame([], $this->principals);
    }

    public function testThePrincipalOfTheSessionReachesTheEntry(): void
    {
        self::assertSame(200, $this->content('GET', '/content/stub/f-1/Protokoll.pdf', $this->token)->status);
        self::assertSame(200, $this->content('GET', '/content/stub/f-1/Protokoll.pdf')->status, 'Anonymous callers reach the entry, whose facade decides.');

        self::assertCount(2, $this->principals);
        self::assertNotNull($this->principals[0]);
        self::assertFalse($this->principals[0]->isAnonymous());
        self::assertNotNull($this->principals[1]);
        self::assertTrue($this->principals[1]->isAnonymous());
    }

    public function testAPrefixRegisteredTwiceFailsBeforeAnythingIsDelivered(): void
    {
        $kernel = $this->kernel();
        $first = new StubContentEntry();
        $second = new StubContentEntry();

        try {
            $kernel->respondToContent(new Request('GET', '/content/stub/x', ['host' => 'kcms.test']), [$first, $second]);
            self::fail('A prefix registered twice must fail.');
        } catch (Unrecoverable $error) {
            self::assertStringContainsString('"stub" is registered twice', $error->getMessage());
        }
        self::assertSame([[], []], [$first->rests, $second->rests]);
    }

    public function testTheThirdLargeFileWaitsUntilADownloadEnds(): void
    {
        $this->enlargeFile();
        $during = [];
        $send = function (Response $first) use (&$during): void {
            self::assertSame(200, $first->status);
            $second = $this->contentOf('files', 'GET');
            self::assertSame(200, $second->status, 'Without a worker limit, two large files are sent at once.');
            $during = [
                'third' => $this->contentOf('files', 'GET'),
                'head' => $this->contentOf('files', 'HEAD'),
                'range' => $this->contentOf('files', 'GET', ['range' => 'bytes=0-1023']),
                'photo' => $this->contentOf('photos', 'GET'),
            ];
        };

        $this->kernel()->serveContent(new Request('GET', '/content/files/f-1/Film.mp4', ['host' => 'kcms.test']), $send, [$this->entry('files')]);

        self::assertSame(['third' => 503, 'head' => 200, 'range' => 206, 'photo' => 200], array_map(static fn (Response $response): int => $response->status, $during));
        $third = $during['third'];
        self::assertSame('5', $third->header('Retry-After'));
        self::assertSame('no-store', $third->header('Cache-Control'));
        self::assertSame('text/html; charset=utf-8', $third->header('Content-Type'));
        self::assertSame(200, $this->contentOf('files', 'GET')->status, 'The first request has freed its slot; the second still holds one.');
        self::assertSame(503, $this->contentOf('files', 'GET')->status);
    }

    public function testTheWorkerLimitSetsHowManyLargeFilesAreSentAtOnce(): void
    {
        $this->enlargeFile();
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('performance', ['workerLimit' => 2]));

        self::assertSame(200, $this->contentOf('files', 'GET')->status);
        self::assertSame(503, $this->contentOf('files', 'GET')->status);
    }

    private function enlargeFile(): void
    {
        file_put_contents($this->file, str_repeat('x', TransferLimit::FREE_BYTES + 1));
    }

    /**
     * The response of an entry with the prefix. It is not sent, so its
     * kernel holds the transfer slot until the test ends.
     *
     * @param array<string, string> $headers
     */
    private function contentOf(string $prefix, string $method, array $headers = []): Response
    {
        return $this->kernel()->respondToContent(
            new Request($method, '/content/'.$prefix.'/f-1/Film.mp4', ['host' => 'kcms.test', ...$headers]),
            [$this->entry($prefix)],
        );
    }

    private function entry(string $prefix): StubContentEntry
    {
        return new StubContentEntry($prefix, fn (string $rest, Request $request): Response => Response::file($this->file, 'video/mp4', 'Film.mp4', FileDisposition::Attachment, 'f-1', $request));
    }

    private function content(string $method, string $path, ?string $token = null): Response
    {
        $kernel = $this->kernel();
        $headers = ['host' => 'kcms.test'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $entry = new StubContentEntry('stub', function (string $rest, Request $request) use ($kernel): Response {
            $this->principals[] = $kernel->security()->principal();

            return Response::file($this->file, 'application/pdf', basename(rawurldecode($rest)), FileDisposition::Inline, 'f-1', $request);
        });

        return $kernel->respondToContent(new Request($method, $path, $headers), [$entry]);
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;

        return $kernel;
    }

    /**
     * What sending the response writes, as the kernel sends it.
     */
    private static function sent(Response $response): string
    {
        $output = '';
        ob_start(static function (string $chunk) use (&$output): string {
            $output .= $chunk;

            return '';
        });

        try {
            $response->send();
        } finally {
            ob_end_flush();
        }

        return $output;
    }
}
