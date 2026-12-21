<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * Writes the PHP code of one feature: the permission enum in
 * Domain/PublicApi, and the error code enum, models, and request hydrators
 * in Presentation/Api/Models (ADR 029).
 */
final class PhpWriter
{
    private const string HTTP = 'Kcms\Core\Http\PublicApi';

    private const string PERMISSION = 'Kcms\Core\Security\PublicApi\Permission';

    private const string FAILURE = 'Kcms\Core\Result\PublicApi\Failure';

    private const string DATE = '/^(\d{4})-(\d{2})-(\d{2})$/D';

    private const string DATE_TIME = '/^(\d{4})-(\d{2})-(\d{2})[Tt]([01]\d|2[0-3]):[0-5]\d:([0-5]\d|60)(\.\d+)?([Zz]|[+-]([01]\d|2[0-3]):[0-5]\d)$/D';

    private int $counter = 0;

    public function __construct(
        private readonly Specification $specification,
        private readonly Feature $feature,
        private readonly ModelCatalog $catalog,
        private readonly string $namespace,
        private readonly string $header,
    ) {}

    public function permissionEnum(PermissionCatalog $permissions): string
    {
        $code = $this->file('Domain\PublicApi', [self::PERMISSION]);
        $code->line('/**')
            ->line(" * The permissions of the {$this->feature->name} feature (ADR 027).")
            ->line(' */')
            ->line("enum {$this->feature->permissionSchema()}: string implements Permission")
            ->open('{')
        ;
        foreach ($permissions->cases as $case => $value) {
            $code->line("case {$case} = ".self::export($value).';');
        }
        $code->line()
            ->line('public function permissionName(): string')
            ->open('{')
        ;
        $code = $this->enumBody($code, $permissions->alwaysGranted, count($permissions->cases));
        $code = $this->textMethod($code, 'label', 'The name the administration shows, in the user\'s language.', $permissions->labels);
        $code = $this->textMethod($code, 'description', 'What it allows, in one sentence in the user\'s language.', $permissions->descriptions);
        $code->line()
            ->line('/**')
            ->line(' * Whether only administrators hold it, so no group can be granted it (ADR 027).')
            ->line(' */')
            ->line('public function isAdminOnly(): bool')
            ->open('{')
        ;
        $code = $this->flagMatch($code, $permissions->adminOnly, count($permissions->cases));
        $code->close()
            ->line()
            ->line('/**')
            ->line(' * The permissions of the same feature that holding it includes (ADR 027).')
            ->line(' *')
            ->line(' * @return list<self>')
            ->line(' */')
            ->line('public function implies(): array')
            ->open('{')
        ;
        $implying = array_filter($permissions->implies, static fn (array $implied): bool => [] !== $implied);
        if ([] === $implying) {
            $code->line('return [];');
        } else {
            $code->open('return match ($this) {');
            foreach ($implying as $case => $implied) {
                $code->line("self::{$case} => [".implode(', ', array_map(static fn (string $other): string => "self::{$other}", $implied)).'],');
            }
            if (count($implying) < count($permissions->cases)) {
                $code->line('default => [],');
            }
            $code->close('};');
        }

        return $code->close()->close()->toString();
    }

    public function errorCodeEnum(Schema $schema): string
    {
        $code = $this->file('Presentation\Api\Models', []);
        $code->line('/**')
            ->line(" * The business error codes of the {$this->feature->name} feature (ADR 032).")
            ->line(' */')
            ->line("enum {$this->feature->errorCodeSchema()}: int")
            ->open('{')
        ;
        foreach ($this->enumCases($schema, 'integer') as $case => $value) {
            $code->line("case {$case} = ".self::export($value).';');
        }

        return $code->close()->toString();
    }

    public function model(string $class, Schema $schema): string
    {
        $properties = $this->orderedProperties($schema);
        $imports = [];
        $parameters = [];
        $docs = [];
        foreach ($properties as $name => [$property, $optional]) {
            [$native, $doc] = $this->type($property, $imports);
            $nullable = $optional || $this->isNullable($property);
            $parameters[] = 'public '.($nullable ? '?' : '').$native.' $'.$name.($optional ? ' = null' : '').',';
            if (null !== $doc) {
                $docs[] = [($nullable ? 'null|' : '').$doc, '$'.$name];
            }
        }

        $code = $this->file('Presentation\Api\Models', $imports);
        $code->line('/**')
            ->line(" * Model of {$schema->pointer}.")
            ->line(' */')
            ->line("final readonly class {$class} implements \\JsonSerializable")
            ->open('{')
        ;
        if ([] !== $parameters) {
            $this->paramDocs($code, $docs);
            $code->open('public function __construct(');
            foreach ($parameters as $parameter) {
                $code->line($parameter);
            }
            $code->close(') {}')->line();
        }
        $code->line('public function jsonSerialize(): \stdClass')->open('{');
        if ([] === $properties) {
            $code->line('return new \stdClass();')->close()->close();

            return $code->toString();
        }
        $code->line('$data = new \stdClass();');
        foreach ($properties as $name => [$property, $optional]) {
            if ($optional && !$this->isNullable($property)) {
                $code->open("if (null !== \$this->{$name}) {")
                    ->line("\$data->{$name} = \$this->{$name};")
                    ->close()
                ;
            } else {
                $code->line("\$data->{$name} = \$this->{$name};");
            }
        }
        $code->line()->line('return $data;')->close()->close();

        return $code->toString();
    }

