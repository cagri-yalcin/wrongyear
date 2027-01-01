import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Lines: java or simple, the region, the moment and the pattern, with tabs between them. */
public class Dates {
  public static void main(String[] args) throws Exception {
    var out = new StringBuilder();
    for (String line : new String(System.in.readAllBytes(), StandardCharsets.UTF_8).split("\n")) {
      String[] f = line.split("\t", -1);
      var at = LocalDateTime.parse(f[2]);
      var where = Locale.forLanguageTag(f[1].equals("TR") ? "en-US-u-rg-trzzzz" : f[1].equals("ISO") ? "en-US-u-rg-dezzzz" : "en-US");
      String said;
      try {
        if (f[0].equals("java")) said = DateTimeFormatter.ofPattern(f[3], where).format(at);
        else {
          var s = new SimpleDateFormat(f[3], where);
          s.setTimeZone(TimeZone.getTimeZone("UTC"));
          said = s.format(Date.from(at.toInstant(ZoneOffset.UTC)));
        }
      } catch (IllegalArgumentException | DateTimeException e) { said = "-"; }
      out.append(said).append('\n');
    }
    System.out.write(out.toString().getBytes(StandardCharsets.UTF_8));
    System.out.flush();
  }
}
