<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\PublicApi\DeleteMediaDenied;
use Kcms\Features\Website\Domain\PublicApi\MediaDenied;
use Kcms\Features\Website\Domain\PublicApi\UploadMediaDenied;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteErrorCode;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Website\Fakes\FixedUpcomingEvents;
use Psr\Log\NullLogger;

/**
 * The images of the website through the kernel: upload, delivery below
 * /content/website/media/, use in blocks, and deletion, checked against
 * the spec (ADR 029). The test removes its rows; its files lie in the
 * temporary data directory.
 *
 * @internal
 *
 * @coversNothing
 */
final class WebsiteMediaTest extends WebsiteTestCase
{
    private const string EXIF = 'Exif secret location';

    private string $cookie = '';

    /** @var list<string> */
    private array $images = [];

    protected function setUp(): void
    {
        if (!function_exists('imagecreatetruecolor')) {
            self::markTestSkipped('Images need gd, which this PHP lacks.');
        }
        parent::setUp();
        $this->cookie = $this->logInAdministrator();
    }

    protected function tearDown(): void
    {
        foreach ($this->images as $id) {
            $this->persistence->connection()->executeStatement('DELETE FROM website_media WHERE id = ?', [$id]);
        }
        parent::tearDown();
    }

    public function testAnUploadedImageIsDeliveredToAnyoneInItsSizes(): void
    {
        $image = $this->uploaded(self::jpeg(2400, 1200), 'Haus.jpg');
        self::assertSame(['Haus.jpg', 1920, 960, []], [$image['name'], $image['width'], $image['height'], $image['pages']]);

        foreach (['' => 1920, '/large' => 1920, '/medium' => 960, '/small' => 480] as $size => $width) {
            $response = $this->content($image['id'].$size);
            self::assertSame([200, 'image/jpeg', 'public, max-age=31536000, immutable'], [$response->status, $response->header('Content-Type'), $response->header('Cache-Control')]);
            $path = (string) $response->file?->path;
            self::assertSame($width, (getimagesize($path) ?: [0])[0]);
            self::assertStringNotContainsString(self::EXIF, (string) file_get_contents($path));
        }
        $etag = $this->content($image['id'])->header('ETag') ?? '';
        self::assertSame(304, $this->content($image['id'], ['if-none-match' => $etag])->status);
        foreach (['/huge', '/small/x'] as $unknown) {
            self::assertSame(404, $this->content($image['id'].$unknown)->status);
        }
        self::assertSame(404, $this->content(self::uuid())->status);
        self::assertSame(404, $this->content(strtoupper($image['id']))->status);
    }

    public function testALogoKeepsItsTransparency(): void
    {
        $image = $this->uploaded(self::transparentPng(), 'Logo.png');

        self::assertSame([40, 20], [$image['width'], $image['height']]);
        self::assertSame('image/png', $this->content($image['id'].'/small')->header('Content-Type'));
    }

    public function testFilesThatAreNoUsableImageAreRefused(): void
    {
        self::assertSame(WebsiteErrorCode::UnsupportedImage, self::code($this->upload('<svg xmlns="http://www.w3.org/2000/svg"/>', 'Bild.jpg')));
        self::assertSame(WebsiteErrorCode::ImageTooLarge, self::code($this->upload(self::jpeg(4001, 1), 'Breit.jpg')));
    }

