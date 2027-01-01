#include <stdio.h>
#include <string.h>
#include <time.h>

int main(void) {
  char line[1024], out[4096];
  while (fgets(line, sizeof line, stdin)) {
    line[strcspn(line, "\n")] = 0;
    char *at = strchr(strchr(line, '\t') + 1, '\t') + 1, *pattern = strchr(at, '\t') + 1;
    struct tm t = {0};
    sscanf(at, "%d-%d-%dT%d:%d:%d", &t.tm_year, &t.tm_mon, &t.tm_mday, &t.tm_hour, &t.tm_min, &t.tm_sec);
    t.tm_year -= 1900;
    t.tm_mon -= 1;
    timegm(&t); /* works out the day of the week and of the year */
    size_t n = strftime(out, sizeof out, pattern, &t);
    for (size_t i = 0; i < n; i++) if (out[i] == '\n') out[i] = '|'; else if (out[i] == '\t') out[i] = '~';
    printf("%.*s\n", (int)n, out);
  }
}