    public function hydrator(string $class, Schema $schema): string
    {
        $this->counter = 0;
        $properties = $this->orderedProperties($schema);
        $imports = [self::HTTP.'\RequestViolation'];
        $body = new Code(depth: 2);
        $this->hydrateProperties($body, $class, $schema, $properties, $imports);

        $code = $this->file('Presentation\Api\Models', $imports);
        $code->line('/**')
            ->line(" * Validates request data against {$schema->pointer}")
            ->line(" * and returns it as {$class}.")
            ->line(' */')
            ->line("final class {$class}Hydrator")
            ->open('{')
        ;
        if ([] !== $schema->properties) {
            $names = implode(', ', array_map(self::export(...), array_keys($schema->properties)));
            $code->line("private const array PROPERTIES = [{$names}];")->line();
        }
        // In the order PHP-CS-Fixer sorts union types.
        $returns = [$class, "Hydrate{$class}Failure"];
        usort($returns, strcasecmp(...));
        $code->line('/**')
            ->line(' * Returns the failure with every violation when the data does not match the schema.')
            ->line(' */')
            ->line('#[\NoDiscard]')
            ->line('public static function hydrate(mixed $input): '.implode('|', $returns))
            ->open('{')
            ->line('$violations = [];')
            ->line("\$result = self::hydrateAt(\$input, '', \$violations);")
            ->open('if (null === $result || [] !== $violations) {')
            ->line("return new Hydrate{$class}Failure(\$violations);")
            ->close()
            ->line()
            ->line('return $result;')
            ->close()
            ->line()
            ->line('/**')
            ->line(' * Validates the value at a JSON pointer, appends its violations, and')
            ->line(' * returns null when it is invalid.')
            ->line(' *')
            ->line(' * @param list<RequestViolation> $violations')
            ->line(' */')
            ->line("public static function hydrateAt(mixed \$input, string \$pointer, array &\$violations): ?{$class}")
            ->open('{')
        ;
        $code->append($body);

        return $code->close()->close()->toString();
    }

    public function hydrateFailure(string $class, Schema $schema): string
    {
        $code = $this->file('Presentation\Api\Models', [self::FAILURE, self::HTTP.'\RequestViolation']);

        return $code->line('/**')
            ->line(" * Request data that does not match {$schema->pointer},")
            ->line(" * with every violation (ADR 032). Returned by {$class}Hydrator::hydrate().")
            ->line(' */')
            ->line("final readonly class Hydrate{$class}Failure implements Failure")
            ->open('{')
            ->line('/**')
            ->line(' * @param list<RequestViolation> $violations')
            ->line(' */')
            ->open('public function __construct(')
            ->line('public array $violations,')
            ->close(') {}')
            ->close()
            ->toString()
        ;
    }

    /**
     * @param array<string, array{Schema, bool}> $properties
     * @param list<string>                       $imports
     */
    private function hydrateProperties(Code $code, string $class, Schema $schema, array $properties, array &$imports): void
    {
        $code->open('if (!is_array($input) || (array_is_list($input) && [] !== $input)) {')
            ->line("\$violations[] = new RequestViolation(\$pointer, 'must be an object');")
            ->line()
            ->line('return null;')
            ->close()
            ->line()
            ->line('$valid = true;')
            ->open('foreach (array_keys($input) as $key) {')
        ;
        if ([] !== $schema->properties) {
            $code->open('if (!in_array((string) $key, self::PROPERTIES, true)) {');
        }
        $code->line("\$violations[] = new RequestViolation(\$pointer.'/'.str_replace(['~', '/'], ['~0', '~1'], (string) \$key), 'is not an allowed property');")
            ->line('$valid = false;')
        ;
        if ([] !== $schema->properties) {
            $code->close();
        }
        $code->close();

        $arguments = [];
        foreach ($properties as $name => [$property, $optional]) {
            $variable = '$'.$name.'Value';
            $pointer = "\$pointer.'/{$name}'";
            $code->line()->line("{$variable} = null;");
            $code->open("if (array_key_exists('{$name}', \$input)) {");
            $this->value($code, $property, "\$input['{$name}']", $pointer, $variable, $imports);
            if ($optional) {
                $code->close();
            } else {
                $code->continue('} else {')
                    ->line("\$violations[] = new RequestViolation({$pointer}, 'is required');")
                    ->line('$valid = false;')
                    ->close()
                ;
            }
            $arguments[] = "{$name}: {$variable}";
        }

        $code->line()
            ->open('if (!$valid) {')
            ->line('return null;')
            ->close()
            ->line()
        ;
        if ([] === $arguments) {
            $code->line("return new {$class}();");
        } else {
            $code->open("return new {$class}(");
            foreach ($arguments as $argument) {
                $code->line($argument.',');
            }
            $code->close(');');
        }
    }

