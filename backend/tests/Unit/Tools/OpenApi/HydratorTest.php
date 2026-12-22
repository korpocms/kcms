<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\OpenApi;

use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Domain\PublicApi\MembersPermission;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\HydrateMemberDraftFailure;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\Member;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\MemberDraft;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\MemberDraftAddress;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\MemberDraftHydrator;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\MembersErrorCode;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\Members\Presentation\Api\Models\Phone;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\System\Presentation\Api\Models\HydrateTickRequestFailure;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\System\Presentation\Api\Models\TickRequest;
use Kcms\Tests\Unit\Tools\OpenApi\Generated\System\Presentation\Api\Models\TickRequestHydrator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The code generated from the fixture spec (see GeneratorTest) validates
 * requests and serializes responses as ADR 029 and ADR 032 require.
 *
 * @internal
 *
 * @coversNothing
 */
final class HydratorTest extends TestCase
{
    public function testValidRequestBecomesTypedModel(): void
    {
        $draft = self::draft(self::decode(self::minimalDraft()));

        self::assertSame('Ada', $draft->name);
        self::assertSame('ada@example.org', $draft->email);
        self::assertTrue($draft->active);
        self::assertSame('active', $draft->status);
        self::assertSame(['chess'], $draft->tags);
        self::assertEquals(new Phone(number: '+49 30 1234'), $draft->primaryPhone);
        self::assertNull($draft->birthday);
        self::assertNull($draft->address);
        self::assertNull($draft->phones);
    }

    public function testEveryPropertyIsHydrated(): void
    {
        $draft = self::draft(self::decode(self::minimalDraft([
            'birthday' => '1815-12-10',
            'joinedAt' => '2026-12-21T10:15:00.5+01:00',
            'nickname' => 'a/b',
            'age' => 42,
            'score' => 7,
            'address' => ['street' => 'Main Street 1', 'city' => 'Berlin'],
            'phones' => [['number' => '123', 'kind' => 'home']],
            'codes' => [2],
            'matrix' => [[1, null], []],
        ])));

        self::assertSame('1815-12-10', $draft->birthday);
        self::assertSame('2026-12-21T10:15:00.5+01:00', $draft->joinedAt);
        self::assertSame('a/b', $draft->nickname);
        self::assertSame(42, $draft->age);
        self::assertSame(7.0, $draft->score);
        self::assertEquals(new MemberDraftAddress(street: 'Main Street 1', city: 'Berlin'), $draft->address);
        self::assertEquals([new Phone(number: '123', kind: 'home')], $draft->phones);
        self::assertSame([MembersErrorCode::MemberNotFound], $draft->codes);
        self::assertSame([[1, null], []], $draft->matrix);
    }

    public function testNullableValuesAcceptNull(): void
    {
        $draft = self::draft(self::decode(self::minimalDraft(['birthday' => null, 'address' => null])));

        self::assertNull($draft->birthday);
        self::assertNull($draft->address);
    }

    /**
     * @param array<string, mixed>  $changes
     * @param array<string, string> $expected detail by JSON pointer
     */
    #[DataProvider('invalidDrafts')]
    public function testInvalidRequestReportsEveryViolationWithItsPointer(array $changes, array $expected): void
    {
        self::assertSame($expected, self::violations(self::decode(self::minimalDraft($changes))));
    }

    /**
     * @return iterable<string, array{array<string, mixed>, array<string, string>}>
     */
    public static function invalidDrafts(): iterable
    {
        yield 'types' => [
            ['name' => 1, 'active' => 'yes', 'tags' => 'chess', 'age' => 1.5, 'score' => '7', 'primaryPhone' => 'x'],
            [
                '/name' => 'must be a string',
                '/active' => 'must be a boolean',
                '/tags' => 'must be an array',
                '/primaryPhone' => 'must be an object',
                '/age' => 'must be an integer',
                '/score' => 'must be a number',
            ],
        ];

        yield 'required' => [
            ['name' => null, 'email' => null, 'primaryPhone' => ['kind' => 'home']],
            [
                '/name' => 'must be a string',
                '/email' => 'must be a string',
                '/primaryPhone/number' => 'is required',
            ],
        ];

        yield 'unknown properties, also nested' => [
            ['a/b~c' => 1, 'address' => ['street' => 'S', 'city' => 'C', 'zip' => '1']],
            [
                '/a~1b~0c' => 'is not an allowed property',
                '/address/zip' => 'is not an allowed property',
            ],
        ];

        yield 'enum' => [
            ['status' => 'retired', 'codes' => [1, 3], 'primaryPhone' => ['number' => '1', 'kind' => 'fax']],
            [
                '/status' => 'must be one of: active, passive',
                '/primaryPhone/kind' => 'must be one of: home, mobile',
                '/codes/1' => 'must be one of: 1, 2',
            ],
        ];

        yield 'string length' => [
            ['name' => '', 'tags' => [''], 'primaryPhone' => ['number' => '1']],
            [
                '/name' => 'must be at least 1 characters long',
                '/tags/0' => 'must be at least 1 characters long',
            ],
        ];

        yield 'multibyte string length' => [
            ['name' => str_repeat('ä', 101)],
            ['/name' => 'must be at most 100 characters long'],
        ];

        yield 'pattern' => [
            ['nickname' => 'A', 'primaryPhone' => ['number' => '12a']],
            [
                '/primaryPhone/number' => 'must match the pattern ^\+?[0-9 ]+$',
                '/nickname' => 'must match the pattern ^[a-z/]+$',
            ],
        ];

        yield 'formats' => [
            ['email' => 'ada', 'birthday' => '2026-02-30', 'joinedAt' => '2026-12-21 10:15:00'],
            [
                '/email' => 'must be an email address',
                '/birthday' => 'must be a date in the form YYYY-MM-DD',
                '/joinedAt' => 'must be a date and time in RFC 3339 form',
            ],
        ];

        yield 'numeric bounds' => [
            ['age' => 151, 'score' => 0],
            [
                '/age' => 'must be at most 150',
                '/score' => 'must be greater than 0',
            ],
        ];

        yield 'array size' => [
            ['tags' => ['a', 'b', 'c', 'd']],
            ['/tags' => 'must contain at most 3 items'],
        ];

        yield 'empty array' => [
            ['tags' => []],
            ['/tags' => 'must contain at least 1 items'],
        ];

        yield 'nested arrays and objects' => [
            ['matrix' => [[1, 'x'], 2], 'phones' => [['number' => '1'], 'x'], 'address' => ['street' => 1]],
            [
                '/address/street' => 'must be a string',
                '/address/city' => 'is required',
                '/phones/1' => 'must be an object',
                '/matrix/0/1' => 'must be an integer or null',
                '/matrix/1' => 'must be an array',
            ],
        ];

        yield 'object instead of an array' => [
            ['tags' => ['first' => 'a']],
            ['/tags' => 'must be an array'],
        ];
    }

