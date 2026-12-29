<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\PublishedRevision;
use Kcms\Features\Website\Domain\Ports\InsertPageFailure;
use Kcms\Features\Website\Domain\Ports\InsertRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PublishedRevisionFailure;
use Kcms\Features\Website\Domain\Ports\PublishRevisionFailure;
use Kcms\Features\Website\Domain\Ports\SelectHomepageFailure;

/**
 * The public pages through the kernel.
 *
 * @internal
 *
 * @coversNothing
 */
final class PublicPagesTest extends WebsiteTestCase
{
    public function testThePublishedHomepageIsRendered(): void
    {
        $page = $this->storePage('start', [
            new Block('b1', 'core/text/v1', ['title' => 'Haus & <Hof>', 'text' => "Ein **starker** Bund.\n\n<script>alert(1)</script>"]),
            new Block('b2', 'publisher/unknown/v1', ['text' => 'Verborgen']),
        ]);
        self::assertNull($this->store->selectHomepage($page));

        $response = $this->get('/');

        self::assertSame(200, $response->status);
        self::assertSame('text/html; charset=utf-8', $response->header('Content-Type'));
        self::assertSame('private, no-cache', $response->header('Cache-Control'));
        self::assertStringContainsString('<h2>Haus &amp; &lt;Hof&gt;</h2>', $response->body);
        self::assertStringContainsString('<strong>starker</strong>', $response->body);
        self::assertStringContainsString('&lt;script&gt;alert(1)', $response->body);
        self::assertStringNotContainsString('<script', $response->body);
        self::assertStringNotContainsString('Verborgen', $response->body);
        self::assertStringContainsString('href="/content/website/public.css"', $response->body);

        $redirect = $this->get('/'.self::SLUG_PREFIX.'start');
        self::assertSame([302, '/'], [$redirect->status, $redirect->header('Location')]);
    }

    public function testAPageShowsTheContentBlocksInTheirOrder(): void
    {
        $this->storePage('inhalt', [
            new Block('b1', 'core/features/v1', ['layout' => 'icons', 'features' => [['icon' => 'home', 'title' => 'Zimmer']]]),
            new Block('b2', 'core/checklist/v1', ['points' => [['point' => 'Garten & Hof']]]),
            new Block('b3', 'core/timeline/v1', ['entries' => [['date' => '1901', 'title' => 'Gründung']]]),
            new Block('b4', 'core/statistics/v1', ['statistics' => [['number' => 'über 300', 'label' => 'Mitglieder']]]),
            new Block('b5', 'core/quotes/v1', ['quotes' => [['quote' => 'Eine gute Zeit.', 'name' => 'Max']]]),
            new Block('b6', 'core/faq/v1', ['entries' => [['question' => 'Wo?', 'answer' => 'Hier.']]]),
        ]);

        $response = $this->get('/'.self::SLUG_PREFIX.'inhalt');

        self::assertSame(200, $response->status);
        self::assertMatchesRegularExpression('~Zimmer.*Garten &amp; Hof.*1901.*Gründung.*über 300.*Eine gute Zeit.*<details>.*Wo\?.*Hier~s', $response->body);
        self::assertStringNotContainsString('<script', $response->body);
        self::assertStringNotContainsString('block-failed', $response->body);
    }

    public function testThePlaceholderStaysUntilAHomepageIsChosen(): void
    {
        $page = $this->storePage('start', [], isPublished: false);
        self::assertSame(SelectHomepageFailure::NotPublished, $this->store->selectHomepage($page));
        $this->storePage('haus', []);

        $response = $this->get('/');
        self::assertSame(200, $response->status);
        self::assertStringContainsString('<h1>Public site</h1>', $response->body);
    }

    public function testAPageIsShownAtItsSlugWhileItIsPublished(): void
    {
        $page = $this->storePage('haus', [new Block('b1', 'core/text/v1', ['text' => 'Unser Haus'])]);
        $path = '/'.self::SLUG_PREFIX.'haus';

        self::assertSame(200, $this->get($path)->status);
        self::assertStringContainsString('Unser Haus', $this->get($path)->body);

        self::assertNull($this->store->unpublish($page));
        self::assertSame(404, $this->get($path)->status);
    }

    public function testUnknownAndUnpublishedAddressesAnswerTheSame(): void
    {
        $this->storePage('entwurf', [new Block('b1', 'core/text/v1', ['text' => 'Geheim'])], isPublished: false);

        $draft = $this->get('/'.self::SLUG_PREFIX.'entwurf');
        $unknown = $this->get('/'.self::SLUG_PREFIX.'unbekan');

        foreach ([$draft, $unknown, $this->get('/a/b'), $this->get('/%C3%BCber'), $this->get('/index.php')] as $response) {
            self::assertSame(404, $response->status);
            self::assertSame('private, no-store', $response->header('Cache-Control'));
            self::assertSame('noindex', $response->header('X-Robots-Tag'));
            self::assertStringContainsString('Seite nicht gefunden', $response->body);
        }
        self::assertSame(str_replace('entwurf', 'unbekan', $draft->body), $unknown->body);
        self::assertStringContainsString('href="/app/login?next=%2F'.self::SLUG_PREFIX.'entwurf"', $draft->body);
    }