    /**
     * Writes code that validates the value of $input and assigns the typed
     * value to $output, or leaves $output null and sets $valid to false.
     *
     * @param list<string> $imports
     */
    private function value(Code $code, Schema $schema, string $input, string $pointer, string $output, array &$imports): void
    {
        $nullable = $this->isNullable($schema);
        $class = $this->catalog->classOf($schema);
        if (null !== $class) {
            if ($nullable) {
                $code->open("if (null !== {$input}) {");
            }
            $code->line("{$output} = {$class}Hydrator::hydrateAt({$input}, {$pointer}, \$violations);")
                ->open("if (null === {$output}) {")
                ->line('$valid = false;')
                ->close()
            ;
            if ($nullable) {
                $code->close();
            }

            return;
        }

        $enum = $this->catalog->enumOf($schema);
        $resolved = $this->specification->resolve($schema);
        [$condition, $message] = match ($resolved->type) {
            'string' => ["is_string({$input})", 'must be a string'],
            'integer' => ["is_int({$input})", 'must be an integer'],
            'number' => ["is_int({$input}) || is_float({$input})", 'must be a number'],
            'boolean' => ["is_bool({$input})", 'must be a boolean'],
            'array' => ["is_array({$input}) && array_is_list({$input})", 'must be an array'],
            default => throw new GenerationFailed("{$resolved->pointer} has a type the generator cannot validate."),
        };
        $code->open("if ({$condition}) {");
        if (null !== $enum) {
            $values = $this->specification->schema($enum)->enum ?? [];
            $code->line("{$output} = {$enum}::tryFrom({$input});")
                ->open("if (null === {$output}) {")
            ;
            $this->violation($code, $pointer, 'must be one of: '.self::list($values));
            $code->close();
        } else {
            $this->constraints($code, $resolved, $input, $pointer, $output, $imports);
        }
        $code->continue($nullable ? "} elseif (null !== {$input}) {" : '} else {');
        $this->violation($code, $pointer, $message.($nullable ? ' or null' : ''));
        $code->close();
    }

