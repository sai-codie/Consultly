<?php
// Use the existing environment-specific configuration; never put hosting credentials in Git.
function consultly_db(): mysqli {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    $paths = [__DIR__ . '/db.php', __DIR__ . '/../api/db.php'];
    foreach ($paths as $path) {
        if (is_file($path)) {
            ob_start();
            try { require $path; } finally { ob_end_clean(); }
            if (isset($conn) && $conn instanceof mysqli) {
                $conn->set_charset('utf8mb4');
                return $conn;
            }
        }
    }
    throw new RuntimeException('Database configuration is missing.');
}
