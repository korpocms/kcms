<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * The spec or the source layout does not allow generating code. The
 * message names the spec location or file at fault.
 */
final class GenerationFailed extends \RuntimeException {}