    public function testALoggedInVisitorIsNotOfferedTheLogin(): void
    {
        $response = $this->get('/unbekannt', ['cookie' => $this->logInAdministrator()]);

        self::assertSame(404, $response->status);
        self::assertStringNotContainsString('Anmelden', $response->body);
    }

    public function testAPreviewShowsTheDraftOnlyToEditors(): void
    {
        $page = $this->storePage('haus', [new Block('b1', 'core/text/v1', ['text' => 'Alter Stand'])]);
        self::assertNull($this->store->insertRevision(self::revision($page, 2, [
            new Block('b1', 'core/text/v1', ['text' => 'Neuer Stand']),
            new Block('b2', 'publisher/unknown/v1', []),
        ])));
        $this->storePage('entwurf', [new Block('b1', 'core/text/v1', ['text' => 'Nie veröffentlicht'])], isPublished: false);
        $cookie = ['cookie' => $this->logInAdministrator()];

        $preview = $this->get('/'.self::SLUG_PREFIX.'haus', $cookie, 'view=preview');
        self::assertSame([200, 'private, no-store', 'noindex'], [$preview->status, $preview->header('Cache-Control'), $preview->header('X-Robots-Tag')]);
        self::assertStringContainsString('Neuer Stand', $preview->body);
        self::assertStringContainsString('Vorschau', $preview->body);
        self::assertStringContainsString('Dieser Baustein kann nicht angezeigt werden.', $preview->body);
        self::assertStringContainsString('<meta name="robots" content="noindex">', $preview->body);
        self::assertStringContainsString('Nie veröffentlicht', $this->get('/'.self::SLUG_PREFIX.'entwurf', $cookie, 'view=preview')->body);
        self::assertStringContainsString('Alter Stand', $this->get('/'.self::SLUG_PREFIX.'haus', $cookie)->body);

        $refused = $this->get('/'.self::SLUG_PREFIX.'haus', query: 'view=preview');
        $missing = $this->get('/'.self::SLUG_PREFIX.'fort', query: 'view=preview');
        self::assertSame(404, $refused->status);
        self::assertSame($missing->headers, $refused->headers);
        self::assertSame(str_replace('fort', 'haus', $missing->body), $refused->body);
        self::assertStringContainsString('haus%3Fview%3Dpreview"', $refused->body);
        self::assertSame(404, $this->get('/'.self::SLUG_PREFIX.'fort', $cookie, 'view=preview')->status);
    }

    public function testOtherMethodsAreRefused(): void
    {
        self::assertSame(405, $this->kernel()->respondToPublicPage(new Request('POST', '/'))->status);
    }

    public function testUnreadableContentFailsWithoutDetails(): void
    {
        $page = $this->storePage('kaputt', []);
        $this->persistence->connection()->executeStatement('UPDATE website_revision SET blocks = ? WHERE page_id = ?', ['[{"id": 1}]', $page]);

        self::assertSame(500, $this->get('/'.self::SLUG_PREFIX.'kaputt')->status);
    }

    public function testTheStyleSheetIsDelivered(): void
    {
        $response = $this->kernel()->respondToContent(new Request('GET', '/content/website/public.css'));

        self::assertSame(200, $response->status);
        self::assertSame('text/css; charset=utf-8', $response->header('Content-Type'));
        self::assertNotNull($response->file);
        $etag = $response->header('ETag') ?? '';
        self::assertSame(304, $this->kernel()->respondToContent(new Request('GET', '/content/website/public.css', ['if-none-match' => $etag]))->status);
        self::assertSame(404, $this->kernel()->respondToContent(new Request('GET', '/content/website/WebsiteContentEntry.php'))->status);
    }

    public function testTheStoreKeepsRevisionsApart(): void
    {
        $blocks = [new Block('b1', 'core/text/v1', ['title' => 'Ä "/"', 'text' => 'x']), new Block('b2', 'core/text/v1', [])];
        $first = $this->storePage('eins', $blocks);
        $second = $this->storePage('zwei', []);

        $read = $this->store->published(self::slug('eins'));
        self::assertInstanceOf(PublishedRevision::class, $read);
        self::assertEquals($blocks, $read->revision->blocks);
        self::assertSame([1, 'Titel', false], [$read->revision->number, $read->revision->title, $read->isHomepage]);
        self::assertSame(PublishedRevisionFailure::NotFound, $this->store->published(self::slug('drei')));

        self::assertSame(InsertPageFailure::SlugTaken, $this->store->insertPage(new Page($third = self::uuid(), self::slug('eins'), null, new \DateTimeImmutable()), self::revision($third, 1, [])));
        self::assertSame(InsertRevisionFailure::NumberTaken, $this->store->insertRevision(self::revision($first, 1, [])));
        self::assertSame(InsertRevisionFailure::UnknownPage, $this->store->insertRevision(self::revision(self::uuid(), 1, [])));
        self::assertSame(PublishRevisionFailure::UnknownRevision, $this->store->publish($second, 2));
        self::assertNull($this->store->publish($second, 1), 'Publishing the published revision changes nothing.');
        self::assertSame(SelectHomepageFailure::UnknownPage, $this->store->selectHomepage(self::uuid()));
        self::assertNull($this->store->selectHomepage($second));
        self::assertNull($this->store->selectHomepage($second), 'Selecting the homepage again changes nothing.');
    }
}
