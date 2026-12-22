<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\FoundLink;
use Kcms\Features\Access\Domain\Internal\LinkMailing;
use Kcms\Features\Access\Domain\Internal\LoginThrottle;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordLinkService;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Internal\PasswordResetService;
use Kcms\Features\Access\Domain\Internal\RequestResetRefused;
use Kcms\Features\Access\Domain\Internal\ResetDelayed;
use Kcms\Features\Access\Domain\Internal\ResetThrottle;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Model\PasswordLink;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\CheckAvailabilityFailure;
use Kcms\Features\Access\Domain\Ports\LinkAddress;
use Kcms\Features\Access\Domain\Ports\LinkUrlFailure;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryLoginAttempts;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryPasswordLinks;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemorySessions;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryUsers;
use Kcms\Tests\Unit\Features\Access\Fakes\RecordingLinkMailer;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;
use Psr\Log\LogLevel;

/**
 * "Passwort vergessen" (ADR 030): the answer never tells whether an
 * account exists, so the tests look at the mails, links, and log.
 *
 * @internal
 *
 * @coversNothing
 */
final class PasswordResetServiceTest extends TestCase
{
    private const string CLIENT = '192.0.2.1';

    private FrozenClock $clock;

    private InMemoryUsers $users;

    private InMemoryLoginAttempts $attempts;

    private InMemoryPasswordLinks $links;

    private RecordingLinkMailer $mailer;

    private ResetLog $log;

    private bool $addressReadable = true;

    protected function setUp(): void
    {
        $this->clock = new FrozenClock();
        $this->users = new InMemoryUsers();
        $this->attempts = new InMemoryLoginAttempts();
        $this->links = new InMemoryPasswordLinks();
        $this->mailer = new RecordingLinkMailer();
        $this->log = new ResetLog();
        self::assertNull($this->users->add(new User('u-1', 'anna@verein.example', 'Anna', 'a hash', null, null, $this->clock->now())));
    }

    public function testAnActiveAccountGetsAOneHourResetLinkByMail(): void
    {
        self::assertNull($this->service()->requestReset(' Anna@Verein.EXAMPLE ', self::CLIENT));

        self::assertCount(1, $this->mailer->sent);
        $mail = $this->mailer->sent[0];
        self::assertSame(['reset', 'anna@verein.example'], [$mail['kind'], $mail['email']]);
        self::assertEquals($this->clock->now()->modify('+1 hour'), $mail['expiresAt']);
        $found = $this->found(substr($mail['url'], strlen('https://verein.example/app/password#')));
        self::assertSame(PasswordLinkKind::Reset, $found->link->kind);
        self::assertNull($found->link->issuedBy);
    }

    public function testTheResetLinkReplacesAnOlderLink(): void
    {
        $now = $this->clock->now();
        $this->links->links['u-1'] = new PasswordLink('u-1', str_repeat('0', 64), PasswordLinkKind::Reset, 'u-9', $now, $now->modify('+7 days'));

        self::assertNull($this->service()->requestReset('anna@verein.example', self::CLIENT));

        self::assertNotSame(str_repeat('0', 64), $this->links->links['u-1']->tokenHash);
    }

    public function testAnAccountWithoutAPasswordGetsAResetLinkAsWell(): void
    {
        self::assertNull($this->users->add(new User('u-2', 'ben@verein.example', 'Ben', null, null, null, $this->clock->now())));

        self::assertNull($this->service()->requestReset('ben@verein.example', self::CLIENT));

        self::assertSame([['reset', 'ben@verein.example']], array_map(static fn (array $mail): array => [$mail['kind'], $mail['email']], $this->mailer->sent));
    }

    public function testUnknownAndBlockedAccountsGetNoMailAndTheSameAnswer(): void
    {
        self::assertNull($this->users->add(new User('u-2', 'blocked@verein.example', 'Blocked', 'a hash', $this->clock->now(), null, $this->clock->now())));

        self::assertNull($this->service()->requestReset('nobody@verein.example', self::CLIENT));
        self::assertNull($this->service()->requestReset('blocked@verein.example', self::CLIENT));

        self::assertSame([], $this->mailer->sent);
        self::assertSame([], $this->links->links);
        self::assertSame(2, $this->attempts->count(LoginAttemptKind::ResetAccount), 'Unknown addresses count like known ones.');
    }

    public function testAnAddressGetsAtMostThreeMailsAnHour(): void
    {
        for ($i = 0; $i < 4; ++$i) {
            self::assertNull($this->service()->requestReset('anna@verein.example', '198.51.100.'.$i));
        }

        self::assertSame(3, $this->mails(), 'The fourth request is answered alike and sends nothing.');
        $this->clock->advance(ResetThrottle::MEMORY_SECONDS);
        self::assertNull($this->service()->requestReset('anna@verein.example', '198.51.100.9'));
        self::assertSame(4, $this->mails());
    }