    /**
     * @param list<string> $imports
     */
    private function constraints(Code $code, Schema $schema, string $input, string $pointer, string $output, array &$imports): void
    {
        if ('array' === $schema->type && null !== $schema->items) {
            $number = ++$this->counter;
            $index = '$index'.$number;
            $item = '$item'.$number;
            $element = '$element'.$number;
            $code->line("{$output} = [];")
                ->open("foreach ({$input} as {$index} => {$item}) {")
                ->line("{$element} = null;")
            ;
            $itemPointer = str_ends_with($pointer, "'") ? substr($pointer, 0, -1)."/'.{$index}" : "{$pointer}.'/'.{$index}";
            $this->value($code, $schema->items, $item, $itemPointer, $element, $imports);
            if ($this->isNullable($schema->items)) {
                $code->line("{$output}[] = {$element};");
            } else {
                $code->open("if (null !== {$element}) {")->line("{$output}[] = {$element};")->close();
            }
            $code->close();
            $this->check($code, null === $schema->minItems ? null : "count({$input}) < {$schema->minItems}", $pointer, "must contain at least {$schema->minItems} items");
            $this->check($code, null === $schema->maxItems ? null : "count({$input}) > {$schema->maxItems}", $pointer, "must contain at most {$schema->maxItems} items");

            return;
        }

        $code->line("{$output} = ".('number' === $schema->type ? "(float) {$input}" : $input).';');
        $this->check($code, null === $schema->minLength ? null : "mb_strlen({$output}) < {$schema->minLength}", $pointer, "must be at least {$schema->minLength} characters long");
        $this->check($code, null === $schema->maxLength ? null : "mb_strlen({$output}) > {$schema->maxLength}", $pointer, "must be at most {$schema->maxLength} characters long");
        if (null !== $schema->pattern) {
            $this->check($code, '1 !== preg_match('.self::export(Schema::regex($schema->pattern)).", {$output})", $pointer, "must match the pattern {$schema->pattern}");
        }
        if ('email' === $schema->format) {
            $this->check($code, "false === filter_var({$output}, FILTER_VALIDATE_EMAIL)", $pointer, 'must be an email address');
        }
        if ('date' === $schema->format || 'date-time' === $schema->format) {
            $match = '$match'.(++$this->counter);
            $regex = 'date' === $schema->format ? self::DATE : self::DATE_TIME;
            $this->check(
                $code,
                '1 !== preg_match('.self::export($regex).", {$output}, {$match}) || !checkdate((int) {$match}[2], (int) {$match}[3], (int) {$match}[1])",
                $pointer,
                'date' === $schema->format ? 'must be a date in the form YYYY-MM-DD' : 'must be a date and time in RFC 3339 form',
            );
        }
        $bounds = [
            ['<', $schema->minimum, 'must be at least'],
            ['>', $schema->maximum, 'must be at most'],
            ['<=', $schema->exclusiveMinimum, 'must be greater than'],
            ['>=', $schema->exclusiveMaximum, 'must be less than'],
        ];
        foreach ($bounds as [$operator, $bound, $message]) {
            if (null !== $bound) {
                $literal = 'number' === $schema->type ? self::export((float) $bound) : self::export($bound);
                $this->check($code, "{$output} {$operator} {$literal}", $pointer, "{$message} ".self::export($bound));
            }
        }
        if (null !== $schema->enum) {
            $values = implode(', ', array_map(self::export(...), $schema->enum));
            $this->check($code, "!in_array({$output}, [{$values}], true)", $pointer, 'must be one of: '.self::list($schema->enum));
        }
    }

    private function check(Code $code, ?string $condition, string $pointer, string $message): void
    {
        if (null === $condition) {
            return;
        }
        $code->open("if ({$condition}) {");
        $this->violation($code, $pointer, $message);
        $code->close();
    }

    private function violation(Code $code, string $pointer, string $message): void
    {
        $code->line("\$violations[] = new RequestViolation({$pointer}, ".self::export($message).');')
            ->line('$valid = false;')
        ;
    }

    /**
     * The native PHP type of a value and its PHPDoc type where that is more precise.
     *
     * @param list<string> $imports
     *
     * @return array{string, ?string}
     */
    private function type(Schema $schema, array &$imports): array
    {
        $enum = $this->catalog->enumOf($schema);
        if (null !== $enum) {
            return [$enum, null];
        }
        $class = $this->catalog->classOf($schema);
        if (null !== $class) {
            return [$class, null];
        }
        $resolved = $this->specification->resolve($schema);
        if ('array' === $resolved->type && null !== $resolved->items) {
            [$native, $doc] = $this->type($resolved->items, $imports);
            $item = ($this->isNullable($resolved->items) ? 'null|' : '').($doc ?? $native);

            return ['array', "list<{$item}>"];
        }

        return [match ($resolved->type) {
            'string' => 'string',
            'integer' => 'int',
            'number' => 'float',
            'boolean' => 'bool',
            default => throw new GenerationFailed("{$resolved->pointer} has a type the generator cannot map to PHP."),
        }, null];
    }

    private function isNullable(Schema $schema): bool
    {
        return $this->specification->resolve($schema)->nullable;
    }

    /**
     * Required properties first, so optional parameters can default to null.
     *
     * @return array<string, array{Schema, bool}> the schema and whether the property is optional, by name
     */
    private function orderedProperties(Schema $schema): array
    {
        $required = [];
        $optional = [];
        foreach ($schema->properties as $name => $property) {
            if (in_array($name, $schema->required, true)) {
                $required[$name] = [$property, false];
            } else {
                $optional[$name] = [$property, true];
            }
        }

        return $required + $optional;
    }