    public function testAnImageOnAPageIsNotDeleted(): void
    {
        $image = $this->uploaded(self::jpeg(40, 20), 'Haus.jpg');
        $page = $this->storePage('haus', []);
        $gallery = static fn (string $id): array => ['id' => 'b1', 'type' => 'core/gallery/v1', 'values' => [
            ['name' => 'title', 'text' => ''],
            ['name' => 'images', 'list' => [['values' => [['name' => 'image', 'image' => ['id' => $id, 'alt' => 'Das Haus', 'isDecorative' => false]]]]]],
            ['name' => 'background', 'choice' => 'automatic'],
        ]];
        $save = ['pageId' => $page, 'title' => 'Unser Haus'];

        $blocks = [$gallery($image['id'])];
        $this->call('website.revisions.save', [...$save, 'baseRevision' => 1, 'blocks' => $blocks]);
        self::assertEquals($blocks, $this->call('website.pages.get', ['pageId' => $page])['blocks']);
        self::assertSame([['id' => $page, 'title' => 'Unser Haus']], $this->listed($image['id'])['pages'] ?? null);

        $refused = $this->respond('website.media.delete', ['imageId' => $image['id']]);
        self::assertSame(WebsiteErrorCode::ImageInUse, self::code($refused));
        self::assertStringContainsString('Unser Haus', $refused->body);
        self::assertSame(WebsiteErrorCode::UnknownImage, self::code($this->respond('website.media.delete', ['imageId' => strtoupper($image['id'])])));

        // The published revision counts too, also once a newer one leaves the image out.
        $this->call('website.revisions.publish', ['pageId' => $page, 'revision' => 2]);
        $this->call('website.revisions.save', [...$save, 'baseRevision' => 2, 'blocks' => []]);
        self::assertSame(WebsiteErrorCode::ImageInUse, self::code($this->respond('website.media.delete', ['imageId' => $image['id']])));
        self::assertStringContainsString('alt="Das Haus"', $this->get('/'.self::SLUG_PREFIX.'haus')->body);

        // An older revision does not.
        $this->call('website.revisions.publish', ['pageId' => $page, 'revision' => 3]);
        self::assertSame([], $this->call('website.media.delete', ['imageId' => $image['id']]));
        self::assertNull($this->listed($image['id']));
        self::assertSame(404, $this->content($image['id'])->status);
        self::assertSame([], glob($this->data->path.'/storage/core/website/*/*/'.$image['id'].'*') ?: []);

        $response = $this->respond('website.revisions.save', [...$save, 'baseRevision' => 3, 'blocks' => [$gallery($image['id'])]]);
        self::assertSame([400, ['/blocks/0/values/1/list/0/values/0']], [$response->status, self::pointers($response)]);
    }

    public function testALinkFollowsThePageItLeadsTo(): void
    {
        $target = $this->storePage('ziel', []);
        $page = $this->storePage('haus', []);
        $hero = static fn (?string $pageId, ?string $url): array => ['id' => 'b1', 'type' => 'core/hero/v1', 'values' => [
            ['name' => 'layout', 'choice' => 'centered'],
            ['name' => 'title', 'text' => 'Willkommen'],
            ['name' => 'primaryLink', 'link' => ['label' => 'Mehr', 'pageId' => $pageId, 'url' => $url]],
            ['name' => 'background', 'choice' => 'automatic'],
        ]];
        $save = ['pageId' => $page, 'title' => 'Haus'];

        foreach ([[null, 'javascript:alert(1)'], [self::uuid(), null], [null, null]] as [$pageId, $url]) {
            $response = $this->respond('website.revisions.save', [...$save, 'baseRevision' => 1, 'blocks' => [$hero($pageId, $url)]]);
            self::assertSame([400, ['/blocks/0/values/2']], [$response->status, self::pointers($response)]);
        }

        $this->call('website.revisions.save', [...$save, 'baseRevision' => 1, 'blocks' => [$hero($target, null)]]);
        $this->call('website.revisions.publish', ['pageId' => $page, 'revision' => 2]);
        $link = 'href="/'.self::SLUG_PREFIX.'ziel"';
        self::assertStringContainsString($link, $this->get('/'.self::SLUG_PREFIX.'haus')->body);

        self::assertNull($this->store->unpublish($target));
        self::assertStringNotContainsString($link, $this->get('/'.self::SLUG_PREFIX.'haus')->body);
        self::assertStringContainsString($link, $this->get('/'.self::SLUG_PREFIX.'haus', ['cookie' => $this->cookie], 'view=preview')->body);
    }

    public function testTheImageOfASharedLinkCountsAsUsed(): void
    {
        $image = $this->uploaded(self::jpeg(40, 20), 'Haus.jpg');
        $page = $this->storePage('haus', []);
        $save = static fn (string $id): array => ['pageId' => $page, 'title' => 'Haus', 'baseRevision' => 1, 'blocks' => [], 'seo' => [
            'searchTitle' => '', 'description' => '', 'socialTitle' => '', 'socialDescription' => '', 'isIndexed' => true,
            'image' => ['id' => $id, 'alt' => 'Das Haus', 'isDecorative' => false],
        ]];

        $unknown = $this->respond('website.revisions.save', $save(self::uuid()));
        self::assertSame(400, $unknown->status);
        self::assertStringContainsString('"/seo/image"', $unknown->body);
        $this->call('website.revisions.save', $save($image['id']));
        self::assertSame([['id' => $page, 'title' => 'Haus']], $this->listed($image['id'])['pages'] ?? null);
        self::assertSame(WebsiteErrorCode::ImageInUse, self::code($this->respond('website.media.delete', ['imageId' => $image['id']])));
    }

