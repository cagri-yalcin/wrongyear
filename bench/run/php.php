<?php
foreach (array_slice(explode("\n", stream_get_contents(STDIN)), 0, -1) as $line) {
    [, , $at, $pattern] = explode("\t", $line);
    echo (new DateTimeImmutable($at, new DateTimeZone("UTC")))->format($pattern), "\n";
}
