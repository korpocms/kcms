<?php

declare(strict_types=1);

namespace KcmsPlugin\Example;

use Kcms\PluginApi\Plugin;
use Kcms\PluginApi\PluginContext;
use Kcms\PluginApi\PluginRequest;
use Kcms\PluginApi\Registrar;

/**
 * The entry class of the example plugin. It only records its
 * contributions; the notes are created when an operation runs.
 */
final class ExamplePlugin implements Plugin
{
    public const string READ = 'example.notes.read';

    public const string WRITE = 'example.notes.write';

    public function register(Registrar $registrar, PluginContext $context): void
    {
        $registrar->permission(self::READ, 'Read notes', 'See the notes of the example plugin.');
        $registrar->permission(self::WRITE, 'Write notes', 'Add notes to the example plugin.');

        $registrar->apiOperation('v1/notes.list', self::READ, static fn (PluginRequest $request): array => new Notes($context)->list($request));
        $registrar->apiOperation('v1/notes.add', self::WRITE, static fn (PluginRequest $request): array => new Notes($context)->add($request));

        $registrar->navigation('Notes', '/plugins/example', self::READ);
    }
}
