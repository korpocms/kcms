<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Photos;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * The albums of events through the kernel against the database: the API
 * that the app calls, uploads as multipart requests, and the delivery of
 * the photos below /content/photos/ (PRD 013, ADR 048). The images are
 * drawn by the test. Every API response is checked against the bundled
 * spec. The test removes the rows and files it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class PhotosApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string OFFIZIELL = '0b11a700-0000-4000-8000-000000000002';

    /** A marker in the metadata of an uploaded JPEG, which must not survive. */
    private const string SECRET = 'GPS 52.5200 13.4050 KCMS-SECRET';

    private string $dataDirectory;

    private string $token = '';

    /** @var list<string> */
    private array $events = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        if (!function_exists('imagecreatetruecolor')) {
            self::markTestSkipped('The photos need gd, which this PHP lacks.');
        }
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-photos-api-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->events as $id) {
            $connection->executeStatement('DELETE FROM photos_photo WHERE event_ref = ?', [$id]);
            $connection->executeStatement('DELETE FROM events_event WHERE id = ?', [$id]);
        }
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        if (is_dir($this->dataDirectory)) {
            $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($this->dataDirectory, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($entries as $entry) {
                self::assertInstanceOf(\SplFileInfo::class, $entry);
                $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
            }
            rmdir($this->dataDirectory);
        }
        parent::tearDown();
    }

    public function testAnUploadedPhotoIsStoredInThreeSizesWithoutMetadata(): void
    {
        $event = $this->createEvent('Stiftungsfest');

        $photo = self::body($this->upload($event, 'IMG_2041.jpg', self::jpegWithMetadata(3600, 2400), '2189-01-16T21:04:05.000Z'));
        self::assertIsString($photo['id']);
        self::assertSame([false, 'IMG_2041.jpg', 3000, 2000, 'Admin', true, true, '2189-01-16T21:04:05Z'], [$photo['isPublic'], $photo['originalName'], $photo['width'], $photo['height'], $photo['uploadedBy'], $photo['isOwn'], $photo['canDelete'], $photo['takenAt']]);

        foreach (['original' => [3000, 2000], 'large' => [1600, 1067], 'thumb' => [480, 320]] as $size => $dimensions) {
            $content = $this->content('/content/photos/'.$photo['id'].'/'.$size.'/IMG_2041.jpg', '', $this->token);
            self::assertSame(200, $content->status, $size);
            self::assertSame('image/jpeg', $content->header('Content-Type'));
            self::assertStringStartsWith('inline', $content->header('Content-Disposition') ?? '');
            self::assertNotNull($content->file);
            $bytes = (string) file_get_contents($content->file->path);
            self::assertStringNotContainsString(self::SECRET, $bytes, 'No metadata survives.');
            $info = getimagesizefromstring($bytes);
            self::assertIsArray($info);
            self::assertSame($dimensions, [$info[0], $info[1]], $size);
        }
        self::assertStringStartsWith('attachment', $this->content('/content/photos/'.$photo['id'].'/original/IMG_2041.jpg', 'download', $this->token)->header('Content-Disposition') ?? '');
    }

    public function testAlbumsListOnlyEventsWithPhotos(): void
    {
        $empty = $this->createEvent('Stammtisch');
        $kneipe = $this->createEvent('Weihnachtskneipe');
        $first = self::body($this->upload($kneipe, 'b.png', self::png(800, 600), '2189-01-16T22:00:00Z'));
        $second = self::body($this->upload($kneipe, 'a.png', self::png(600, 800), '2189-01-16T20:00:00Z'));
        $this->upload($kneipe, 'c.png', self::png(10, 10), null);
        // A fourth photo, taken later, shows the list keeps only three previews.
        $fourth = self::body($this->upload($kneipe, 'd.png', self::png(10, 10), '2189-01-17T10:00:00Z'));

        $list = self::body($this->call('v1/photos.albums.list', ['from' => null, 'to' => null], $this->token));
        self::assertTrue($list['canUpload']);
        $albums = $list['albums'];
        self::assertIsArray($albums);
        $mine = array_values(array_filter($albums, fn (mixed $album): bool => is_array($album) && in_array($album['eventId'] ?? null, $this->events, true)));
        self::assertSame([[$kneipe, 'Weihnachtskneipe', '2189-01-16', 4, [$second['id'], $first['id'], $fourth['id']]]], array_map(static fn (array $album): array => [$album['eventId'], $album['title'], $album['firstDay'], $album['photoCount'], $album['previewPhotoIds']], $mine));
        $withoutPhotos = $list['eventsWithoutPhotos'];
        self::assertIsArray($withoutPhotos);
        self::assertSame([true, false], [in_array($empty, array_column($withoutPhotos, 'eventId'), true), in_array($kneipe, array_column($withoutPhotos, 'eventId'), true)], 'An uploader sees the events without photos.');

        $inRange = function (?string $from, ?string $to) use ($kneipe): bool {
            $albums = self::body($this->call('v1/photos.albums.list', ['from' => $from, 'to' => $to], $this->token))['albums'];
            self::assertIsArray($albums);

            return in_array($kneipe, array_column($albums, 'eventId'), true);
        };
        self::assertSame([true, false, true], [$inRange('2189-01-16', '2189-01-17'), $inRange('2189-01-17', null), $inRange(null, '2189-01-17')], 'From the first day on, before the day after.');
        self::assertSame(400, $this->call('v1/photos.albums.list', ['from' => '2189-13-01', 'to' => null], $this->token)->status);

        $album = self::body($this->call('v1/photos.album.get', ['eventId' => $kneipe], $this->token));
        $photos = $album['photos'];
        self::assertIsArray($photos);
        self::assertSame([$second['id'], $first['id']], array_slice(array_column($photos, 'id'), 0, 2), 'By the time taken, photos without one last.');
        self::assertSame([true, true], [$album['canUpload'], $album['canChangeVisibility']]);
        self::assertSame([], self::body($this->call('v1/photos.album.get', ['eventId' => $empty], $this->token))['photos']);

        $choices = self::body($this->call('v1/photos.eventChoices.list', [], $this->token))['events'];
        self::assertIsArray($choices);
        $counts = array_column($choices, 'photoCount', 'eventId');
        self::assertSame([0, 3], [$counts[$empty] ?? null, $counts[$kneipe] ?? null]);
    }

    public function testPhotosAreMadePublicAndDeleted(): void
    {
        $event = $this->createEvent('Sommerfest');
        $a = self::body($this->upload($event, 'a.jpg', self::jpegWithMetadata(100, 80), null));
        $b = self::body($this->upload($event, 'b.jpg', self::jpegWithMetadata(100, 80), null));
        self::assertIsString($a['id']);
        self::assertIsString($b['id']);

        $public = self::body($this->call('v1/photos.visibility.set', ['eventId' => $event, 'photoIds' => [$a['id']], 'isPublic' => true], $this->token));
        $photos = $public['photos'];
        self::assertIsArray($photos);
        self::assertSame([$a['id'] => true, $b['id'] => false], array_column($photos, 'isPublic', 'id'));

        $twice = $this->call('v1/photos.visibility.set', ['eventId' => $event, 'photoIds' => [$a['id'], $a['id']], 'isPublic' => false], $this->token);
        self::assertSame([422, 2], [$twice->status, self::body($twice)['code'] ?? null]);

        $remaining = self::body($this->call('v1/photos.delete', ['eventId' => $event, 'photoIds' => [$a['id']]], $this->token))['photos'];
        self::assertIsArray($remaining);
        self::assertSame([$b['id']], array_column($remaining, 'id'));
        self::assertSame(404, $this->content('/content/photos/'.$a['id'].'/thumb/a.jpg', '', $this->token)->status);
        self::assertSame(200, $this->content('/content/photos/'.$b['id'].'/thumb/b.jpg', '', $this->token)->status);
    }

    public function testAPhotoOfSomeoneElseIsNotOwn(): void
    {
        $event = $this->createEvent('Stiftungsfest');
        $mine = self::body($this->upload($event, 'mine.jpg', self::jpegWithMetadata(100, 80), null));
        $theirs = self::body($this->upload($event, 'theirs.jpg', self::jpegWithMetadata(100, 80), null));
        self::assertIsString($mine['id']);
        self::assertIsString($theirs['id']);
        $this->persistence->connection()->executeStatement('UPDATE photos_photo SET uploaded_by = ? WHERE id = ?', ['5a3e0000-0000-4000-8fff-000000000001', $theirs['id']]);

        $photos = self::body($this->call('v1/photos.album.get', ['eventId' => $event], $this->token))['photos'];
        self::assertIsArray($photos);
        self::assertSame([$mine['id'] => true, $theirs['id'] => false], array_column($photos, 'isOwn', 'id'));
        self::assertSame([$mine['id'] => true, $theirs['id'] => true], array_column($photos, 'canDelete', 'id'));
    }

    public function testSelectedPhotosAreDownloadedAsOneArchive(): void
    {
        $event = $this->createEvent('Maibowle');
        $first = self::body($this->upload($event, 'a.jpg', self::png(40, 30), '2189-01-16T20:00:00Z'));
        $second = self::body($this->upload($event, 'a.jpg', self::png(30, 40), '2189-01-16T21:00:00Z'));
        self::assertIsString($first['id']);
        self::assertIsString($second['id']);
        $path = '/content/photos/album/'.$event.'/Maibowle.zip';

        $archive = $this->content($path, 'photos='.$first['id'].','.$second['id'], $this->token);
        self::assertSame(200, $archive->status);
        self::assertSame('application/zip', $archive->header('Content-Type'));
        self::assertStringStartsWith('attachment', $archive->header('Content-Disposition') ?? '');
        self::assertNotNull($archive->file);
        $zip = new \ZipArchive();
        self::assertTrue($zip->open($archive->file->path));
        $names = [];
        for ($index = 0; $index < $zip->numFiles; ++$index) {
            $names[] = $zip->getNameIndex($index);
        }
        $zip->close();
        self::assertSame(['a.jpg', 'a (2).jpg'], $names);

        self::assertSame(404, $this->content($path, 'photos=00000000-0000-4000-8000-0000000f0f0f', $this->token)->status);
        self::assertSame(400, $this->content($path, 'photos=', $this->token)->status);
        self::assertSame(401, $this->content($path, 'photos='.$first['id'])->status);
    }

    public function testRefusalsCarryTheirCode(): void
    {
        $event = $this->createEvent('Antrittskneipe');
        $unknownEvent = '00000000-0000-4000-8000-0000000e0e0e';

        $text = $this->upload($event, 'notiz.jpg', "Das ist kein Bild.\n", null);
        self::assertSame([422, 3], [$text->status, self::body($text)['code'] ?? null]);
        $huge = $this->upload($event, 'panorama.png', self::png(4100, 20), null);
        self::assertSame([422, 4], [$huge->status, self::body($huge)['code'] ?? null]);
        $unknown = $this->upload($unknownEvent, 'a.png', self::png(10, 10), null);
        self::assertSame([422, 1], [$unknown->status, self::body($unknown)['code'] ?? null]);
        $album = $this->call('v1/photos.album.get', ['eventId' => $unknownEvent], $this->token);
        self::assertSame([422, 1], [$album->status, self::body($album)['code'] ?? null]);
        $photo = $this->call('v1/photos.delete', ['eventId' => $event, 'photoIds' => ['00000000-0000-4000-8000-0000000f0f0f']], $this->token);
        self::assertSame([422, 2], [$photo->status, self::body($photo)['code'] ?? null]);

        self::assertSame(401, $this->call('v1/photos.albums.list', ['from' => null, 'to' => null])->status);
        self::assertSame(401, $this->upload($event, 'a.png', self::png(10, 10), null, token: null)->status);
        self::assertSame(404, $this->content('/content/photos/00000000-0000-4000-8000-0000000f0f0f/thumb/a.jpg', '', $this->token)->status);
        self::assertSame(404, $this->content('/content/photos/x/huge/a.jpg', '', $this->token)->status);
    }

    public function testDeletingAnEventDeletesItsPhotos(): void
    {
        $event = $this->createEvent('Exkneipe');
        $photo = self::body($this->upload($event, 'a.png', self::png(40, 30), null));
        self::assertIsString($photo['id']);
        $thumb = '/content/photos/'.$photo['id'].'/thumb/a.jpg';
        self::assertSame(401, $this->content($thumb, '')->status);
        self::assertSame(200, $this->content($thumb, '', $this->token)->status);

        self::assertSame(200, $this->call('v1/events.delete', ['id' => $event], $this->token)->status);

        self::assertSame([], $this->persistence->connection()->fetchAllAssociative('SELECT id FROM photos_photo WHERE event_ref = ?', [$event]));
        self::assertSame([], glob($this->dataDirectory.'/storage/core/photos/*/*/'.$photo['id'].'*') ?: []);
    }

    private function createEvent(string $title): string
    {
        $saved = self::body($this->call('v1/events.save', [
            'id' => null,
            'title' => $title,
            'description' => '',
            'locationName' => 'Kneipsaal',
            'address' => '',
            'dressCode' => '',
            'startsAt' => '2189-01-16T19:15:00Z',
            'endsAt' => '2189-01-16T23:00:00Z',
            'allDay' => false,
            'isPublic' => false,
            'obligationId' => self::OFFIZIELL,
            'cancelled' => false,
        ], $this->token));
        self::assertIsString($saved['id']);
        $this->events[] = $saved['id'];

        return $saved['id'];
    }

    private function upload(string $eventId, string $name, string $bytes, ?string $takenAt, ?string $token = ''): Response
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-photo-');
        file_put_contents($path, $bytes);
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'multipart/form-data; boundary=kcms'];
        $token = '' === $token ? $this->token : $token;
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/photos.upload',
            $headers,
            remoteAddress: '192.0.2.10',
            formFields: ['meta' => json_encode(['eventId' => $eventId, 'takenAt' => $takenAt], JSON_THROW_ON_ERROR)],
            formFiles: ['file' => new FormFile($name, $path, strlen($bytes))],
        ));
        if (is_file($path)) {
            unlink($path);
        }
        ApiSpecification::bundled()->assertResponseMatches('v1/photos.upload', $response);

        return $response;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));

        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function content(string $path, string $query, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }

        return $this->kernel()->respondToContent(new Request('GET', $path, $headers, query: $query));
    }

    /**
     * A JPEG with an APP1 segment after its start, where cameras keep Exif
     * data such as the place.
     */
    /**
     * @param positive-int $width
     * @param positive-int $height
     */
    private static function jpegWithMetadata(int $width, int $height): string
    {
        $image = imagecreatetruecolor($width, $height);
        self::assertNotFalse($image);
        ob_start();
        imagejpeg($image, null, 80);
        $jpeg = (string) ob_get_clean();
        $payload = "Exif\0\0".self::SECRET;

        return substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($payload) + 2).$payload.substr($jpeg, 2);
    }

    /**
     * @param positive-int $width
     * @param positive-int $height
     */
    private static function png(int $width, int $height): string
    {
        $image = imagecreatetruecolor($width, $height);
        self::assertNotFalse($image);
        ob_start();
        imagepng($image);

        return (string) ob_get_clean();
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
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);

        return is_array($body) ? $body : [];
    }
}