    public function testMissingPropertiesAreRequired(): void
    {
        self::assertSame([
            '/name' => 'is required',
            '/email' => 'is required',
            '/active' => 'is required',
            '/status' => 'is required',
            '/tags' => 'is required',
            '/primaryPhone' => 'is required',
        ], self::violations([]));
    }

    public function testBodyMustBeAnObject(): void
    {
        self::assertSame(['' => 'must be an object'], self::violations(['a', 'b']));
        self::assertSame(['' => 'must be an object'], self::violations('text'));
    }

    public function testEmptyRequestAcceptsOnlyAnEmptyObject(): void
    {
        self::assertInstanceOf(TickRequest::class, TickRequestHydrator::hydrate(self::decode('{}')));
        self::assertInstanceOf(HydrateTickRequestFailure::class, TickRequestHydrator::hydrate(self::decode('{"force": true}')));
    }

    public function testResponseOmitsAbsentOptionalPropertiesOnly(): void
    {
        $member = new Member(id: 1, name: 'Ada', nickname: null, phones: [new Phone(number: '1')]);

        self::assertSame('{"id":1,"name":"Ada","nickname":null,"phones":[{"number":"1"}]}', json_encode($member, JSON_THROW_ON_ERROR));

        $withCodes = new Member(id: 1, name: 'Ada', nickname: 'ada', phones: [], codes: [MembersErrorCode::ApplicationAlreadyReviewed]);

        self::assertSame('{"id":1,"name":"Ada","nickname":"ada","phones":[],"codes":[1]}', json_encode($withCodes, JSON_THROW_ON_ERROR));
    }

    public function testEnumsCarryNamesCodesAndAlwaysGranted(): void
    {
        self::assertSame('members.profile.edit-own', MembersPermission::EditOwnProfile->permissionName());
        self::assertTrue(MembersPermission::SubmitApplication->isAlwaysGranted());
        self::assertFalse(MembersPermission::Edit->isAlwaysGranted());
        self::assertSame([MembersPermission::SubmitApplication], MembersPermission::alwaysGranted());
        $code = self::decode('2');
        self::assertIsInt($code);
        self::assertSame(MembersErrorCode::MemberNotFound, MembersErrorCode::tryFrom($code));
    }

    /**
     * @param array<string, mixed> $changes
     */
    private static function minimalDraft(array $changes = []): string
    {
        return json_encode(array_merge([
            'name' => 'Ada',
            'email' => 'ada@example.org',
            'active' => true,
            'status' => 'active',
            'tags' => ['chess'],
            'primaryPhone' => ['number' => '+49 30 1234'],
        ], $changes), JSON_THROW_ON_ERROR);
    }

    /**
     * The request as the API decodes it, with JSON objects as arrays.
     */
    private static function decode(string $json): mixed
    {
        return json_decode($json, true, 512, JSON_THROW_ON_ERROR);
    }

    private static function draft(mixed $input): MemberDraft
    {
        $draft = MemberDraftHydrator::hydrate($input);
        self::assertInstanceOf(MemberDraft::class, $draft);

        return $draft;
    }

    /**
     * @return array<string, string> detail by JSON pointer
     */
    private static function violations(mixed $input): array
    {
        $failure = MemberDraftHydrator::hydrate($input);
        self::assertInstanceOf(HydrateMemberDraftFailure::class, $failure, 'The hydrator accepted invalid input.');

        $violations = [];
        foreach ($failure->violations as $violation) {
            $violations[$violation->pointer] = $violation->detail;
        }

        return $violations;
    }
}
