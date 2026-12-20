<?php

declare(strict_types=1);

// A front controller that forgets the bootstrap: the URL stream wrappers stay
// registered. It exits like a real controller may.
echo 'Hello';

exit(0);