    public function testImagesNeedThePermissionToEdit(): void
    {
        foreach ([Principal::anonymous(), Principal::user(TestUserReference::of('visitor'), ['photos.view'])] as $principal) {
            $security = new Security(new NullLogger());
            $security->authenticate($principal);
            $facade = new WebsiteFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->data->path, new FixedUpcomingEvents(), MailFixtures::mailer(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), new RecordingTransport()));

            self::assertInstanceOf(MediaDenied::class, $facade->media());
            self::assertInstanceOf(UploadMediaDenied::class, $facade->uploadMedia('Haus.jpg', '/dev/null'));
            self::assertInstanceOf(DeleteMediaDenied::class, $facade->deleteMedia(self::uuid()));
        }
    }

    /**
     * @return array{id: string, name: mixed, width: mixed, height: mixed, pages: mixed}
     */
    private function uploaded(string $bytes, string $name): array
    {
        $response = $this->upload($bytes, $name);
        self::assertSame(200, $response->status, $response->body);
        $image = self::decoded($response);
        self::assertIsString($image['id'] ?? null);
        $this->images[] = $image['id'];

        return ['id' => $image['id'], 'name' => $image['name'] ?? null, 'width' => $image['width'] ?? null, 'height' => $image['height'] ?? null, 'pages' => $image['pages'] ?? null];
    }

    private function upload(string $bytes, string $name): Response
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-website-');
        file_put_contents($path, $bytes);
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/website.media.upload',
            ['content-type' => 'multipart/form-data; boundary=kcms', 'host' => 'kcms.test', 'origin' => 'https://kcms.test', 'cookie' => $this->cookie],
            formFields: ['meta' => '{}'],
            formFiles: ['file' => new FormFile($name, $path, strlen($bytes))],
        ));
        @unlink($path);
        ApiSpecification::bundled()->assertResponseMatches('v1/website.media.upload', $response);

        return $response;
    }

    /**
     * @param array<string, string> $headers
     */
    private function content(string $path, array $headers = []): Response
    {
        return $this->kernel()->respondToContent(new Request('GET', '/content/website/media/'.$path, $headers));
    }

    /**
     * @return null|array<mixed>
     */
    private function listed(string $id): ?array
    {
        $images = $this->call('website.media.list', [])['images'] ?? null;
        self::assertIsArray($images);
        $image = array_find($images, static fn (mixed $image): bool => is_array($image) && $id === ($image['id'] ?? null));

        return is_array($image) ? $image : null;
    }

    /**
     * @param array<string, mixed> $body
     *
     * @return array<mixed>
     */
    private function call(string $operation, array $body): array
    {
        $response = $this->respond($operation, $body);
        self::assertSame(200, $response->status, $response->body);

        return self::decoded($response);
    }

    /**
     * @param array<string, mixed> $body
     */
    private function respond(string $operation, array $body): Response
    {
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/'.$operation,
            ['content-type' => 'application/json', 'host' => 'kcms.test', 'origin' => 'https://kcms.test', 'cookie' => $this->cookie],
            json_encode((object) $body, JSON_THROW_ON_ERROR),
        ));
        ApiSpecification::bundled()->assertResponseMatches('v1/'.$operation, $response);

        return $response;
    }

    private static function code(Response $response): ?WebsiteErrorCode
    {
        self::assertSame(422, $response->status, $response->body);
        $code = self::decoded($response)['code'] ?? null;

        return is_int($code) ? WebsiteErrorCode::tryFrom($code) : null;
    }

    /**
     * @return list<mixed>
     */
    private static function pointers(Response $response): array
    {
        $errors = self::decoded($response)['errors'] ?? null;
        self::assertIsArray($errors);

        return array_column($errors, 'pointer');
    }

    /**
     * @return array<mixed>
     */
    private static function decoded(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }

    /**
     * A JPEG with a comment, which stands for the metadata of a camera.
     *
     * @param positive-int $width
     * @param positive-int $height
     */
    private static function jpeg(int $width, int $height): string
    {
        $image = imagecreatetruecolor($width, $height);
        self::assertInstanceOf(\GdImage::class, $image);
        ob_start();
        imagejpeg($image);
        $bytes = (string) ob_get_clean();

        return substr($bytes, 0, 2)."\xFF\xFE".pack('n', strlen(self::EXIF) + 2).self::EXIF.substr($bytes, 2);
    }

    private static function transparentPng(): string
    {
        $image = imagecreatetruecolor(40, 20);
        self::assertInstanceOf(\GdImage::class, $image);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagefilledrectangle($image, 0, 0, 39, 19, 0x7F000000);
        ob_start();
        imagepng($image);

        return (string) ob_get_clean();
    }
}
