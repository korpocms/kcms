<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess;

use Kcms\Features\Association\Domain\Model\Favicon;
use Kcms\Features\Association\Domain\Ports\DeleteFaviconFailure;
use Kcms\Features\Association\Domain\Ports\FaviconFiles;
use Kcms\Features\Association\Domain\Ports\FindFaviconFailure;
use Kcms\Features\Association\Domain\Ports\WriteFaviconFailure;
use Psr\Log\LoggerInterface;

/**
 * The favicon as favicon.png in the feature's directory of persistent
 * storage (ADR 019). A failed file operation is logged here.
 */
final readonly class StoredFaviconFiles implements FaviconFiles
{
    private const string FILE = 'favicon.png';

    /** The longest side in pixels, as the app prepares it. */
    private const int MAX_SIDE = 256;

    private const int MAX_BYTES = 200 * 1024;

    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function find(): Favicon|FindFaviconFailure
    {
        $path = $this->directory.'/'.self::FILE;
        if (!is_file($path)) {
            return FindFaviconFailure::NotSet;
        }
        $hash = @hash_file('sha256', $path);
        if (false === $hash) {
            $this->logger->error('Favicon not read');

            return FindFaviconFailure::StorageFailed;
        }

        return new Favicon($path, $hash);
    }

    #[\NoDiscard]
    public function write(string $sourcePath): Favicon|WriteFaviconFailure
    {
        $refused = $this->check($sourcePath);
        if (null !== $refused) {
            return $refused;
        }
        $hash = @hash_file('sha256', $sourcePath);
        if (false === $hash) {
            $this->logger->error('Uploaded favicon not read');

            return WriteFaviconFailure::StorageFailed;
        }
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0o770, true) && !is_dir($this->directory)) {
            $this->logger->error('Favicon directory not created');

            return WriteFaviconFailure::StorageFailed;
        }
        // Moved next to the target first and renamed over it, so a reader
        // sees the old or the new favicon, never a part. The upload may lie
        // on another file system, where PHP copies instead of renaming.
        $target = $this->directory.'/'.self::FILE;
        $partial = $target.'.part';
        if (!@rename($sourcePath, $partial) || !@rename($partial, $target)) {
            @unlink($partial);
            $this->logger->error('Favicon not stored');

            return WriteFaviconFailure::StorageFailed;
        }

        return new Favicon($target, $hash);
    }

    #[\NoDiscard]
    public function delete(): ?DeleteFaviconFailure
    {
        $path = $this->directory.'/'.self::FILE;
        if (is_file($path) && !@unlink($path)) {
            $this->logger->error('Favicon not removed');

            return DeleteFaviconFailure::StorageFailed;
        }

        return null;
    }

    /**
     * Why the file is no favicon, or null if it is one. The type and the
     * size in pixels come from the signature and the header of the PNG,
     * which PHP reads without gd.
     */
    #[\NoDiscard]
    private function check(string $sourcePath): ?WriteFaviconFailure
    {
        $bytes = @filesize($sourcePath);
        if (false === $bytes) {
            $this->logger->error('Uploaded favicon not read');

            return WriteFaviconFailure::StorageFailed;
        }
        if ($bytes > self::MAX_BYTES) {
            return WriteFaviconFailure::TooManyBytes;
        }
        $image = @getimagesize($sourcePath);
        if (false === $image || IMAGETYPE_PNG !== $image[2] || $image[0] < 1 || $image[1] < 1) {
            return WriteFaviconFailure::NotPng;
        }

        return match (true) {
            $image[0] !== $image[1] => WriteFaviconFailure::NotSquare,
            $image[0] > self::MAX_SIDE => WriteFaviconFailure::TooManyPixels,
            default => null,
        };
    }
}
