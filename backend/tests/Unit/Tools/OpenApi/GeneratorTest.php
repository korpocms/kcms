<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\OpenApi;

use Kcms\Tools\OpenApi\Feature;
use Kcms\Tools\OpenApi\GenerationFailed;
use Kcms\Tools\OpenApi\Generator;
use Kcms\Tools\OpenApi\Layout;
use Kcms\Tools\OpenApi\OutputSync;
use Kcms\Tools\OpenApi\PermissionCatalog;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The generator turns the fixture spec in Fixtures/api and the feature
 * specs in Generated/<Feature>/Presentation/Api into the files in
 * Generated/ and Fixtures/frontend. After a deliberate change to the
 * generator or the fixture spec, regenerate them with
 * KCMS_UPDATE_OPENAPI_FIXTURES=1 composer test and review the diff.
 *
 * @internal
 *
 * @coversNothing
 */
final class GeneratorTest extends TestCase
{
    private const string NAMESPACE = 'Kcms\Tests\Unit\Tools\OpenApi\Generated';

    private string $directory;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-openapi-'.bin2hex(random_bytes(6));
        mkdir($this->directory);
    }

    protected function tearDown(): void
    {
        self::remove($this->directory);
    }

    public function testCommittedFixtureOutputMatchesTheGenerator(): void
    {
        $layout = $this->fixtureLayout();
        $output = (new Generator($layout))->generate();
        $sync = new OutputSync($layout);

        if (false !== getenv('KCMS_UPDATE_OPENAPI_FIXTURES')) {
            $sync->write($output);
        }

        self::assertSame([], $sync->check($output), 'Regenerate with KCMS_UPDATE_OPENAPI_FIXTURES=1 composer test.');
    }

    public function testEveryGeneratedFileCarriesTheMarker(): void
    {
        $output = (new Generator($this->fixtureLayout()))->generate();

        self::assertNotEmpty($output->files);
        foreach ($output->files as $path => $content) {
            self::assertStringContainsString(Generator::MARKER.' from Generated/', $content, $path);
        }
    }

    public function testTypeScriptSpecHoldsOnlyTheFeaturePathsAndTheComponentsTheyReference(): void
    {
        $output = (new Generator($this->fixtureLayout()))->generate();
        $spec = self::decode($output->intermediates[$this->directory.'/specs/members.json']);
        $paths = self::member($spec, 'paths');
        $schemas = self::member(self::member($spec, 'components'), 'schemas');

        self::assertSame(['/v1/members.create', '/v2/members.applications.submit'], array_keys($paths));
        self::assertSame(['Member', 'MemberDraft', 'MembersErrorCode', 'Phone', 'ProblemDetails'], array_keys($schemas));
    }

    public function testBackendOnlyFeatureGetsNoTypeScript(): void
    {
        $output = (new Generator($this->fixtureLayout()))->generate();
        $targets = self::decode($output->intermediates[$this->directory.'/specs/targets.json']);

        self::assertSame(
            [['feature' => 'members', 'source' => 'Generated/Members/Presentation/Api/openapi.yaml', 'spec' => $this->directory.'/specs/members.json', 'output' => 'Fixtures/frontend/features/members/data-access/members-api-types.ts']],
            $targets['targets'] ?? null,
        );
        self::assertArrayNotHasKey($this->directory.'/specs/system.json', $output->intermediates);
        foreach (array_keys($output->files) as $path) {
            self::assertStringNotContainsString('frontend/features/system', $path);
        }
    }

    public function testAnUploadHydratesItsMetaPart(): void
    {
        $spec = self::with(self::spec(), ['paths', '/v1/members.notes.add', 'post', 'requestBody', 'content'], ['multipart/form-data' => [
            'schema' => [
                'type' => 'object',
                'properties' => ['meta' => ['$ref' => '#/components/schemas/Note'], 'file' => ['type' => 'string']],
                'required' => ['meta', 'file'],
                'additionalProperties' => false,
            ],
        ]]);

        $files = (new Generator($this->temporaryLayout($spec, ['members'])))->generate()->files;

        self::assertArrayHasKey($this->directory.'/backend/Members/Presentation/Api/Models/NoteHydrator.php', $files);
    }

    public function testAnUploadNeedsExactlyMetaAndFile(): void
    {
        $spec = self::with(self::spec(), ['paths', '/v1/members.notes.add', 'post', 'requestBody', 'content'], ['multipart/form-data' => [
            'schema' => ['type' => 'object', 'properties' => ['meta' => ['$ref' => '#/components/schemas/Note']], 'additionalProperties' => false],
        ]]);

        $this->expectException(GenerationFailed::class);
        $this->expectExceptionMessage('must have exactly the properties meta and file');

        (new Generator($this->temporaryLayout($spec, ['members'])))->generate();
    }

    public function testCheckReportsChangedMissingAndOrphanedFiles(): void
    {
        $layout = $this->temporaryLayout(self::spec(), ['members']);
        $output = (new Generator($layout))->generate();
        $sync = new OutputSync($layout);
        $sync->write($output);
        $models = $this->directory.'/backend/Members/Presentation/Api/Models';

        file_put_contents($models.'/Note.php', "// edited\n", FILE_APPEND);
        unlink($models.'/NoteHydrator.php');
        file_put_contents($models.'/Stale.php', "<?php\n\n// ".Generator::MARKER." from backend/Members/Presentation/Api/openapi.yaml.\n");
        file_put_contents($models.'/HandWritten.php', "<?php\n");

        self::assertSame([
            'differs: backend/Members/Presentation/Api/Models/Note.php',
            'missing: backend/Members/Presentation/Api/Models/NoteHydrator.php',
            'without source: backend/Members/Presentation/Api/Models/Stale.php',
        ], $sync->check($output));

        $sync->write($output);

        self::assertSame([], $sync->check($output));
        self::assertFileDoesNotExist($models.'/Stale.php');
        self::assertFileExists($models.'/HandWritten.php');
    }

    public function testMissingTypeScriptFeatureFailsUnlessBackendOnly(): void
    {
        $layout = $this->temporaryLayout(self::spec(), ['members']);
        rmdir($this->directory.'/frontend/members');

        try {
            (new Generator($layout))->generate();
            self::fail('The generator accepted a feature without its TypeScript directory.');
        } catch (GenerationFailed $exception) {
            self::assertStringContainsString('has no TypeScript feature frontend/members', $exception->getMessage());
        }

        $backendOnly = $this->temporaryLayout(self::spec(), ['members'], ['members']);
        $output = (new Generator($backendOnly))->generate();

        self::assertNotEmpty($output->files);
    }

    public function testBackendOnlyFeatureWithoutSpecFileFails(): void
    {
        $layout = $this->temporaryLayout(self::spec(), ['members'], ['ghost']);

        $this->expectExceptionMessage('lists the backend-only feature ghost');

        (new Generator($layout))->generate();
    }

    #[DataProvider('invalidPermissionCatalogs')]
    public function testInvalidPermissionCatalogFails(mixed $permissions, string $message): void
    {
        $this->expectException(GenerationFailed::class);
        $this->expectExceptionMessage($message);

        PermissionCatalog::parse(new Feature('members', false), $permissions, 'permissions.yaml');
    }

    /**
     * @return iterable<string, array{mixed, string}>
     */
    public static function invalidPermissionCatalogs(): iterable
    {
        $text = ['label' => 'Bearbeiten', 'description' => 'Daten ändern.'];

        yield 'list instead of map' => [[['name' => 'members.edit', ...$text]], 'must map case names to permissions'];

        yield 'case name not PascalCase' => [['edit' => ['name' => 'members.edit', ...$text]], 'must be PascalCase'];

        yield 'unknown key' => [['Edit' => ['name' => 'members.edit', ...$text, 'grantable' => true]], 'may contain only name, label, description, alwaysGranted, adminOnly, and implies'];

        yield 'permission of another feature' => [['Edit' => ['name' => 'pages.edit', ...$text]], 'must start with "members."'];

        yield 'name used twice' => [['Edit' => ['name' => 'members.edit', ...$text], 'Change' => ['name' => 'members.edit', ...$text]], 'is used twice'];

        yield 'alwaysGranted not boolean' => [['Edit' => ['name' => 'members.edit', ...$text, 'alwaysGranted' => 'yes']], 'must be true or false'];

        yield 'label missing' => [['Edit' => ['name' => 'members.edit', 'description' => 'Daten ändern.']], 'Edit needs a label'];

        yield 'description empty' => [['Edit' => ['name' => 'members.edit', 'label' => 'Bearbeiten', 'description' => ' ']], 'Edit needs a description'];

        yield 'adminOnly not boolean' => [['Edit' => ['name' => 'members.edit', ...$text, 'adminOnly' => 1]], 'adminOnly of Edit must be true or false'];

        yield 'implies not a list' => [['Edit' => ['name' => 'members.edit', ...$text, 'implies' => 'View']], 'implies of Edit must be a list of case names'];

        yield 'implies unknown case' => [['Edit' => ['name' => 'members.edit', ...$text, 'implies' => ['View']]], 'Edit implies the unknown case View'];

        yield 'implies itself through another' => [['Edit' => ['name' => 'members.edit', ...$text, 'implies' => ['View']], 'View' => ['name' => 'members.view', ...$text, 'implies' => ['Edit']]], 'Edit implies itself'];

        yield 'implies adminOnly' => [['Edit' => ['name' => 'members.edit', ...$text, 'implies' => ['Delete']], 'Delete' => ['name' => 'members.delete', ...$text, 'adminOnly' => true]], 'Edit cannot imply Delete, which is adminOnly'];

        yield 'alwaysGranted and adminOnly' => [['Edit' => ['name' => 'members.edit', ...$text, 'alwaysGranted' => true, 'adminOnly' => true]], 'cannot be both alwaysGranted and adminOnly'];
    }

    /**
     * @param array<mixed> $spec
     */
    #[DataProvider('invalidSpecs')]
    public function testInvalidSpecFails(array $spec, string $message): void
    {
        $layout = $this->temporaryLayout($spec, ['members', 'pages']);

        $this->expectException(GenerationFailed::class);
        $this->expectExceptionMessage($message);

        (new Generator($layout))->generate();
    }

    /**
     * @return iterable<string, array{array<mixed>, string}>
     */
    public static function invalidSpecs(): iterable
    {
        $spec = self::spec();
        $note = '/v1/members.notes.add';
        $text = 'components/schemas/Note/properties/text';
        $request = ['paths', $note, 'post', 'requestBody', 'content', 'application/json', 'schema'];

        yield 'operation of a feature without spec file' => [
            self::with($spec, ['paths', '/v1/events.list'], self::operation('v1/events.list', ['$ref' => '#/components/schemas/Note'])),
            'which has no spec file backend/Events/Presentation/Api/openapi.yaml',
        ];

        yield 'path outside the RPC conventions' => [
            self::with($spec, ['paths', '/v1/members/notes'], self::operation('v1/members/notes', ['$ref' => '#/components/schemas/Note'])),
            'does not match /v<n>/<feature>.<operation>',
        ];

        yield 'operation without post' => [
            self::with($spec, ['paths', $note], ['get' => self::operation('v1/members.notes.add', ['$ref' => '#/components/schemas/Note'])['post']]),
            'has no post operation',
        ];

        yield 'unsupported keyword' => [
            self::with($spec, explode('/', $text), ['oneOf' => [['type' => 'string']]]),
            '/properties/text/oneOf is not supported',
        ];

        yield 'object without additionalProperties: false' => [
            self::with($spec, ['components', 'schemas', 'Note', 'additionalProperties'], null),
            'without additionalProperties: false',
        ];

        yield 'unsupported format' => [
            self::with($spec, [...explode('/', $text), 'format'], 'uri'),
            'format "uri" is not supported',
        ];

        yield 'x-enum-varnames outside error codes' => [
            self::with($spec, explode('/', $text), ['type' => 'string', 'enum' => ['a'], 'x-enum-varnames' => ['A']]),
            'x-enum-varnames is allowed only on',
        ];

        yield 'schema shared by two features' => [
            self::with($spec, ['paths', '/v1/pages.notes.add'], self::operation('v1/pages.notes.add', ['$ref' => '#/components/schemas/Note'])),
            'is used by the features members and pages',
        ];

        $collision = self::with($spec, ['components', 'schemas', 'NotesAddRequest'], [
            'type' => 'object',
            'additionalProperties' => false,
        ]);

        yield 'inline class name collides with a component' => [
            self::with($collision, $request, [
                'type' => 'object',
                'properties' => ['note' => ['$ref' => '#/components/schemas/NotesAddRequest']],
                'additionalProperties' => false,
            ]),
            'would both become the class NotesAddRequest',
        ];

        yield 'request that is not an object' => [
            self::with($spec, $request, ['type' => 'string']),
            'must be an object schema',
        ];

        yield 'invalid pattern' => [
            self::with($spec, [...explode('/', $text), 'pattern'], '([a-z]'),
            'pattern is not a valid regular expression',
        ];
    }

    /**
     * A copy of a document with the value at a path replaced, or removed for null.
     *
     * @param array<mixed> $document
     * @param list<string> $path
     *
     * @return array<mixed>
     */
    private static function with(array $document, array $path, mixed $value): array
    {
        $key = array_shift($path);
        if (null === $key) {
            return $document;
        }
        if ([] === $path) {
            if (null === $value) {
                unset($document[$key]);
            } else {
                $document[$key] = $value;
            }

            return $document;
        }
        $child = $document[$key] ?? [];
        $document[$key] = self::with(is_array($child) ? $child : [], $path, $value);

        return $document;
    }

    private function fixtureLayout(): Layout
    {
        return new Layout(
            repositoryRoot: __DIR__,
            bundledSpec: __DIR__.'/Fixtures/api/dist/openapi.json',
            permissions: __DIR__.'/Fixtures/api/dist/permissions.json',
            backendFeatures: __DIR__.'/Generated',
            phpNamespace: self::NAMESPACE,
            frontendFeatures: __DIR__.'/Fixtures/frontend/features',
            typeScriptSpecs: $this->directory.'/specs',
            backendOnly: ['system'],
        );
    }

    /**
     * Writes a bundled spec and creates the feature directories in the temporary directory.
     *
     * @param array<mixed> $spec
     * @param list<string> $features
     * @param list<string> $backendOnly
     */
    private function temporaryLayout(array $spec, array $features, array $backendOnly = []): Layout
    {
        foreach (['api', 'backend', 'frontend', 'specs'] as $directory) {
            if (!is_dir($this->directory.'/'.$directory)) {
                mkdir($this->directory.'/'.$directory, 0o777, true);
            }
        }
        file_put_contents($this->directory.'/api/openapi.json', json_encode($spec, JSON_THROW_ON_ERROR));
        file_put_contents($this->directory.'/api/permissions.json', '{}');
        foreach ($features as $feature) {
            foreach (['backend/'.ucfirst($feature).'/Presentation/Api', 'frontend/'.$feature] as $directory) {
                if (!is_dir($this->directory.'/'.$directory)) {
                    mkdir($this->directory.'/'.$directory, 0o777, true);
                }
            }
            touch($this->directory.'/backend/'.ucfirst($feature).'/'.Layout::FEATURE_SPEC);
        }

        return new Layout(
            repositoryRoot: $this->directory,
            bundledSpec: $this->directory.'/api/openapi.json',
            permissions: $this->directory.'/api/permissions.json',
            backendFeatures: $this->directory.'/backend',
            phpNamespace: self::NAMESPACE,
            frontendFeatures: $this->directory.'/frontend',
            typeScriptSpecs: $this->directory.'/specs',
            backendOnly: $backendOnly,
        );
    }

    /**
     * A small valid spec with one operation.
     *
     * @return array<mixed>
     */
    private static function spec(): array
    {
        return [
            'openapi' => '3.1.1',
            'info' => ['title' => 'Test', 'version' => '1.0.0'],
            'paths' => [
                '/v1/members.notes.add' => self::operation('v1/members.notes.add', ['$ref' => '#/components/schemas/Note']),
            ],
            'components' => [
                'schemas' => [
                    'Note' => [
                        'type' => 'object',
                        'properties' => ['text' => ['type' => 'string']],
                        'required' => ['text'],
                        'additionalProperties' => false,
                    ],
                ],
            ],
        ];
    }

    /**
     * @param array<mixed> $request
     *
     * @return array<mixed>
     */
    private static function operation(string $operationId, array $request): array
    {
        return [
            'post' => [
                'operationId' => $operationId,
                'requestBody' => ['content' => ['application/json' => ['schema' => $request]]],
                'responses' => ['200' => ['description' => 'OK', 'content' => ['application/json' => ['schema' => [
                    'type' => 'object',
                    'additionalProperties' => false,
                ]]]]],
            ],
        ];
    }

    /**
     * @return array<mixed>
     */
    private static function decode(string $json): array
    {
        $decoded = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($decoded);

        return $decoded;
    }

    /**
     * @param array<mixed> $object
     *
     * @return array<mixed>
     */
    private static function member(array $object, string $key): array
    {
        $member = $object[$key] ?? null;
        self::assertIsArray($member);

        return $member;
    }

    private static function remove(string $path): void
    {
        if (is_dir($path) && !is_link($path)) {
            foreach (scandir($path) ?: [] as $entry) {
                if ('.' !== $entry && '..' !== $entry) {
                    self::remove($path.'/'.$entry);
                }
            }
            rmdir($path);
        } elseif (file_exists($path)) {
            unlink($path);
        }
    }
}
