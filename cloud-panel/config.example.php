<?php
// Shape of the live config.php (created by the installer). The real file holds
// the app key and database password: it stays on the server only, never in git.
return [
    'app_key' => 'CHANGE_ME',
    'debug'   => false,
    'db' => [
        'driver'   => 'mysql',
        'host'     => 'localhost',
        'port'     => 3306,
        'database' => 'CHANGE_ME',
        'username' => 'CHANGE_ME',
        'password' => 'CHANGE_ME',
    ],
];
