<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Extensions\AudienceList;
use Kcms\Features\Circulars\Domain\Extensions\AudienceListMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceListsFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\CircularAuthor;
use Kcms\Features\Circulars\Domain\Extensions\SenderFailure;
use Kcms\Features\Circulars\Domain\Internal\AttachmentFile;
use Kcms\Features\Circulars\Domain\Internal\CircularMailing;
use Kcms\Features\Circulars\Domain\Internal\Dispatched;
use Kcms\Features\Circulars\Domain\Internal\Overview;
use Kcms\Features\Circulars\Domain\Internal\OverviewFailure;
use Kcms\Features\Circulars\Domain\Internal\SendFailure;
use Kcms\Features\Circulars\Domain\Internal\StatusCount;
use Kcms\Features\Circulars\Domain\Model\Attachment;
use Kcms\Features\Circulars\Domain\Model\DeliveryStage;
use Kcms\Features\Circulars\Domain\Model\Person;
use Kcms\Tests\Unit\Features\Circulars\Fakes\FakeAudience;
use Kcms\Tests\Unit\Features\Circulars\Fakes\FakeSender;
use Kcms\Tests\Unit\Features\Circulars\Fakes\RecordingPostman;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Recipients, attachments, and the reply address of circulars (PRD 010).
 *
 * @internal
 *
 * @coversNothing
 */
final class CircularMailingTest extends TestCase
{
    private const string BURSCH = 's-bursch';

    private const string FUCHS = 's-fuchs';

    private const string LIST = 'l-bierkasse';

    private const int LIMIT = 10_485_760;

    public function testTheOverviewCountsCurrentMembersPerStatusWithOrWithoutAddress(): void
    {
        $bursch = new AudienceStatus(self::BURSCH, 'Bursch aktiv');
        $fuchs = new AudienceStatus(self::FUCHS, 'Fuchs');
        $list = new AudienceList(self::LIST, 'Bierkasse', null, 2);
        $empty = new AudienceStatus('s-ah', 'Alter Herr');
        $mailing = self::mailing(new RecordingPostman(available: false), new FakeAudience([$bursch, $fuchs, $empty], self::members(), [$list]));

        self::assertEquals(
            new Overview([new StatusCount($bursch, 3), new StatusCount($fuchs, 1), new StatusCount($empty, 0)], [$list], 'Max Muster', 'max@example.org', false),
            $mailing->overview(),
        );
    }

    public function testTheOverviewFailsWhenMembersCannotBeRead(): void
    {
        self::assertSame(OverviewFailure::Failed, self::mailing(new RecordingPostman(), new FakeAudience([], AudienceMembersFailure::Failed))->overview());
        self::assertSame(OverviewFailure::Failed, self::mailing(new RecordingPostman(), new FakeAudience([], [], AudienceListsFailure::Failed))->overview());
    }

    public function testAStatusReachesItsCurrentMembersAtTheirProfileOrLoginAddress(): void
    {
        $postman = new RecordingPostman();

        $sent = self::mailing($postman)->send(' Einladung ', "Hallo\n", [self::BURSCH, 'unknown'], null, [], [], self::LIMIT);

        self::assertEquals(new Dispatched(2, [new Person('m-3', 'Carl Ohne')], [], null, null), $sent);
        self::assertCount(1, $postman->sent);
        self::assertSame(['anna@example.org', 'ben-login@example.org'], $postman->sent[0]->addresses, 'An invalid profile address falls back to the login address.');
        self::assertSame(['Max Muster', 'max@example.org', 'Einladung', "Hallo\n"], [$postman->sent[0]->authorName, $postman->sent[0]->replyAddress, $postman->sent[0]->subject, $postman->sent[0]->body]);
    }

    public function testAnAddressTwoMembersShareGetsTheCircularOnceAndBothCount(): void
    {
        $members = [
            new AudienceMember('m-1', 'Anna Alt', self::BURSCH, 'Family@example.org', null),
            new AudienceMember('m-2', 'Bert Alt', self::BURSCH, null, 'family@example.org'),
        ];
        $postman = new RecordingPostman(deliverable: 0);

        $sent = self::mailing($postman, new FakeAudience([], $members))->send('Betreff', 'Text', [self::BURSCH], null, [], [], self::LIMIT);

        self::assertSame(['Family@example.org'], $postman->sent[0]->addresses);
        self::assertEquals(new Dispatched(0, [], [new Person('m-1', 'Anna Alt'), new Person('m-2', 'Bert Alt')], DeliveryStage::Recipient, 452), $sent);
    }

