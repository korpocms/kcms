<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * The API operations of the installation, by operation ID (ADR 032):
 * "v<n>/<feature>.<operation>". An operation is requested as
 * POST /api/<operation ID>. Its body is JSON; only an operation registered
 * as an upload takes multipart/form-data instead, and only that.
 */
final class OperationRegistry
{
    public const string PATH_PREFIX = '/api/';

    private const string OPERATION_ID = '#^v[1-9][0-9]*/[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*)+$#';

    /** @var array<string, \Closure(): OperationHandler> */
    private array $factories = [];

    /** @var array<string, true> */
    private array $uploads = [];

    /** @var array<string, Budget> */
    private array $budgets = [];

    /**
     * Registers an operation. The factory runs only when the operation is
     * requested, so a request builds only the controller it needs.
     *
     * @param \Closure(): OperationHandler $factory
     * @param bool                         $upload  whether the operation receives a file: it is then sent as
     *                                              multipart/form-data and reads its data with Request::multipartJson()
     *                                              and Request::uploadedFile(); every other operation refuses that type
     * @param null|Budget                  $budget  the p95 the operation should stay within (ADR 045); the default if null
     */
    public function register(string $operationId, \Closure $factory, bool $upload = false, ?Budget $budget = null): void
    {
        if (1 !== preg_match(self::OPERATION_ID, $operationId)) {
            throw new Unrecoverable(sprintf('Operation IDs have the form "v<n>/<feature>.<operation>", but "%s" does not.', $operationId));
        }
        if (isset($this->factories[$operationId])) {
            throw new Unrecoverable(sprintf('Each operation is registered once, but "%s" is registered twice.', $operationId));
        }
        $this->factories[$operationId] = $factory;
        if ($upload) {
            $this->uploads[$operationId] = true;
        }
        $this->budgets[$operationId] = $budget ?? Budget::default();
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
     * @return list<string>
     */
    public function uploadOperationIds(): array
    {
        return array_keys($this->uploads);
    }

    /**
     * The budget of an operation (ADR 045); the default for an operation
     * that is not registered.
     */
    public function budget(string $operationId): Budget
    {
        return $this->budgets[$operationId] ?? Budget::default();
    }

    /**
     * The budget of every registered operation, by operation ID.
     *
     * @return array<string, Budget>
     */
    public function budgets(): array
    {
        return $this->budgets;
    }

    /**
     * Dispatches an API request: 405 for any method but POST, 404 for an
     * operation or version that does not exist, 415 for a multipart
     * request to an operation that is no upload and for any other request
     * to an upload.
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
        $upload = isset($this->uploads[$operationId]);
        if ($request->isMultipart() !== $upload) {
            return Problem::unsupportedMediaType($upload ? 'multipart/form-data' : 'application/json')->toResponse();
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
