<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Presentation;

use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\ContactInput;
use Kcms\Features\Website\Domain\PublicApi\ContactProblem;
use Kcms\Features\Website\Domain\PublicApi\OpenContactFormFailure;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockContext;
use Kcms\Features\Website\Presentation\Html\ViewModels\ContactForm;
use Kcms\Features\Website\Presentation\Html\ViewModels\ContactReply;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderBlockFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Website\Fakes\BlockViewsFixture;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The contact block in each of its states.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactBlockTest extends TestCase
{
    private TemporaryDirectory $cache;

    protected function setUp(): void
    {
        $this->cache = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->cache->remove();
    }

    public function testTheFormHasLabelsAndTheAddressOfThePage(): void
    {
        $html = $this->render(new ContactForm('/haus', 'the-token', null));

        self::assertStringContainsString('<h2>Schreib &lt;uns&gt;</h2>', $html);
        self::assertStringContainsString('<form class="form" method="post" action="/haus">', $html);
        self::assertStringContainsString('value="the-token"', $html);
        self::assertStringContainsString('<strong>löschen</strong>', $html);
        foreach (['name', 'email', 'phone', 'message', 'website'] as $field) {
            self::assertStringContainsString('<label for="contact-b1-'.$field.'">', $html);
            self::assertStringContainsString('id="contact-b1-'.$field.'" name="'.$field.'"', $html);
        }
        foreach (['aria-invalid', 'autofocus', 'form-notice', 'disabled', 'Vorschau'] as $absent) {
            self::assertStringNotContainsString($absent, $html);
        }
    }

    public function testAClosedFormIsLeftOutAndExplainedInThePreview(): void
    {
        self::assertSame('', trim($this->render(null)));
        foreach (OpenContactFormFailure::cases() as $closed) {
            self::assertSame('', trim($this->render(new ContactForm('/haus', '', $closed))));
            $preview = $this->render(new ContactForm('/haus', '', $closed, isPreview: true));
            self::assertStringContainsString('Besucher sehen das Kontaktformular nicht', $preview);
            self::assertStringNotContainsString('<form', $preview);
        }
    }

    public function testThePreviewCannotSend(): void
    {
        $html = $this->render(new ContactForm('/haus', 'the-token', null, isPreview: true));

        self::assertMatchesRegularExpression('/<button[^>]* disabled/', $html);
        self::assertStringContainsString('In der Vorschau lässt sich das Formular nicht absenden.', $html);
    }

    public function testRefusedValuesStayWithTheirErrors(): void
    {
        $input = new ContactInput('"><script>', 'gast@', '0123', '</textarea><script>', '', 'first-token', null);
        $html = $this->render(new ContactForm('/haus', 'new-token', null, reply: new ContactReply('b1', $input, [ContactProblem::EmailInvalid, ContactProblem::MessageTooLong], null)));

        self::assertStringNotContainsString('<script', $html);
        self::assertStringContainsString('&lt;/textarea', $html);
        self::assertStringContainsString('value="gast@"', $html);
        self::assertStringContainsString('value="first-token"', $html);
        self::assertStringNotContainsString('new-token', $html);
        self::assertStringContainsString('aria-invalid="true" aria-describedby="contact-b1-email-error" autofocus', $html);
        self::assertStringContainsString('id="contact-b1-email-error">Gib eine gültige E-Mail-Adresse', $html);
        self::assertStringContainsString('aria-describedby="contact-b1-message-error"', $html);
        self::assertSame(1, substr_count($html, 'autofocus'));
        self::assertSame(2, substr_count($html, 'aria-invalid'));
    }

    public function testEveryProblemHasAText(): void
    {
        $input = new ContactInput('', '', '', '', '', '', null);
        foreach (ContactProblem::cases() as $problem) {
            self::assertStringContainsString('class="form-error"', $this->render(new ContactForm('/', '', null, reply: new ContactReply('b1', $input, [$problem], null))), $problem->name);
        }
    }

    public function testANoticeKeepsTheValuesEvenWhenTheFormWasClosedMeanwhile(): void
    {
        $input = new ContactInput('Gast', 'gast@example.org', '', 'Hallo', '', 'token', null);
        $html = $this->render(new ContactForm('/', '', OpenContactFormFailure::NoAddress, reply: new ContactReply('b1', $input, [], 'Später noch einmal.')));

        self::assertStringContainsString('form-notice-error" tabindex="-1" autofocus>Später noch einmal.</p>', $html);
        self::assertStringContainsString('>Hallo</textarea>', $html);
    }

    public function testOnlyTheBlockThatWasSentThanks(): void
    {
        self::assertStringContainsString('Danke für deine Nachricht.', $this->render(new ContactForm('/', 't', null, sentBlockId: 'b1')));
        self::assertStringNotContainsString('<form', $this->render(new ContactForm('/', 't', null, sentBlockId: 'b1')));
        self::assertStringNotContainsString('Danke', $this->render(new ContactForm('/', 't', null, sentBlockId: 'b2')));
    }

    private function render(?ContactForm $form): string
    {
        $renderer = new HtmlRenderer($this->cache->path, (string) realpath(__DIR__.'/../../../../../src'), new NullLogger());
        $html = BlockViewsFixture::create($renderer)->render(
            new PageBlock('b1', 'core/contact/v1', new BlockValues(['title' => 'Schreib <uns>', 'privacy' => 'Wir **löschen** alles.'])),
            new BlockContext(false, [], []),
            $form,
        );
        self::assertNotInstanceOf(RenderBlockFailure::class, $html);

        return (string) $html;
    }
}
