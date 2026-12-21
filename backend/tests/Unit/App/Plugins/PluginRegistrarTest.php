<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Plugins;

use Kcms\App\Plugins\PluginRegistrar;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\PluginApi\PluginRequest;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class PluginRegistrarTest extends TestCase
{
    public function testContributionsAreScopedToThePlugin(): void
    {
        $registrar = new PluginRegistrar('example');
        $registrar->permission('example.notes.read', 'Read notes', 'Lets users read the notes.', true);
        $registrar->apiOperation('v1/notes.list', 'example.notes.read', static fn (PluginRequest $request): array => []);
        $registrar->navigation('Notes', '/plugins/example', 'example.notes.read');

        $contributions = $registrar->contributions(new Security(new NullLogger()));

        self::assertSame(['plugins/example/v1/notes.list'], array_map(static fn ($operation): string => $operation->operationId, $contributions->operations));
        self::assertSame('example.notes.read', $contributions->permissions[0]->permissionName());
        self::assertTrue($contributions->permissions[0]->visitorGrantable);
        self::assertSame('/plugins/example', $contributions->navigation[0]->path);
    }

    #[DataProvider('unprefixedPermissions')]
    public function testPermissionsCarryThePluginIdAsPrefix(string $name): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('use "example.<action>"');

        new PluginRegistrar('example')->permission($name, 'Label', 'Description');
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function unprefixedPermissions(): iterable
    {
        yield 'no prefix' => ['notes.read'];

        yield 'prefix of another plugin' => ['other.notes.read'];

        yield 'prefix of a feature' => ['access.users.manage'];

        yield 'prefix only' => ['example.'];

        yield 'longer plugin ID' => ['examples.notes.read'];

        yield 'invalid action' => ['example.Notes read'];
    }

    #[DataProvider('foreignPaths')]
    public function testNavigationStaysBelowThePluginRoutes(string $path): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new PluginRegistrar('example')->navigation('Notes', $path);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function foreignPaths(): iterable
    {
        yield 'other app route' => ['/admin'];

        yield 'longer plugin ID' => ['/plugins/examples'];

        yield 'parent segment' => ['/plugins/example/../access'];

        yield 'query' => ['/plugins/example?x=1'];
    }

    public function testOperationsFollowTheRpcConventions(): void
    {
        $this->expectExceptionObject(new \InvalidArgumentException('Invalid operation "notes/list"; use "v<n>/<area>.<operation>".'));

        new PluginRegistrar('example')->apiOperation('notes/list', null, static fn (): array => []);
    }

    public function testOperationsNeedADeclaredPermission(): void
    {
        $registrar = new PluginRegistrar('example');
        $registrar->apiOperation('v1/notes.list', 'example.notes.read', static fn (): array => []);

        $this->expectExceptionObject(new \InvalidArgumentException('The permission "example.notes.read" is not declared by the plugin.'));

        $registrar->contributions(new Security(new NullLogger()));
    }

    public function testAnOperationChecksItsPermissionBeforeTheHandlerRuns(): void
    {
        $calls = new \ArrayObject();
        $registrar = new PluginRegistrar('example');
        $registrar->permission('example.notes.read', 'Read notes', 'Lets users read the notes.');
        $registrar->apiOperation('v1/notes.list', 'example.notes.read', static function (PluginRequest $request) use ($calls): array {
            $calls->append($request);

            return ['notes' => []];
        });

        $anonymous = new Security(new NullLogger());
        $anonymous->authenticate(Principal::anonymous());

        try {
            $registrar->contributions($anonymous)->operations[0]->invoke([]);
            self::fail('The anonymous call was not refused.');
        } catch (AuthorizationFailed $failed) {
            self::assertTrue($failed->principalIsAnonymous);
        }
        self::assertCount(0, $calls);

        $user = new Security(new NullLogger());
        $user->authenticate(Principal::user(new UserReference('anna'), ['example.notes.read']));

        self::assertSame(['notes' => []], $registrar->contributions($user)->operations[0]->invoke(['text' => 'Hi']));
        self::assertEquals([new PluginRequest(['text' => 'Hi'], 'anna')], $calls->getArrayCopy());
    }

    public function testAnOperationMustAnswerWithAJsonObject(): void
    {
        $registrar = new PluginRegistrar('example');
        $registrar->apiOperation('v1/notes.list', null, static fn (): array => self::decoded('["a", "b"]'));

        $this->expectException(\UnexpectedValueException::class);

        $registrar->contributions(new Security(new NullLogger()))->operations[0]->invoke([]);
    }

    /**
     * JSON decoded as plugin code might do it, typed as the contract says.
     *
     * @return array<string, mixed>
     */
    private static function decoded(string $json): array
    {
        $value = json_decode($json, true, 4, JSON_THROW_ON_ERROR);
        self::assertIsArray($value);
        $object = [];
        foreach ($value as $key => $item) {
            // The keys of a JSON list are integers; plugin code may not care.
            $object[is_int($key) ? (string) $key : $key] = $item;
        }

        return $object;
    }
}