    public function testAClientAddressIsDelayedLikeFailedLogins(): void
    {
        for ($i = 0; $i < LoginThrottle::FREE_FAILURES + 1; ++$i) {
            self::assertNull($this->service()->requestReset("user{$i}@verein.example", self::CLIENT));
        }

        $delayed = $this->service()->requestReset('anna@verein.example', self::CLIENT);

        self::assertEquals(new ResetDelayed(2), $delayed);
        self::assertSame([], $this->mailer->sent);
        self::assertSame(0, $this->attempts->count(LoginAttemptKind::Account), 'Resets leave the login throttling alone.');
        self::assertSame(0, $this->attempts->count(LoginAttemptKind::ClientAddress));
        self::assertNull($this->service()->requestReset('anna@verein.example', '192.0.2.2'));
        $this->clock->advance(2);
        self::assertNull($this->service()->requestReset('anna@verein.example', self::CLIENT));
        self::assertSame(2, $this->mails());
    }

    public function testWithoutMailNothingIsIssuedOrCounted(): void
    {
        $this->mailer->unavailable = CheckAvailabilityFailure::MailNotConfigured;
        self::assertSame(RequestResetRefused::MailNotConfigured, $this->service()->requestReset('anna@verein.example', self::CLIENT));

        $this->mailer->unavailable = CheckAvailabilityFailure::MainAddressMissing;
        self::assertSame(RequestResetRefused::MainAddressMissing, $this->service()->requestReset('nobody@verein.example', self::CLIENT));

        self::assertSame([], $this->links->links);
        self::assertSame([], $this->attempts->failures);
    }

    public function testAFailedMailIsOnlyLogged(): void
    {
        $this->mailer->refuses = true;

        self::assertNull($this->service()->requestReset('anna@verein.example', self::CLIENT));

        self::assertArrayHasKey('u-1', $this->links->links, 'The link was issued before the mail failed.');
        self::assertContains([LogLevel::WARNING, 'Password reset link not mailed'], $this->log->messages());
    }

    public function testALinkThatCannotBeIssuedIsOnlyLogged(): void
    {
        $this->addressReadable = false;

        self::assertNull($this->service()->requestReset('anna@verein.example', self::CLIENT));

        self::assertSame([], $this->mailer->sent);
        self::assertContains([LogLevel::ERROR, 'Password reset link not issued'], $this->log->messages());
    }

    public function testAnUnreachableDatabaseBeforeTheLookupIsAFailure(): void
    {
        $this->attempts->unavailable = true;
        self::assertSame(RequestResetRefused::DatabaseFailed, $this->service()->requestReset('anna@verein.example', self::CLIENT));

        $this->attempts->unavailable = false;
        $this->users->unavailable = true;
        self::assertSame(RequestResetRefused::DatabaseFailed, $this->service()->requestReset('nobody@verein.example', self::CLIENT));
    }

    public function testNoEmailAddressClientAddressOrTokenIsLogged(): void
    {
        self::assertNull($this->service()->requestReset('anna@verein.example', self::CLIENT));
        self::assertNull($this->service()->requestReset('nobody@verein.example', self::CLIENT));

        $logged = json_encode($this->log->records, JSON_THROW_ON_ERROR);
        self::assertStringNotContainsString('anna', $logged);
        self::assertStringNotContainsString('nobody', $logged);
        self::assertStringNotContainsString(self::CLIENT, $logged);
        self::assertStringNotContainsString(substr($this->mailer->sent[0]['url'], -43), $logged);
    }

    /**
     * The number of mails sent so far.
     */
    private function mails(): int
    {
        return count($this->mailer->sent);
    }

    private function service(): PasswordResetService
    {
        $address = $this->addressReadable
            ? new class implements LinkAddress {
                public function url(string $token): string
                {
                    return 'https://verein.example/app/password#'.$token;
                }
            }
        : new class implements LinkAddress {
            public function url(string $token): LinkUrlFailure
            {
                return LinkUrlFailure::ConfigurationFailed;
            }
        };

        return new PasswordResetService(
            $this->users,
            $this->attempts,
            new LoginThrottle(),
            new ResetThrottle(),
            $this->linkService($address),
            new LinkMailing($this->mailer, $this->clock, $this->log),
            $this->clock,
            $this->log,
        );
    }

    private function linkService(LinkAddress $address): PasswordLinkService
    {
        return new PasswordLinkService($this->links, $this->users, new InMemorySessions(), new PasswordPolicy(), new PasswordHasher(), $address, $this->clock);
    }

    private function found(string $token): FoundLink
    {
        $found = $this->linkService(new class implements LinkAddress {
            public function url(string $token): string
            {
                return $token;
            }
        })->find($token);
        self::assertInstanceOf(FoundLink::class, $found);

        return $found;
    }
}

final class ResetLog extends AbstractLogger
{
    /** @var list<array{mixed, string, array<mixed>}> */
    public array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [$level, (string) $message, $context];
    }

    /**
     * @return list<array{mixed, string}>
     */
    public function messages(): array
    {
        return array_map(static fn (array $record): array => [$record[0], $record[1]], $this->records);
    }
}
