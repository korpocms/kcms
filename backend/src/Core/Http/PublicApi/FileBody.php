<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * The body of a file response (Response::file()): a range of a file on
 * disk, read when the response is sent, so the file never has to fit
 * into memory.
 */
final readonly class FileBody
{
    private const int CHUNK_BYTES = 65536;

    /**
     * @param int $offset the first byte to send
     * @param int $length the number of bytes to send
     */
    public function __construct(
        public string $path,
        public int $offset,
        public int $length,
    ) {}

    /**
     * Writes the range to the output in chunks and flushes each one to the
     * client. The headers are out by now, so a file that cannot be read
     * any more ends the body early; the client sees fewer bytes than
     * Content-Length promised.
     */
    public function send(): void
    {
        if ($this->length <= 0) {
            return;
        }
        $handle = @fopen($this->path, 'rb');
        if (false === $handle) {
            return;
        }

        try {
            if (0 !== fseek($handle, $this->offset)) {
                return;
            }
            $remaining = $this->length;
            while ($remaining > 0 && !feof($handle)) {
                $chunk = fread($handle, max(1, min(self::CHUNK_BYTES, $remaining)));
                if (false === $chunk || '' === $chunk) {
                    return;
                }
                $remaining -= strlen($chunk);
                echo $chunk;
                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();
            }
        } finally {
            fclose($handle);
        }
    }
}
