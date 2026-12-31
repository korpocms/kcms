<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Circulars;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Mail\PublicApi\MailEncryption;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * Circulars through the kernel against the database and Mailpit (PRD
 * 010): a member whose group may send circulars writes to one status
 * with an attachment or to a Verteiler, with members.view,
 * access.users.view, and distributionLists.view lent for reading the
 * recipients. Every response is checked against the bundled
 * spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class CircularsApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The last name of the test's members, by which tearDown() removes them. */
    private const string LAST_NAME = 'Rundbrieftest';

    /** The names of the test's Verteiler all start with this. */
    private const string LIST_PREFIX = 'Rundbrieftest';

    private const string COOKIE = '__Host-kcms-session';

    private const string FUCHS = 'fuchs@verein.example';

    private string $dataDirectory;

    private string $statusId;

    /** @var list<Kernel> */
    private array $kernels = [];

    private int $lastSendLogId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $lastSendLogId = $this->persistence->connection()->fetchOne('SELECT MAX(id) FROM core_mail_send_log');
        $this->lastSendLogId = is_numeric($lastSendLogId) ? (int) $lastSendLogId : 0;
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-circulars-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
        $this->statusId = 'c1c1c1c1-0000-4000-8000-'.bin2hex(random_bytes(6));
        $this->persistence->connection()->executeStatement('INSERT INTO members_status (id, display_name, sort_order) VALUES (?, ?, ?)', [$this->statusId, 'Rundbrief Bursch', 999]);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM distribution_list WHERE name LIKE ?', [self::LIST_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM members_member WHERE last_name = ?', [self::LAST_NAME]);
        $connection->executeStatement('DELETE FROM members_status WHERE id = ?', [$this->statusId]);
        $connection->executeStatement('DELETE FROM core_mail_send_log WHERE id > ?', [$this->lastSendLogId]);
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @unlink($this->dataDirectory.'/config/mail.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAMemberWhoMaySendWritesToAStatusWithAnAttachment(): void
    {
        $this->configureMail();
        $admin = $this->login(self::EMAIL);
        $fuchsMember = $this->accept($admin);
        $fuchs = $this->login(self::FUCHS);
        $forbidden = ['type' => 'about:blank', 'title' => 'Forbidden', 'status' => 403, 'detail' => 'You do not have the permission for this operation.'];
        self::assertSame($forbidden, self::body($this->call('v1/circulars.compose', [], $fuchs)));
        self::assertSame($forbidden, self::body($this->send($fuchs, ['subject' => 'Betreff', 'body' => 'Text', 'statusIds' => [$this->statusId], 'listId' => null, 'memberIds' => []])));
        self::assertSame(200, $this->call('v1/access.groupPermissions.set', ['group' => 'members.member:'.$fuchsMember, 'permissions' => ['circulars.send']], $admin)->status);
        $address = 'alice-'.bin2hex(random_bytes(4)).'@verein.example';
        $this->member('Alice', $address);
        $bob = $this->member('Bob', null);
        $fuchs = $this->login(self::FUCHS);

        $composition = self::body($this->call('v1/circulars.compose', [], $fuchs));
        self::assertContains(['id' => $this->statusId, 'name' => 'Rundbrief Bursch', 'memberCount' => 3], self::listOf($composition['statuses'] ?? null));
        self::assertSame(['Fritz '.self::LAST_NAME, self::FUCHS, true, 10], [$composition['authorName'], $composition['replyAddress'], $composition['mailConfigured'], $composition['maxFiles']]);

        $subject = 'Einladung '.bin2hex(random_bytes(4));
        $sent = self::body($this->send($fuchs, ['subject' => $subject, 'body' => "Liebe Bundesbrüder,\nbis bald.", 'statusIds' => [$this->statusId], 'listId' => null, 'memberIds' => []], ['file0' => ['Programm.txt', "Semesterprogramm\n"]]));

        self::assertSame(['reachedCount' => 2, 'skipped' => [['memberId' => $bob, 'name' => 'Bob '.self::LAST_NAME]], 'notReached' => [], 'failure' => null], $sent);
        $message = $this->mailpitMessage($subject);
        self::assertIsArray($message['From']);
        self::assertStringStartsWith('Fritz '.self::LAST_NAME, is_string($message['From']['Name']) ? $message['From']['Name'] : '');
        self::assertSame('kcms@verein.example', $message['From']['Address']);
        self::assertSame([self::FUCHS], array_column(self::listOf($message['ReplyTo'] ?? null), 'Address'));
        $bcc = array_column(self::listOf($message['Bcc'] ?? null), 'Address');
        sort($bcc);
        self::assertSame([$address, self::FUCHS], $bcc);
        $to = array_column(self::listOf($message['To'] ?? []), 'Address');
        self::assertNotContains($address, $to, 'Recipients never see each other.');
        self::assertNotContains(self::FUCHS, $to);
        self::assertSame([['Programm.txt', 'text/plain']], array_map(static fn (array $file): array => [$file['FileName'] ?? null, $file['ContentType'] ?? null], self::listOf($message['Attachments'] ?? null)));
        self::assertSame("Liebe Bundesbrüder,\nbis bald.", rtrim(is_string($message['Text']) ? $message['Text'] : ''));
    }

    public function testAMemberWhoMayOnlySendWritesToAVerteiler(): void
    {
        $this->configureMail();
        $admin = $this->login(self::EMAIL);
        $fuchsMember = $this->accept($admin);
        self::assertSame(200, $this->call('v1/access.groupPermissions.set', ['group' => 'members.member:'.$fuchsMember, 'permissions' => ['circulars.send']], $admin)->status);
        $address = 'alice-'.bin2hex(random_bytes(4)).'@verein.example';
        $this->member('Alice', $address);
        $bob = $this->member('Bob', null);
        $this->member('Linus', 'linus@verein.example', leftAt: '2021-01-01');
        $list = $this->distributionList('Aktivenpost', 'always', hidden: true);
        $fuchs = $this->login(self::FUCHS);
        self::assertSame(403, $this->call('v1/distributionLists.list', [], $fuchs)->status, 'The Verteiler are lent for circulars only.');

        $composition = self::body($this->call('v1/circulars.compose', [], $fuchs));
        self::assertContains(['id' => $list, 'name' => self::LIST_PREFIX.' Aktivenpost', 'description' => 'Neues der Aktivitas.', 'memberCount' => 3], self::listOf($composition['lists'] ?? null), 'Hidden in profiles only.');

        $subject = 'Aktivenpost '.bin2hex(random_bytes(4));
        $sent = self::body($this->send($fuchs, ['subject' => $subject, 'body' => 'Text', 'statusIds' => [], 'listId' => $list, 'memberIds' => []]));

        self::assertSame(['reachedCount' => 2, 'skipped' => [['memberId' => $bob, 'name' => 'Bob '.self::LAST_NAME]], 'notReached' => [], 'failure' => null], $sent);
        $bcc = array_column(self::listOf($this->mailpitMessage($subject)['Bcc'] ?? null), 'Address');
        sort($bcc);
        self::assertSame([$address, self::FUCHS], $bcc, 'Linus left.');
    }

    public function testRecipientsThatAreNotOneChoiceOrGoneAreRefused(): void
    {
        $this->configureMail();
        $admin = $this->login(self::EMAIL);
        $member = $this->member('Alice', 'alice@verein.example');
        $list = $this->distributionList('Bierkasse', 'always');
        $draft = ['subject' => 'Betreff', 'body' => 'Text', 'statusIds' => [], 'listId' => null, 'memberIds' => []];

        foreach ([[], ['statusIds' => [$this->statusId], 'listId' => $list], ['listId' => $list, 'memberIds' => [$member]], ['statusIds' => [$this->statusId], 'memberIds' => [$member]]] as $recipients) {
            self::assertSame(1, self::body($this->send($admin, [...$draft, ...$recipients]))['code'] ?? null);
        }
        $this->persistence->connection()->executeStatement('DELETE FROM distribution_list WHERE id = ?', [$list]);
        self::assertSame(8, self::body($this->send($admin, [...$draft, 'listId' => $list]))['code'] ?? null);
        self::assertSame(3, self::body($this->send($admin, [...$draft, 'listId' => $this->distributionList('Leer', 'by_hand')]))['code'] ?? null);
    }

    public function testRefusedCircularsAnswerWithTheirProblem(): void
    {
        $admin = $this->login(self::EMAIL);
        $draft = ['subject' => 'Betreff', 'body' => 'Text', 'statusIds' => [$this->statusId], 'listId' => null, 'memberIds' => []];

        self::assertSame(401, $this->send(null, $draft)->status);
        self::assertSame(2, self::body($this->send($admin, $draft))['code'] ?? null, 'Mail sending is not set up.');
        $this->configureMail();
        self::assertSame(3, self::body($this->send($admin, $draft))['code'] ?? null, 'Nobody of the status has an address.');
        self::assertSame(6, self::body($this->send($admin, $draft, ['file0' => ['setup.exe', 'MZ']]))['code'] ?? null);
        self::assertSame(1, self::body($this->send($admin, ['subject' => '   '] + $draft))['code'] ?? null);
        self::assertSame(400, $this->send($admin, ['subject' => ''] + $draft)->status);
    }

    /**
     * Submits a registration request of Fritz and creates an account and
     * a member from it, with a password to log in.
     *
     * @return string the ID of the new member
     */
    private function accept(string $admin): string
    {
        $this->call('v1/registration.submit', ['email' => self::FUCHS, 'firstName' => 'Fritz', 'lastName' => self::LAST_NAME, 'birthday' => '2004-05-06', 'website' => '']);
        $requests = self::listOf(self::body($this->call('v1/registration.requests.list', [], $admin))['requests'] ?? null);
        self::assertSame(200, $this->call('v1/registration.requests.create', ['id' => $requests[0]['id'] ?? null, 'memberId' => null, 'status' => ['statusId' => $this->statusId, 'since' => '2020-01-01']], $admin)->status);
        $this->persistence->connection()->executeStatement('UPDATE access_user SET password_hash = ? WHERE email = ?', [password_hash(self::PASSWORD, PASSWORD_ARGON2ID), self::FUCHS]);
        $member = $this->persistence->connection()->fetchOne('SELECT m.id FROM members_member m JOIN access_user a ON a.id = m.user_ref WHERE a.email = ?', [self::FUCHS]);
        self::assertIsString($member);

        return $member;
    }

    /**
     * A member of the test's status since 2020, with or without a profile
     * address.
     *
     * @return string the member's ID
     */
    private function member(string $firstName, ?string $email, ?string $leftAt = null): string
    {
        $id = 'c2c2c2c2-0000-4000-8000-'.bin2hex(random_bytes(6));
        $connection = $this->persistence->connection();
        $connection->executeStatement('INSERT INTO members_member (id, first_name, last_name, email, left_at, created_at) VALUES (?, ?, ?, ?, ?, ?)', [$id, $firstName, self::LAST_NAME, $email, $leftAt, '2026-12-21 12:00:00']);
        $connection->executeStatement('INSERT INTO members_member_status (id, member_id, status_id, since) VALUES (UUID(), ?, ?, ?)', [$id, $this->statusId, '2020-01-01']);

        return $id;
    }

    /**
     * A Verteiler with the rule for the test's status.
     *
     * @return string the ID of the Verteiler
     */
    private function distributionList(string $name, string $rule, bool $hidden = false): string
    {
        $id = 'c3c3c3c3-0000-4000-8000-'.bin2hex(random_bytes(6));
        $connection = $this->persistence->connection();
        $connection->executeStatement('INSERT INTO distribution_list (id, name, description, hidden) VALUES (?, ?, ?, ?)', [$id, self::LIST_PREFIX.' '.$name, 'Neues der Aktivitas.', $hidden ? 1 : 0]);
        $connection->executeStatement("INSERT INTO distribution_list_rule (list_id, subject_kind, subject_ref, rule) VALUES (?, 'status', ?, ?)", [$id, $this->statusId, $rule]);

        return $id;
    }

    /**
     * Sends v1/circulars.send as multipart/form-data.
     *
     * @param array<string, mixed>                 $meta
     * @param array<string, array{string, string}> $files the client name and content by field
     */
    private function send(?string $token, array $meta, array $files = []): Response
    {
        $formFiles = [];
        foreach ($files as $field => [$name, $content]) {
            $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
            file_put_contents($path, $content);
            $formFiles[$field] = new FormFile($name, $path, strlen($content));
        }
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'multipart/form-data; boundary=x'];
        if (null !== $token) {
            $headers['cookie'] = self::COOKIE.'='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/v1/circulars.send', $headers, remoteAddress: '192.0.2.10', formFields: ['meta' => json_encode((object) $meta, JSON_THROW_ON_ERROR)], formFiles: $formFiles));
        foreach ($formFiles as $file) {
            @unlink($file->temporaryPath);
        }
        ApiSpecification::bundled()->assertResponseMatches('v1/circulars.send', $response);

        return $response;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = self::COOKIE.'='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function login(string $email): string
    {
        $setCookie = $this->call('v1/access.login', ['email' => $email, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '';
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $setCookie, $match));

        return $match[1];
    }

    private static function mailpit(): string
    {
        $host = getenv('MAIL_HOST');

        return is_string($host) && '' !== $host ? $host : 'mailpit';
    }

    private function configureMail(): void
    {
        $settings = MailSettings::parse(self::mailpit(), 1025, MailEncryption::None, '', '', 'kcms@verein.example', []);
        self::assertInstanceOf(MailSettings::class, $settings);
        $store = new MailSettingsStore(new ConfigurationStore($this->dataDirectory.'/config'), $this->paths(), new NullLogger());
        self::assertInstanceOf(MailSettings::class, $store->save($settings));
    }

    /**
     * The one mail with the subject that Mailpit caught, read through its
     * API.
     *
     * @return array<mixed>
     */
    private function mailpitMessage(string $subject): array
    {
        $api = 'http://'.self::mailpit().':8025/api/v1/';
        $search = json_decode((string) file_get_contents($api.'search?query='.rawurlencode('subject:"'.$subject.'"')), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($search);
        $messages = self::listOf($search['messages'] ?? null);
        self::assertCount(1, $messages, 'Mailpit caught one mail with the subject.');
        self::assertIsString($messages[0]['ID']);
        $message = json_decode((string) file_get_contents($api.'message/'.rawurlencode($messages[0]['ID'])), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($message);

        return $message;
    }

    private function paths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE);
    }

    private function kernel(): Kernel
    {
        $environment = array_filter(getenv(), is_string(...));
        unset($environment['MAIL_HOST'], $environment['MAIL_PORT']);
        $kernel = Kernel::open($this->paths(), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;

        return $kernel;
    }

    /**
     * @return list<array<mixed>>
     */
    private static function listOf(mixed $value): array
    {
        self::assertIsArray($value);
        self::assertTrue(array_is_list($value));

        return array_map(static function (mixed $item): array {
            self::assertIsArray($item);

            return $item;
        }, $value);
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }
}
