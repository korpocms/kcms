<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Packages\Domain\Extensions\PluginNavigationEntry;
use Kcms\PluginApi\PluginRequest;
use Kcms\PluginApi\Registrar;

/**
 * Records and checks the contributions of one plugin while it registers
 * (ADR 011). Permission names carry the plugin ID as prefix (ADR 027),
 * operations follow the RPC conventions (ADR 032), and navigation paths
 * lie below the plugin's app routes. Invalid contributions throw, which
 * marks the plugin failed.
 */
final class PluginRegistrar implements Registrar
{
    private const string OPERATION = '#^v[1-9][0-9]*/[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*)+$#D';

    private const string ACTION = '/^[a-z][A-Za-z0-9-]*(\.[a-z][A-Za-z0-9-]*)*$/D';

    private const string PATH_SEGMENTS = '#^(/[A-Za-z0-9_~-][A-Za-z0-9._~-]*)*$#D';

    private const int MAX_PERMISSION_LENGTH = 128;

    private const int MAX_LABEL_LENGTH = 100;

    /** @var array<string, array{?string, \Closure(PluginRequest): mixed}> handler and permission name by operation */
    private array $operations = [];

    /** @var array<string, PluginPermission> */
    private array $permissions = [];

    /** @var list<PluginNavigationEntry> */
    private array $navigation = [];

    public function __construct(private readonly string $pluginId) {}

    public function apiOperation(string $operation, ?string $permission, callable $handler): void
    {
        if (1 !== preg_match(self::OPERATION, $operation)) {
            throw new \InvalidArgumentException(sprintf('Invalid operation "%s"; use "v<n>/<area>.<operation>".', $operation));
        }
        if (isset($this->operations[$operation])) {
            throw new \InvalidArgumentException(sprintf('The operation "%s" is registered twice.', $operation));
        }
        $this->operations[$operation] = [$permission, $handler(...)];
    }

    public function permission(string $name, string $label, string $description, bool $visitorGrantable = false): void
    {
        $prefix = $this->pluginId.'.';
        if (!str_starts_with($name, $prefix) || 1 !== preg_match(self::ACTION, substr($name, strlen($prefix))) || strlen($name) > self::MAX_PERMISSION_LENGTH) {
            throw new \InvalidArgumentException(sprintf('Invalid permission "%s"; use "%s<action>" (ADR 027).', $name, $prefix));
        }
        if (isset($this->permissions[$name])) {
            throw new \InvalidArgumentException(sprintf('The permission "%s" is declared twice.', $name));
        }
        $this->permissions[$name] = new PluginPermission($name, self::label($label), $description, $visitorGrantable);
    }

    public function navigation(string $label, string $path, ?string $permission = null): void
    {
        $root = '/plugins/'.$this->pluginId;
        if (!str_starts_with($path, $root) || 1 !== preg_match(self::PATH_SEGMENTS, substr($path, strlen($root)))) {
            throw new \InvalidArgumentException(sprintf('Invalid navigation path "%s"; it must lie below %s.', $path, $root));
        }
        $this->navigation[] = new PluginNavigationEntry(self::label($label), $path, $permission);
    }

    /**
     * The checked contributions. Every permission an operation or a
     * navigation entry names must be one the plugin declared.
     *
     * @throws \InvalidArgumentException
     */
    public function contributions(Security $security): PluginContributions
    {
        $operationList = [];
        foreach ($this->operations as $operation => [$permission, $handler]) {
            $operationList[] = new PluginOperation('plugins/'.$this->pluginId.'/'.$operation, $this->pluginId, $this->declared($permission), $handler, $security);
        }
        foreach ($this->navigation as $entry) {
            $this->declared($entry->permission);
        }

        return new PluginContributions($operationList, array_values($this->permissions), $this->navigation);
    }

    /**
     * @throws \InvalidArgumentException
     */
    private function declared(?string $permission): ?PluginPermission
    {
        if (null === $permission) {
            return null;
        }

        return $this->permissions[$permission] ?? throw new \InvalidArgumentException(sprintf('The permission "%s" is not declared by the plugin.', $permission));
    }

    /**
     * @throws \InvalidArgumentException
     */
    private static function label(string $label): string
    {
        $label = trim($label);
        if ('' === $label || mb_strlen($label) > self::MAX_LABEL_LENGTH || 1 === preg_match('/[\x00-\x1f\x7f]/', $label)) {
            throw new \InvalidArgumentException('A label must be one line of 1 to 100 characters.');
        }

        return $label;
    }
}
