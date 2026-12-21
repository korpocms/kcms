<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * Where the generator reads the spec and writes code.
 */
final readonly class Layout
{
    public const string GENERATOR = 'tools/openapi/bin/generate.php';

    /** A feature's spec, relative to its PHP feature directory. */
    public const string FEATURE_SPEC = 'Presentation/Api/openapi.yaml';

    /**
     * @param string       $repositoryRoot   paths in file headers are relative to it
     * @param string       $bundledSpec      the spec bundled by npm run api:bundle
     * @param string       $permissions      the permission catalogs compiled by npm run api:compose
     * @param string       $backendFeatures  the PHP feature directories, Features/<Feature>, each with its spec at FEATURE_SPEC
     * @param string       $phpNamespace     the namespace of the PHP feature directories
     * @param string       $frontendFeatures the TypeScript feature directories, features/<feature>
     * @param string       $typeScriptSpecs  where the per-feature specs for openapi-typescript are written
     * @param list<string> $backendOnly      features without a TypeScript feature
     */
    public function __construct(
        public string $repositoryRoot,
        public string $bundledSpec,
        public string $permissions,
        public string $backendFeatures,
        public string $phpNamespace,
        public string $frontendFeatures,
        public string $typeScriptSpecs,
        public array $backendOnly,
    ) {}

    public static function forRepository(string $root): self
    {
        $configuration = $root.'/tools/openapi/features.json';
        $json = @file_get_contents($configuration);
        if (false === $json) {
            throw new GenerationFailed("Cannot read {$configuration}.");
        }
        $decoded = json_decode($json, true);
        $backendOnly = is_array($decoded) ? ($decoded['backendOnly'] ?? null) : null;
        if (!is_array($backendOnly) || !array_is_list($backendOnly)) {
            throw new GenerationFailed("{$configuration} must contain {\"backendOnly\": [<feature>, ...]}.");
        }
        $names = [];
        foreach ($backendOnly as $name) {
            if (!is_string($name)) {
                throw new GenerationFailed("{$configuration} lists a backend-only feature that is not a string.");
            }
            $names[] = $name;
        }

        return new self(
            repositoryRoot: $root,
            bundledSpec: $root.'/tools/openapi/dist/openapi.json',
            permissions: $root.'/tools/openapi/dist/permissions.json',
            backendFeatures: $root.'/backend/src/Features',
            phpNamespace: 'Kcms\Features',
            frontendFeatures: $root.'/frontend/src/features',
            typeScriptSpecs: $root.'/tools/openapi/dist/features',
            backendOnly: $names,
        );
    }

    public function relative(string $path): string
    {
        $root = rtrim($this->repositoryRoot, '/').'/';

        return str_starts_with($path, $root) ? substr($path, strlen($root)) : $path;
    }
}
