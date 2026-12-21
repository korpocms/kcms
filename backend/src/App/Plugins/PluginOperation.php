<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\PluginApi\PluginError;
use Kcms\PluginApi\PluginRequest;

/**
 * An API operation a plugin registered (ADR 011). It checks the declared
 * permission before the plugin's handler runs, like a facade does.
 */
final readonly class PluginOperation
{
    /**
     * @param string                         $operationId "plugins/<plugin-id>/v<n>/<area>.<operation>" (ADR 032)
     * @param \Closure(PluginRequest): mixed $handler     the plugin's handler; its result is checked, because plugin code is not
     */
    public function __construct(
        public string $operationId,
        public string $pluginId,
        private ?PluginPermission $permission,
        private \Closure $handler,
        private Security $security,
    ) {}

    /**
     * Runs the plugin's handler with the request body.
     *
     * @param array<string, mixed> $body
     *
     * @return array<string, mixed> the JSON object of the response
     *
     * @throws AuthorizationFailed       if the caller lacks the operation's permission
     * @throws PluginError               for an error response the plugin chose
     * @throws \UnexpectedValueException if the handler returns no JSON object
     */
    public function invoke(array $body): array
    {
        if (null !== $this->permission) {
            $this->security->require($this->permission);
        }
        $result = ($this->handler)(new PluginRequest($body, $this->security->principal()->user?->value));
        if (!is_array($result) || (array_is_list($result) && [] !== $result)) {
            throw new \UnexpectedValueException(sprintf('The plugin operation %s returned no JSON object.', $this->operationId));
        }
        $object = [];
        foreach ($result as $key => $value) {
            $object[(string) $key] = $value;
        }

        return $object;
    }
}