    public function testAVerteilerReachesTheCurrentMembersOnIt(): void
    {
        $postman = new RecordingPostman();
        $audience = new FakeAudience([], self::members(), [], [self::LIST => ['m-2', 'm-3', 'm-4', 'm-gone']]);

        $sent = self::mailing($postman, $audience)->send('Betreff', 'Text', [], self::LIST, [], [], self::LIMIT);

        self::assertEquals(new Dispatched(2, [new Person('m-3', 'Carl Ohne')], [], null, null), $sent);
        self::assertSame(['ben-login@example.org', 'dora@example.org'], $postman->sent[0]->addresses);
    }

    public function testAFailedBatchToAVerteilerNamesTheRest(): void
    {
        $audience = new FakeAudience([], self::members(), [], [self::LIST => ['m-1', 'm-4']]);

        $sent = self::mailing(new RecordingPostman(deliverable: 1), $audience)->send('Betreff', 'Text', [], self::LIST, [], [], self::LIMIT);

        self::assertEquals(new Dispatched(1, [], [new Person('m-4', 'Dora Fuchs')], DeliveryStage::Recipient, 452), $sent);
    }

    #[DataProvider('unusableLists')]
    public function testAnUnusableVerteilerIsRefused(FakeAudience $audience, SendFailure $failure): void
    {
        $postman = new RecordingPostman();

        self::assertSame($failure, self::mailing($postman, $audience)->send('Betreff', 'Text', [], self::LIST, [], [], self::LIMIT));
        self::assertSame([], $postman->sent);
    }

    /**
     * @return iterable<string, array{FakeAudience, SendFailure}>
     */
    public static function unusableLists(): iterable
    {
        yield 'deleted' => [new FakeAudience([], self::members()), SendFailure::UnknownList];

        yield 'unreadable' => [new FakeAudience([], self::members(), [], [self::LIST => AudienceListMembersFailure::Failed]), SendFailure::Failed];

        yield 'nobody on it' => [new FakeAudience([], self::members(), [], [self::LIST => []]), SendFailure::NoRecipients];

        yield 'nobody with an address' => [new FakeAudience([], self::members(), [], [self::LIST => ['m-3']]), SendFailure::NoRecipients];
    }

    public function testTheRestGoesToTheGivenCurrentMembersOnly(): void
    {
        $postman = new RecordingPostman();

        $sent = self::mailing($postman)->send('Betreff', 'Text', [], null, ['m-4', 'm-gone'], [], self::LIMIT);

        self::assertInstanceOf(Dispatched::class, $sent);
        self::assertSame(1, $sent->reachedCount);
        self::assertSame(['dora@example.org'], $postman->sent[0]->addresses);
    }

    public function testMembersWithoutStatusAreNeverChosen(): void
    {
        $members = [new AudienceMember('m-1', 'Ohne Status', null, 'ohne@example.org', null)];

        self::assertSame(SendFailure::NoRecipients, self::mailing(new RecordingPostman(), new FakeAudience([], $members))->send('Betreff', 'Text', [self::BURSCH], null, [], [], self::LIMIT));
    }

    public function testNobodyWithAnAddressIsRefused(): void
    {
        self::assertSame(SendFailure::NoRecipients, self::mailing(new RecordingPostman())->send('Betreff', 'Text', ['s-nobody'], null, [], [], self::LIMIT));
    }

    public function testRepliesGoToTheLoginAddressWithoutAUsableProfileAddress(): void
    {
        $postman = new RecordingPostman();

        $sent = self::mailing($postman, sender: new FakeSender(new CircularAuthor('Konto Name', 'kaputt', 'login@example.org')))->send('Betreff', 'Text', [self::FUCHS], null, [], [], self::LIMIT);

        self::assertInstanceOf(Dispatched::class, $sent);
        self::assertSame(['Konto Name', 'login@example.org'], [$postman->sent[0]->authorName, $postman->sent[0]->replyAddress]);
    }

    public function testAWriterWithoutAnAddressIsRefused(): void
    {
        self::assertSame(SendFailure::SenderAddressMissing, self::mailing(new RecordingPostman(), sender: new FakeSender(new CircularAuthor('Max', null, 'kaputt')))->send('Betreff', 'Text', [self::BURSCH], null, [], [], self::LIMIT));
        self::assertSame(SendFailure::SenderAddressMissing, self::mailing(new RecordingPostman(), sender: new FakeSender(SenderFailure::NoUser))->send('Betreff', 'Text', [self::BURSCH], null, [], [], self::LIMIT));
    }

    public function testWithoutMailNothingIsSent(): void
    {
        $postman = new RecordingPostman(available: false);

        self::assertSame(SendFailure::MailNotConfigured, self::mailing($postman)->send('Betreff', 'Text', [self::BURSCH], null, [], [], self::LIMIT));
        self::assertSame([], $postman->sent);
    }