    /**
     * @return array<string, bool|float|int|string> the enum values by case name
     */
    private function enumCases(Schema $schema, string $type): array
    {
        if ($type !== $schema->type || $schema->nullable || null === $schema->enum) {
            throw new GenerationFailed("{$schema->pointer} must be a {$type} enum.");
        }
        if (count($schema->enumVarNames) !== count($schema->enum)) {
            throw new GenerationFailed("{$schema->pointer}/x-enum-varnames must name every enum value.");
        }
        $cases = [];
        foreach ($schema->enumVarNames as $index => $name) {
            if (1 !== preg_match('/^[A-Z][A-Za-z0-9]*$/D', $name) || isset($cases[$name])) {
                throw new GenerationFailed("{$schema->pointer}/x-enum-varnames/{$index} must be a unique PascalCase name.");
            }
            $cases[$name] = $schema->enum[$index];
        }
        if (count(array_unique($cases)) !== count($cases)) {
            throw new GenerationFailed("{$schema->pointer}/enum has duplicate values.");
        }

        return $cases;
    }

    /**
     * @param list<string> $grantable
     */
    private function enumBody(Code $code, array $grantable, int $caseCount): Code
    {
        $code->line('return $this->value;')
            ->close()
            ->line()
            ->line('/**')
            ->line(' * Whether every principal holds the permission (ADR 027).')
            ->line(' */')
            ->line('public function isAlwaysGranted(): bool')
            ->open('{')
        ;

        return $this->flagMatch($code, $grantable, $caseCount)->close()
            ->line()
            ->line('/**')
            ->line(' * @return list<self> the permissions every principal holds')
            ->line(' */')
            ->line('public static function alwaysGranted(): array')
            ->open('{')
            // A filter over a known result fails PHPStan, so the trivial
            // cases are written out.
            ->line(match (count($grantable)) {
                0 => 'return [];',
                $caseCount => 'return self::cases();',
                default => 'return array_values(array_filter(self::cases(), static fn (self $permission): bool => $permission->isAlwaysGranted()));',
            })
            ->close()
        ;
    }

    /**
     * The body of a bool method that is true for the given cases.
     *
     * @param list<string> $cases
     */
    private function flagMatch(Code $code, array $cases, int $caseCount): Code
    {
        if ([] === $cases || count($cases) === $caseCount) {
            return $code->line('return '.([] === $cases ? 'false' : 'true').';');
        }

        return $code->open('return match ($this) {')
            ->line(implode(', ', array_map(static fn (string $case): string => "self::{$case}", $cases)).' => true,')
            ->line('default => false,')
            ->close('};')
        ;
    }

    /**
     * @param array<string, string> $texts by case name, for every case
     */
    private function textMethod(Code $code, string $name, string $doc, array $texts): Code
    {
        $code->line()
            ->line('/**')
            ->line(" * {$doc}")
            ->line(' */')
            ->line("public function {$name}(): string")
            ->open('{')
            ->open('return match ($this) {')
        ;
        foreach ($texts as $case => $text) {
            $code->line("self::{$case} => ".self::export($text).',');
        }

        return $code->close('};')->close();
    }

    /**
     * @param list<array{string, string}> $docs PHPDoc type and variable of each parameter
     */
    private function paramDocs(Code $code, array $docs): void
    {
        if ([] === $docs) {
            return;
        }
        $width = max(array_map(static fn (array $doc): int => strlen($doc[0]), $docs));
        $code->line('/**');
        foreach ($docs as [$type, $variable]) {
            $code->line(' * @param '.str_pad($type, $width).' '.$variable);
        }
        $code->line(' */');
    }

    /**
     * @param list<string> $imports
     */
    private function file(string $layer, array $imports): Code
    {
        $code = new Code();
        $code->line('<?php')
            ->line()
            ->line('// '.$this->header)
            ->line()
            ->line('declare(strict_types=1);')
            ->line()
            ->line('namespace '.$this->namespace.'\\'.$this->feature->phpName().'\\'.$layer.';')
            ->line()
        ;
        $imports = array_unique($imports);
        sort($imports);
        foreach ($imports as $import) {
            $code->line("use {$import};");
        }
        if ([] !== $imports) {
            $code->line();
        }

        return $code;
    }

    /**
     * @param list<bool|float|int|string> $values
     */
    private static function list(array $values): string
    {
        return implode(', ', array_map(static fn (bool|float|int|string $value): string => is_string($value) ? $value : self::export($value), $values));
    }

    /**
     * A PHP literal; strings in single quotes with only the backslashes
     * escaped that need it, as PHP CS Fixer writes them.
     */
    private static function export(bool|float|int|string $value): string
    {
        if (!is_string($value)) {
            return var_export($value, true);
        }
        $literal = '';
        $length = strlen($value);
        for ($index = 0; $index < $length; ++$index) {
            $character = $value[$index];
            $next = $value[$index + 1] ?? null;
            $literal .= match (true) {
                "'" === $character => "\\'",
                '\\' === $character && (null === $next || '\\' === $next || "'" === $next) => '\\\\',
                default => $character,
            };
        }

        return "'{$literal}'";
    }
}
