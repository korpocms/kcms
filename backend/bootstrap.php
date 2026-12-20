<?php

declare(strict_types=1);

// First statement of every front controller (ADR 024, ARCH-12). Filesystem
// functions accept URLs, which static analysis cannot detect, so the URL
// stream wrappers are removed before any application code runs. Outgoing
// requests go only through the core networking module.
foreach (array_intersect(['http', 'https', 'ftp', 'ftps'], stream_get_wrappers()) as $kcmsUrlWrapper) {
    stream_wrapper_unregister($kcmsUrlWrapper);
}
unset($kcmsUrlWrapper);
