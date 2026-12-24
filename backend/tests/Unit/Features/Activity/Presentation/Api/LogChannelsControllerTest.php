<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Presentation\Api;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\ReadLogChannelsFailure;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Presentation\Api\Controllers\LogChannelsController;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedClock;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedUserNames;
use Kcms\Tests\Unit\Features\Activity\Fakes\InMemoryLogReader;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * v1/activity.log.channels from the request body to the response.
 *
 * @internal
 *
 * @coversNothing
 */
final class LogChannelsControllerTest extends TestCase
{
    public function testTheChannelsAreAnswered(): void
    {
        $response = self::handle(new InMemoryLogReader(InMemoryLogReader::entries(3)), []);

        self::assertSame(200, $response->status);
        self::assertSame(['channels' => ['http']], json_decode($response->body, true, 512, JSON_THROW_ON_ERROR));
    }

    public function testNoEntriesAreAnsweredWithNoChannels(): void
    {
        $response = self::handle(new InMemoryLogReader(), []);

        self::assertSame(200, $response->status);
        self::assertSame('{"channels":[]}', $response->body);
    }

    public function testAnUnknownFieldIsABadRequest(): void
    {
        self::assertSame(400, self::handle(new InMemoryLogReader(), ['channel' => 'http'])->status);
    }

    public function testAUserWithoutThePermissionIsForbidden(): void
    {
        self::assertSame(403, self::handle(new InMemoryLogReader(), [], Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadEvents->value]))->status);
    }

    public function testAnAnonymousCallerIsUnauthorized(): void
    {
        self::assertSame(401, self::handle(new InMemoryLogReader(), [], Principal::anonymous())->status);
    }

    public function testUnreadableChannelsAreAnInternalError(): void
    {
        self::assertSame(500, self::handle(new InMemoryLogReader(channelsFailure: ReadLogChannelsFailure::QueryFailed), [])->status);
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function handle(InMemoryLogReader $reader, array $body, ?Principal $principal = null): Response
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal ?? Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadLog->value]));
        $controller = new LogChannelsController(new ActivityFacade($reader, $security, new NullLogger(), new FixedUserNames(), new FixedClock()));

        return $controller->handle(new Request('POST', '/api/v1/activity.log.channels', ['content-type' => 'application/json'], json_encode((object) $body, JSON_THROW_ON_ERROR)));
    }
}
