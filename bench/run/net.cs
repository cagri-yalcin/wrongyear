using System.Globalization;

string? line;
while ((line = Console.ReadLine()) != null)
{
    var f = line.Split('\t');
    var at = DateTime.Parse(f[2], CultureInfo.InvariantCulture);
    try { Console.WriteLine(at.ToString(f[3], CultureInfo.InvariantCulture)); } catch (FormatException) { Console.WriteLine("-"); }
}
