<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * The API operations of the installation, by operation ID (ADR 032):
 * "v<n>/<feature>.<operation>" for features and
 * "plugins/<plugin-id>/v<n>/<area>.<operation>" for plugins. An operation
 * is requested as POST /api/<operation ID>.
 */
final class OperationRegistry
{
    public const string PATH_PREFIX = '/api/';

    private const string OPERATION_ID = '#^(plugins/[a-z][a-z0-9-]*/)?v[1-9][0-9]*/[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*)+$#';

    /** @var array<string, \Closure(): OperationHandler> */
    private array $factories = [];

    /**
     * Registers an operation. The factory runs only when the operation is
     * requested, so a request builds only the controller it needs.
     *
     * @param \Closure(): OperationHandler $factory
     */
    public function register(string $operationId, \Closure $factory): void
    {
        if (1 !== preg_match(self::OPERATION_ID, $operationId)) {
            throw new \InvalidArgumentException(sprintf('Invalid operation ID "%s"; use "v<n>/<feature>.<operation>".', $operationId));
        }
        if (isset($this->factories[$operationId])) {
            throw new \LogicException(sprintf('The operation "%s" is registered twice.', $operationId));
        }
        $this->factories[$operationId] = $factory;
    }

    public function registerRoutes(ApiRoutes $routes): void
    {
        $routes->registerRoutes($this);
    }

    /**
     * @return list<string>
     */
    public function operationIds(): array
    {
        return array_keys($this->factories);
    }

    /**
     * Dispatches an API request: 405 for any method but POST, 404 for an
     * operation or version that does not exist.
     *
     * @throws HttpProblem from the handler
     */
    public function dispatch(Request $request): Response
    {
        if ('POST' !== $request->method) {
            return Problem::methodNotAllowed()->toResponse();
        }
        $operationId = self::operationId($request);
        $factory = null === $operationId ? null : ($this->factories[$operationId] ?? null);
        if (null === $factory) {
            return Problem::notFound()->toResponse();
        }

        return $factory()->handle($request);
    }

    /**
     * The operation ID in the request path, or null for a path outside
     * the API.
     */
    public static function operationId(Request $request): ?string
    {
        return str_starts_with($request->path, self::PATH_PREFIX) ? substr($request->path, strlen(self::PATH_PREFIX)) : null;
    }
}
