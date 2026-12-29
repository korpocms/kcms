<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\PublicApi\CreateDenied;
use Kcms\Features\Website\Domain\PublicApi\DeleteDenied;
use Kcms\Features\Website\Domain\PublicApi\ListDenied;
use Kcms\Features\Website\Domain\PublicApi\PageDenied;
use Kcms\Features\Website\Domain\PublicApi\PageDraftView;
use Kcms\Features\Website\Domain\PublicApi\PreviewFailure;
use Kcms\Features\Website\Domain\PublicApi\PublishDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveRevisionDenied;
use Kcms\Features\Website\Domain\PublicApi\UnpublishDenied;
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
 * The operations of the page editor through the kernel, checked against
 * the spec (ADR 029), and the permissions of the facade.
 *
 * @internal
 *
 * @coversNothing
 */
final class WebsiteApiTest extends WebsiteTestCase
{
    private string $cookie = '';

    public function testAPageGoesFromCreationToPublicationToDeletion(): void
    {
        $this->cookie = $this->logInAdministrator();
        $slug = self::SLUG_PREFIX.'haus';

        $page = self::string($this->call('website.pages.create', ['title' => ' Unser Haus ', 'slug' => $slug]), 'pageId');
        $created = $this->call('website.pages.get', ['pageId' => $page]);
        self::assertSame([$slug, 'Unser Haus', 1, null, [], true], [$created['slug'], $created['title'], $created['latestRevision'], $created['publishedRevision'], $created['blocks'], $created['canPublish']]);
        $noRules = ['minimum' => null, 'maximum' => null, 'default' => null, 'options' => null, 'entryLabel' => null, 'fields' => null, 'minEntries' => null, 'maxEntries' => null];
        $background = ['name' => 'background', 'label' => 'Hintergrund', 'kind' => 'choice', 'isRequired' => true, 'maxLength' => null, 'options' => [
            ['value' => 'automatic', 'label' => 'Automatisch'],
            ['value' => 'light', 'label' => 'Hell'],
            ['value' => 'tinted', 'label' => 'Getönt'],
            ['value' => 'primary', 'label' => 'Vereinsfarbe'],
        ]] + $noRules;
        self::assertIsArray($created['blockTypes']);
        self::assertEquals([
            ['type' => 'core/text/v1', 'label' => 'Text', 'fields' => [
                ['name' => 'title', 'label' => 'Überschrift', 'kind' => 'text', 'isRequired' => false, 'maxLength' => 200] + $noRules,
                ['name' => 'text', 'label' => 'Text', 'kind' => 'richText', 'isRequired' => true, 'maxLength' => 20000] + $noRules,
                $background,
            ]],
            ['type' => 'core/events/v1', 'label' => 'Nächste Veranstaltungen', 'fields' => [
                ['name' => 'title', 'label' => 'Überschrift', 'kind' => 'text', 'isRequired' => false, 'maxLength' => 200] + $noRules,
                ['name' => 'text', 'label' => 'Text', 'kind' => 'richText', 'isRequired' => false, 'maxLength' => 20000] + $noRules,
                ['name' => 'count', 'label' => 'Anzahl der Termine', 'kind' => 'number', 'isRequired' => true, 'maxLength' => null, 'minimum' => 1, 'maximum' => 20, 'default' => 5] + $noRules,
                $background,
            ]],
        ], array_values(array_filter($created['blockTypes'], static fn (mixed $type): bool => is_array($type) && in_array($type['type'] ?? null, ['core/text/v1', 'core/events/v1'], true))));

        $blocks = [self::text('b1', 'Geschichte', 'Erbaut **1901**.'), self::text('b2', '', 'Mehr')];
        self::assertSame(['latestRevision' => 2], $this->call('website.revisions.save', ['pageId' => $page, 'baseRevision' => 1, 'title' => 'Das Haus', 'blocks' => $blocks]));
        self::assertEquals($blocks, $this->call('website.pages.get', ['pageId' => $page])['blocks']);
        self::assertSame(404, $this->get('/'.$slug)->status);

        self::assertSame(['publishedRevision' => 2], $this->call('website.revisions.publish', ['pageId' => $page, 'revision' => 2]));
        self::assertStringContainsString('<strong>1901</strong>', $this->get('/'.$slug)->body);
        $entry = $this->entry($page);
        self::assertSame([$slug, 'Das Haus', false, 2, 2], [$entry['slug'], $entry['title'], $entry['isHomepage'], $entry['latestRevision'], $entry['publishedRevision']]);

        $this->call('website.revisions.save', ['pageId' => $page, 'baseRevision' => 2, 'title' => 'Das Haus', 'blocks' => []]);
        self::assertStringContainsString('1901', $this->get('/'.$slug)->body, 'Visitors keep seeing the published revision.');
        self::assertSame([3, 2], [$this->entry($page)['latestRevision'], $this->entry($page)['publishedRevision']]);

        self::assertSame(WebsiteErrorCode::StillPublished, $this->refusal('website.pages.delete', ['pageId' => $page]));
        self::assertSame(['publishedRevision' => null], $this->call('website.revisions.unpublish', ['pageId' => $page]));
        self::assertSame(['publishedRevision' => null], $this->call('website.revisions.unpublish', ['pageId' => $page]), 'Unpublishing again changes nothing.');
        self::assertSame(404, $this->get('/'.$slug)->status);
        self::assertSame([], $this->call('website.pages.delete', ['pageId' => $page]));
        self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal('website.pages.get', ['pageId' => $page]));
    }

    public function testASaveBasedOnAnOutdatedRevisionIsRefused(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);
        $save = ['pageId' => $page, 'baseRevision' => 1, 'title' => 'Erste', 'blocks' => []];
        $this->call('website.revisions.save', $save);

        self::assertSame(WebsiteErrorCode::OutdatedRevision, $this->refusal('website.revisions.save', [...$save, 'title' => 'Zweite']));
        self::assertSame(WebsiteErrorCode::OutdatedRevision, $this->refusal('website.revisions.save', [...$save, 'baseRevision' => 7]));
        self::assertSame('Erste', $this->call('website.pages.get', ['pageId' => $page])['title']);
    }

    public function testInvalidContentIsRefusedAtItsFields(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);

        $response = $this->respond('website.revisions.save', ['pageId' => $page, 'baseRevision' => 1, 'title' => ' ', 'blocks' => [
            self::text('b1', "zwei\nZeilen", ' '),
            ['id' => 'b2', 'type' => 'core/text/v1', 'values' => [['name' => 'background', 'choice' => 'automatic']]],
            ['id' => 'b3', 'type' => 'publisher/unknown/v1', 'values' => []],
        ]]);

        self::assertSame(400, $response->status);
        self::assertSame(['/title', '/blocks/0/values/0', '/blocks/0/values/1', '/blocks/1', '/blocks/2'], self::pointers($response));
        self::assertSame(1, $this->call('website.pages.get', ['pageId' => $page])['latestRevision']);
    }

    public function testANumberIsSavedWithinItsBounds(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('termine', []);
        $save = fn (array $count): array => ['pageId' => $page, 'baseRevision' => 1, 'title' => 'Termine', 'blocks' => [
            ['id' => 'b1', 'type' => 'core/events/v1', 'values' => [['name' => 'title', 'text' => ''], ['name' => 'text', 'text' => ''], ['name' => 'count', ...$count], ['name' => 'background', 'choice' => 'automatic']]],
        ]];

        foreach ([['number' => 0], ['number' => 21], ['text' => '3'], []] as $invalid) {
            self::assertSame(['/blocks/0/values/2'], self::pointers($this->respond('website.revisions.save', $save($invalid))));
        }
        $valid = $save(['number' => 3]);
        $this->call('website.revisions.save', $valid);
        self::assertEquals($valid['blocks'], $this->call('website.pages.get', ['pageId' => $page])['blocks']);
    }

    public function testAnInvalidAddressIsRefused(): void
    {
        $this->cookie = $this->logInAdministrator();
        $this->storePage('haus', []);

        self::assertSame(WebsiteErrorCode::SlugTaken, $this->refusal('website.pages.create', ['title' => 'Haus', 'slug' => self::SLUG_PREFIX.'haus']));
        self::assertSame(WebsiteErrorCode::SlugReserved, $this->refusal('website.pages.create', ['title' => 'App', 'slug' => 'app']));
        self::assertSame(['/slug'], self::pointers($this->respond('website.pages.create', ['title' => 'Haus', 'slug' => 'Über uns'])));
        self::assertSame(['/title'], self::pointers($this->respond('website.pages.create', ['title' => '', 'slug' => self::SLUG_PREFIX.'neu'])));
    }

    public function testTheHomepageStays(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('start', []);
        self::assertNull($this->store->selectHomepage($page));

        self::assertSame(WebsiteErrorCode::IsHomepage, $this->refusal('website.revisions.unpublish', ['pageId' => $page]));
        self::assertSame(WebsiteErrorCode::IsHomepage, $this->refusal('website.pages.delete', ['pageId' => $page]));
        self::assertTrue($this->entry($page)['isHomepage']);
    }

    public function testUnknownPagesAndRevisions(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);
        $unknown = self::uuid();

        foreach (['website.pages.get', 'website.pages.delete', 'website.revisions.unpublish'] as $operation) {
            self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal($operation, ['pageId' => $unknown]), $operation);
        }
        self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal('website.revisions.save', ['pageId' => $unknown, 'baseRevision' => 1, 'title' => 'Titel', 'blocks' => []]));
        self::assertSame(WebsiteErrorCode::UnknownRevision, $this->refusal('website.revisions.publish', ['pageId' => $page, 'revision' => 2]));
    }

    public function testAStoredBlockOfAnUnknownTypeKeepsItsPlace(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', [new Block('b1', 'publisher/unknown/v1', ['text' => 'x'])]);

        self::assertEquals([['id' => 'b1', 'type' => 'publisher/unknown/v1', 'values' => []]], $this->call('website.pages.get', ['pageId' => $page])['blocks']);
    }

    public function testEveryOperationNeedsItsPermission(): void
    {
        $page = $this->storePage('haus', []);

        foreach ([Principal::anonymous(), Principal::user(TestUserReference::of('visitor'), ['photos.view'])] as $principal) {
            $facade = $this->facade($principal);
            self::assertInstanceOf(ListDenied::class, $facade->list());
            self::assertInstanceOf(PageDenied::class, $facade->page($page));
            self::assertInstanceOf(CreateDenied::class, $facade->create('Titel', self::SLUG_PREFIX.'neu'));
            self::assertInstanceOf(SaveRevisionDenied::class, $facade->saveRevision($page, 1, 'Titel', []));
            self::assertInstanceOf(DeleteDenied::class, $facade->delete($page));
            self::assertInstanceOf(PublishDenied::class, $facade->publish($page, 1));
            self::assertInstanceOf(UnpublishDenied::class, $facade->unpublish($page));
            self::assertSame(PreviewFailure::Denied, $facade->preview(self::SLUG_PREFIX.'haus'));
        }

        $editor = $this->facade(Principal::user(TestUserReference::of('editor'), ['website.edit']));
        $draft = $editor->page($page);
        self::assertInstanceOf(PageDraftView::class, $draft);
        self::assertFalse($draft->canPublish);
        self::assertSame(2, $editor->saveRevision($page, 1, 'Titel', []));
        self::assertInstanceOf(PublishDenied::class, $editor->publish($page, 2));
        self::assertInstanceOf(UnpublishDenied::class, $editor->unpublish($page));
    }

    private function facade(Principal $principal): WebsiteFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);

        return new WebsiteFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->data->path, new FixedUpcomingEvents(), MailFixtures::mailer(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), new RecordingTransport()));
    }

    /**
     * @return array{id: string, type: string, values: list<array<string, string>>}
     */
    private static function text(string $id, string $title, string $text): array
    {
        return ['id' => $id, 'type' => 'core/text/v1', 'values' => [['name' => 'title', 'text' => $title], ['name' => 'text', 'text' => $text], ['name' => 'background', 'choice' => 'automatic']]];
    }

    /**
     * @return array<string, mixed>
     */
    private function entry(string $pageId): array
    {
        $pages = $this->call('website.pages.list', [])['pages'];
        self::assertIsArray($pages);
        foreach ($pages as $entry) {
            if (is_array($entry) && $pageId === $entry['id']) {
                return self::keyed($entry);
            }
        }
        self::fail('The page is not in the list.');
    }

    /**
     * @param array<string, mixed> $body
     *
     * @return array<string, mixed>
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
    private function refusal(string $operation, array $body): ?WebsiteErrorCode
    {
        $response = $this->respond($operation, $body);
        self::assertSame(422, $response->status, $response->body);
        $code = self::decoded($response)['code'] ?? null;

        return is_int($code) ? WebsiteErrorCode::tryFrom($code) : null;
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
     * @return array<string, mixed>
     */
    private static function decoded(Response $response): array
    {
        return self::keyed(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR));
    }

    /**
     * @return array<string, mixed>
     */
    private static function keyed(mixed $object): array
    {
        self::assertIsArray($object);
        $keyed = [];
        foreach ($object as $key => $value) {
            $keyed[(string) $key] = $value;
        }

        return $keyed;
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function string(array $body, string $key): string
    {
        self::assertIsString($body[$key] ?? null);

        return $body[$key];
    }
}