    /**
     * @param list<string> $statusIds
     * @param list<string> $memberIds
     */
    #[DataProvider('invalidDrafts')]
    public function testInvalidDraftsAreRefused(string $subject, string $body, array $statusIds, ?string $listId, array $memberIds): void
    {
        self::assertSame(SendFailure::DraftInvalid, self::mailing(new RecordingPostman())->send($subject, $body, $statusIds, $listId, $memberIds, [], self::LIMIT));
    }

    /**
     * @return iterable<string, array{string, string, list<string>, ?string, list<string>}>
     */
    public static function invalidDrafts(): iterable
    {
        yield 'blank subject' => ["  \t", 'Text', [self::BURSCH], null, []];

        yield 'control characters only' => ["\x01\x02", 'Text', [self::BURSCH], null, []];

        yield 'long subject' => [str_repeat('a', 201), 'Text', [self::BURSCH], null, []];

        yield 'blank body' => ['Betreff', " \n ", [self::BURSCH], null, []];

        yield 'no recipients' => ['Betreff', 'Text', [], null, []];

        yield 'statuses and members' => ['Betreff', 'Text', [self::BURSCH], null, ['m-1']];

        yield 'statuses and a Verteiler' => ['Betreff', 'Text', [self::BURSCH], self::LIST, []];

        yield 'a Verteiler and members' => ['Betreff', 'Text', [], self::LIST, ['m-1']];

        yield 'all three' => ['Betreff', 'Text', [self::BURSCH], self::LIST, ['m-1']];
    }

    public function testAttachmentsAreCheckedNamedAndTyped(): void
    {
        $postman = new RecordingPostman();

        $sent = self::mailing($postman)->send('Betreff', 'Text', [self::BURSCH], null, [], [
            new AttachmentFile('C:\Users\max\Programm.txt', "Hallo\n"),
            new AttachmentFile("../\x07", '%PDF-1.4'),
        ], self::LIMIT);

        self::assertInstanceOf(Dispatched::class, $sent);
        self::assertEquals([new Attachment('Programm.txt', 'text/plain', "Hallo\n"), new Attachment('Anhang', 'application/pdf', '%PDF-1.4')], $postman->sent[0]->attachments);
    }

    /**
     * @param list<AttachmentFile> $files
     */
    #[DataProvider('refusedAttachments')]
    public function testAttachmentsBeyondTheRulesAreRefused(array $files, int $limit, SendFailure $failure): void
    {
        $postman = new RecordingPostman();

        self::assertSame($failure, self::mailing($postman)->send('Betreff', 'Text', [self::BURSCH], null, [], $files, $limit));
        self::assertSame([], $postman->sent);
    }

    /**
     * @return iterable<string, array{list<AttachmentFile>, int, SendFailure}>
     */
    public static function refusedAttachments(): iterable
    {
        yield 'eleven files' => [array_fill(0, 11, new AttachmentFile('a.txt', 'a')), self::LIMIT, SendFailure::TooManyFiles];

        yield 'over the limit' => [[new AttachmentFile('a.txt', 'abc'), new AttachmentFile('b.txt', 'de')], 4, SendFailure::FilesTooLarge];

        yield 'executable name' => [[new AttachmentFile('Setup.EXE', 'harmless')], self::LIMIT, SendFailure::FileRefused];

        yield 'script name with trailing dot' => [[new AttachmentFile('run.ps1.', 'Write-Host')], self::LIMIT, SendFailure::FileRefused];

        yield 'executable content' => [[new AttachmentFile('bild.png', "\x7FELF\x02\x01\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x02\x00\x3E\x00\x01\x00\x00\x00".str_repeat("\x00", 40))], self::LIMIT, SendFailure::FileRefused];
    }

    /**
     * Anna has a profile address, Ben an invalid one and a login address,
     * Carl none, all Bursch; Dora is Fuchs.
     *
     * @return list<AudienceMember>
     */
    private static function members(): array
    {
        return [
            new AudienceMember('m-1', 'Anna Adresse', self::BURSCH, 'anna@example.org', 'anna-login@example.org'),
            new AudienceMember('m-2', 'Ben Login', self::BURSCH, 'kein-at', 'ben-login@example.org'),
            new AudienceMember('m-3', 'Carl Ohne', self::BURSCH, null, null),
            new AudienceMember('m-4', 'Dora Fuchs', self::FUCHS, 'dora@example.org', null),
        ];
    }

    private static function mailing(RecordingPostman $postman, ?FakeAudience $audience = null, FakeSender $sender = new FakeSender()): CircularMailing
    {
        return new CircularMailing($postman, $audience ?? new FakeAudience([], self::members()), $sender, new NullLogger());
    }
}
