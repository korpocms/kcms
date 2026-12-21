<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * A feature with a spec file Features/<Name>/Presentation/Api/openapi.yaml.
 * The name maps to the PHP feature Features/<Name> and the TypeScript
 * feature features/<kebab-name> (ADR 029).
 */
final readonly class Feature
{
    public function __construct(
        public string $name,
        public bool $backendOnly,
    ) {
        if (1 !== preg_match('/^[a-z][a-zA-Z0-9]*$/D', $name)) {
            throw new GenerationFailed("The feature name \"{$name}\" must be in lower camel case (ADR 032).");
        }
    }

    public function phpName(): string
    {
        return ucfirst($this->name);
    }

    public function typeScriptName(): string
    {
        return strtolower((string) preg_replace('/[A-Z]/', '-$0', $this->name));
    }

    public function permissionSchema(): string
    {
        return $this->phpName().'Permission';
    }

    public function errorCodeSchema(): string
    {
        return $this->phpName().'ErrorCode';
    }
}
