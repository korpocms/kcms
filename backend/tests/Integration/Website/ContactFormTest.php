<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Features\Website\DataAccess\SqlContactStore;
use Kcms\Features\Website\Domain\Internal\ContactForm;
use Kcms\Features\Website\Domain\Internal\FormToken;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\ContactSettings;
use Kcms\Features\Website\Domain\Model\SubmissionCount;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\NullLogger;

/**
 * The contact form through the kernel, with mails that Mailpit catches.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactFormTest extends WebsiteTestCase
{
    private const string PATH = '/'.self::SLUG_PREFIX.'kontakt';

    private SqlContactStore $contact;

    /** Unique, so Mailpit finds only the mails of the test. */
    private string $recipient;

    private ?string $savedEmail = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->contact = new SqlContactStore($this->persistence, new NullLogger());
        $email = $this->persistence->connection()->fetchOne('SELECT contact_email FROM website_settings');
        $this->savedEmail = is_string($email) ? $email : null;
        $this->persistence->connection()->executeStatement('DELETE FROM website_form_submission');
        $this->recipient = 'kontakt-'.bin2hex(random_bytes(6)).'@verein.example';
        $this->saveContactEmail($this->recipient);
        $this->configureMail(1025);
    }

    protected function tearDown(): void
    {
        $this->saveContactEmail($this->savedEmail);
        $this->persistence->connection()->executeStatement('DELETE FROM website_form_submission');
        $this->persistence->connection()->executeStatement('DELETE FROM core_mail_send_log WHERE recipients LIKE ?', ['%'.$this->recipient.'%']);
        parent::tearDown();
    }

    public function testAMessageReachesTheContactAddress(): void
    {
        $this->storeContactPage();
        $page = $this->get(self::PATH)->body;
        self::assertStringContainsString('action="'.self::PATH.'"', $page);
        self::assertStringNotContainsString($this->recipient, $page);
        self::assertStringNotContainsString('<script', $page);

        $kernel = $this->kernel();
        $response = $this->post(['message' => "Hallo & <willkommen>,\r\nbis bald"], kernel: $kernel);

        self::assertSame([303, self::PATH.'?sent=c1#contact-c1', 'no-store'], [$response->status, $response->header('Location'), $response->header('Cache-Control')]);
        $mails = $this->mails();
        self::assertCount(1, $mails);
        $headers = $this->headers($mails[0]);
        self::assertSame(['kcms@verein.example'], $headers['From'] ?? null);
        self::assertSame(['Jörg Gast <gast@example.org>'], self::decoded($headers['Reply-To'] ?? []));
        self::assertSame(['Kontaktformular: Titel'], $headers['Subject'] ?? null);
        $text = $this->text($mails[0]);
        self::assertStringContainsString("Hallo & <willkommen>,\nbis bald\n", $text);
        self::assertStringContainsString('Telefon: 0651 1234', $text);

        $thanks = $this->get(self::PATH, query: 'sent=c1');
        self::assertStringContainsString('Danke für deine Nachricht.', $thanks->body);
        self::assertSame('noindex', $thanks->header('X-Robots-Tag'));

        // Neither the log nor the send log nor the rate limit keeps anything of the visitor.
        $connection = $this->persistence->connection();
        $kernel->log()->flush();
        $kept = json_encode([
            $connection->fetchAllAssociative('SELECT * FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]),
            $connection->fetchAllAssociative('SELECT * FROM core_mail_send_log WHERE recipients LIKE ?', ['%'.$this->recipient.'%']),
            $connection->fetchAllAssociative('SELECT * FROM website_form_submission'),
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        self::assertStringContainsString('Mail sent', $kept);
        foreach (['gast@', 'Gast', '0651', 'willkommen', '192.0.2.1'] as $personal) {
            self::assertStringNotContainsString($personal, $kept);
        }
    }

    public function testTheHomepageTakesMessagesAtTheRoot(): void
    {
        self::assertNull($this->store->selectHomepage($this->storeContactPage()));

        self::assertStringContainsString('action="/"', $this->get('/')->body);
        self::assertSame('/?sent=c1#contact-c1', $this->post(path: '/')->header('Location'));
        self::assertCount(1, $this->mails());
    }

    /**
     * @param array<string, string> $fields
     */
    #[DataProvider('injections')]
    public function testHeadersCannotBeInjected(array $fields, string $errorId): void
    {
        $this->storeContactPage();

        $response = $this->post($fields);

        self::assertSame([422, 'private, no-store'], [$response->status, $response->header('Cache-Control')]);
        self::assertStringContainsString('id="contact-c1-'.$errorId.'-error"', $response->body);
        self::assertStringContainsString('>Hallo</textarea>', $response->body);
        self::assertSame([], $this->mails());
        self::assertSame(0, $this->counted());
    }

    /**
     * @return iterable<string, array{array<string, string>, string}>
     */
    public static function injections(): iterable
    {
        yield 'name' => [['name' => "Gast\r\nBcc: opfer@example.org"], 'name'];

        yield 'address' => [['email' => "gast@example.org\r\nBcc: opfer@example.org"], 'email'];

        yield 'second address' => [['email' => 'gast@example.org,opfer@example.org'], 'email'];

        yield 'phone' => [['phone' => "1\nX-Test: 1"], 'phone'];
    }

    public function testALineThatLooksLikeAHeaderStaysText(): void
    {
        $this->storeContactPage();

        self::assertSame(303, $this->post(['name' => 'Bcc: opfer@example.org, "x" <y@example.org>', 'message' => "\r\n.\r\nBcc: opfer@example.org\r\n\r\nHallo"])->status);

        $headers = $this->headers($this->mails()[0]);
        self::assertArrayNotHasKey('Bcc', $headers);
        self::assertCount(1, $headers['Reply-To'] ?? []);
        self::assertStringEndsWith('<gast@example.org>', self::decoded($headers['Reply-To'])[0]);
        self::assertStringContainsString("\nBcc: opfer@example.org\n", $this->text($this->mails()[0]));
    }

    public function testSuspectedSpamIsThankedButNotSent(): void
    {
        $this->storeContactPage();
        $key = $this->formKey();
        $now = new \DateTimeImmutable();
        $spam = [
            'honeypot' => ['website' => 'https://spam.example'],
            'too fast' => ['token' => FormToken::issue($key, $now)],
            'from the future' => ['token' => FormToken::issue($key, $now->modify('+1 day'))],
            'without a token' => ['token' => ''],
            'forged token' => ['token' => FormToken::issue('guessed', $now->modify('-1 hour'))],
        ];
        $success = $this->post();
        foreach ($spam as $case => $fields) {
            self::assertEquals($success, $this->post($fields), $case);
        }
        self::assertCount(1, $this->mails());
        self::assertSame(1, $this->counted());
    }

    public function testAClientMaySendOnlyAFewMessages(): void
    {
        $this->storeContactPage();
        for ($i = 0; $i < ContactForm::MAX_PER_CLIENT; ++$i) {
            self::assertSame(303, $this->post()->status);
        }

        $limited = $this->post();

        self::assertSame(429, $limited->status);
        $retryAfter = (int) $limited->header('Retry-After');
        self::assertGreaterThan(ContactForm::WINDOW_SECONDS - 60, $retryAfter);
        self::assertLessThanOrEqual(ContactForm::WINDOW_SECONDS, $retryAfter);
        self::assertStringContainsString('>Hallo</textarea>', $limited->body);
        self::assertCount(ContactForm::MAX_PER_CLIENT, $this->mails());
        self::assertSame(303, $this->post(client: '192.0.2.2')->status, 'Another client is not affected.');

        $this->persistence->connection()->executeStatement('UPDATE website_form_submission SET expires_at = ?', ['2026-01-01 00:00:00']);
        self::assertSame(303, $this->post()->status, 'Expired messages no longer count.');
    }

    public function testAllClientsTogetherAreLimitedToo(): void
    {
        $this->storeContactPage();
        $now = new \DateTimeImmutable();
        for ($i = 0; $i < ContactForm::MAX_OVERALL; ++$i) {
            self::assertInstanceOf(SubmissionCount::class, $this->contact->addSubmission(hash('sha256', (string) $i), $now, $now->modify('+10 minutes')));
        }

        $limited = $this->post();

        self::assertSame(429, $limited->status);
        self::assertLessThanOrEqual(600, (int) $limited->header('Retry-After'));
        self::assertSame(ContactForm::MAX_OVERALL, $this->counted());
        self::assertSame([], $this->mails());
    }

    public function testOnlyPublishedContactFormsTakePosts(): void
    {
        $page = $this->storeContactPage();
        $this->storePage('text', [new Block('b1', 'core/text/v1', ['text' => 'Text'])]);
        $this->storePage('entwurf', [new Block('c1', 'core/contact/v1', [])], isPublished: false);

        foreach (['text', 'entwurf', 'unbekannt'] as $name) {
            $response = $this->post(path: '/'.self::SLUG_PREFIX.$name);
            self::assertSame([405, 'GET, HEAD'], [$response->status, $response->header('Allow')], $name);
        }
        self::assertSame(405, $this->post(path: '/')->status);

        self::assertNull($this->store->insertRevision(self::revision($page, 2, [])));
        self::assertNull($this->store->publish($page, 2));
        self::assertSame(405, $this->post()->status, 'The published revision has no form any more.');
        self::assertSame([], $this->mails());
    }

    public function testOtherSitesAndOtherBodiesAreRefused(): void
    {
        $this->storeContactPage();

        foreach (['https://evil.example', 'null', null] as $origin) {
            self::assertSame(403, $this->post(origin: $origin)->status);
        }
        self::assertSame(415, $this->post(type: 'text/plain')->status);
        self::assertSame(413, $this->kernel()->respondToPublicPage(new Request('POST', self::PATH, ['host' => 'kcms.test', 'origin' => 'https://kcms.test'], bodyTooLarge: true))->status);
        self::assertSame([], $this->mails());
    }

    public function testWithoutAnAddressOrMailSettingsTheFormIsLeftOut(): void
    {
        $this->storeContactPage();
        $cookie = ['cookie' => $this->logInAdministrator()];
        self::assertStringContainsString('<form', $this->get(self::PATH, $cookie, 'view=preview')->body);

        $this->saveContactEmail(null);
        self::assertStringNotContainsString('Kontakt', $this->get(self::PATH)->body);
        self::assertStringContainsString('keine Kontaktadresse', $this->get(self::PATH, $cookie, 'view=preview')->body);
        $late = $this->post();
        self::assertSame(503, $late->status, 'Who still has the form open keeps the text.');
        self::assertStringContainsString('>Hallo</textarea>', $late->body);

        $this->saveContactEmail($this->recipient);
        self::assertTrue(unlink($this->data->path.'/config/mail.php'));
        self::assertStringNotContainsString('Kontakt', $this->get(self::PATH)->body);
        self::assertStringContainsString('E-Mail-Versand', $this->get(self::PATH, $cookie, 'view=preview')->body);
        self::assertSame(503, $this->post()->status);
    }

    public function testAMailThatFailsIsNotThanked(): void
    {
        $this->storeContactPage();
        // Nothing listens on the discard port of the local host.
        $this->configureMail(9, '127.0.0.1');

        $response = $this->post();

        self::assertSame(503, $response->status);
        self::assertStringContainsString('form-notice-error', $response->body);
        self::assertStringContainsString('>Hallo</textarea>', $response->body);
        self::assertStringNotContainsString($this->recipient, $response->body);
    }

    private function storeContactPage(): string
    {
        return $this->storePage('kontakt', [
            new Block('b1', 'core/text/v1', ['text' => 'Text']),
            new Block('c1', 'core/contact/v1', ['title' => 'Kontakt', 'privacy' => 'Hinweis']),
        ]);
    }

    /**
     * @param array<string, string> $fields replace those of a valid message
     */
    private function post(array $fields = [], string $path = self::PATH, ?string $origin = 'https://kcms.test', string $type = 'application/x-www-form-urlencoded', string $client = '192.0.2.1', ?Kernel $kernel = null): Response
    {
        $body = http_build_query([
            'block' => 'c1',
            'token' => FormToken::issue($this->formKey(), new \DateTimeImmutable('-1 minute')),
            'website' => '',
            'name' => 'Jörg Gast',
            'email' => 'gast@example.org',
            'phone' => '0651 1234',
            'message' => 'Hallo',
            ...$fields,
        ]);

        return ($kernel ?? $this->kernel())->respondToPublicPage(new Request(
            'POST',
            $path,
            ['host' => 'kcms.test', 'content-type' => $type, ...(null === $origin ? [] : ['origin' => $origin])],
            $body,
            remoteAddress: $client,
        ));
    }

    private function formKey(): string
    {
        $settings = $this->contact->settings();
        self::assertInstanceOf(ContactSettings::class, $settings);
        self::assertSame(64, strlen($settings->formKey));

        return $settings->formKey;
    }

    private function counted(): int
    {
        $count = $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM website_form_submission');
        self::assertIsNumeric($count);

        return (int) $count;
    }

    private function configureMail(int $port, ?string $host = null): void
    {
        $settings = MailSettings::parse($host ?? self::mailpit(), $port, MailEncryption::None, '', '', 'kcms@verein.example', []);
        self::assertInstanceOf(MailSettings::class, $settings);
        $paths = ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE);
        self::assertInstanceOf(MailSettings::class, new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger())->save($settings));
    }

    private static function mailpit(): string
    {
        $host = getenv('MAIL_HOST');

        return is_string($host) && '' !== $host ? $host : 'mailpit';
    }

    /**
     * @return list<string> the IDs of the mails to the contact address
     */
    private function mails(): array
    {
        $found = self::mailpitJson('search?query='.rawurlencode('to:'.$this->recipient))['messages'] ?? null;
        self::assertIsArray($found);
        $ids = [];
        foreach ($found as $mail) {
            self::assertIsArray($mail);
            self::assertIsString($mail['ID']);
            $ids[] = $mail['ID'];
        }

        return $ids;
    }

    /**
     * @return array<string, list<string>>
     */
    private function headers(string $id): array
    {
        $headers = [];
        foreach (self::mailpitJson('message/'.$id.'/headers') as $name => $values) {
            self::assertIsArray($values);
            $headers[(string) $name] = array_values(array_filter($values, is_string(...)));
        }

        return $headers;
    }

    private function text(string $id): string
    {
        $text = self::mailpitJson('message/'.$id)['Text'] ?? null;
        self::assertIsString($text);

        return str_replace("\r\n", "\n", $text);
    }

    /**
     * @param list<string> $values
     *
     * @return non-empty-list<string>
     */
    private static function decoded(array $values): array
    {
        self::assertNotSame([], $values);

        return array_map(mb_decode_mimeheader(...), $values);
    }

    /**
     * @return array<mixed>
     */
    private static function mailpitJson(string $path): array
    {
        $json = json_decode((string) file_get_contents('http://'.self::mailpit().':8025/api/v1/'.$path), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($json);

        return $json;
    }

    private function saveContactEmail(?string $email): void
    {
        self::assertNotInstanceOf(ExecuteStatementFailure::class, $this->persistence->executeStatement('UPDATE website_settings SET contact_email = ? WHERE id = 1', [$email]));
    }
}
