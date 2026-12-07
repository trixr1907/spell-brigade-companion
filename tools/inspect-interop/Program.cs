using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.Loader;
using System.Text;
using System.Text.RegularExpressions;

internal static class Program
{
    private const BindingFlags AllMembers =
        BindingFlags.Public | BindingFlags.NonPublic |
        BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

    // Aufruf:
    //   dotnet run --project tools/inspect-interop -- <interop-ordner> <dll-name> <typ-regex> [--names] [--out <datei>]
    // --names gibt nur die vollen Typnamen aus. Ohne --names folgen Felder, Properties und Methoden mit Signatur.
    private static int Main(string[] args)
    {
        if (args.Length < 3)
        {
            Console.Error.WriteLine("Aufruf: inspect-interop <interop-ordner> <dll-name> <typ-regex> [--names] [--out <datei>]");
            return 2;
        }

        var interopDir = Path.GetFullPath(args[0]);
        var dllPath = Path.Combine(interopDir, args[1]);
        if (!File.Exists(dllPath))
        {
            Console.Error.WriteLine("Nicht gefunden: " + dllPath);
            return 1;
        }

        var filter = new Regex(args[2], RegexOptions.CultureInvariant);
        var namesOnly = args.Contains("--names");
        var outIndex = Array.IndexOf(args, "--out");
        var outFile = outIndex >= 0 && outIndex + 1 < args.Length ? args[outIndex + 1] : null;

        // Abhängigkeiten (UnityEngine, Il2CppSystem, ...) kommen aus demselben Interop-Ordner.
        var context = new AssemblyLoadContext("interop-inspect", isCollectible: false);
        // Zusätzlich BepInEx/core (u. a. Il2CppInterop.Runtime) und BepInEx/unity-libs durchsuchen.
        var searchDirs = new[]
        {
            interopDir,
            Path.GetFullPath(Path.Combine(interopDir, "..", "core")),
            Path.GetFullPath(Path.Combine(interopDir, "..", "unity-libs")),
        };
        context.Resolving += (ctx, name) =>
        {
            foreach (var dir in searchDirs)
            {
                var candidate = Path.Combine(dir, name.Name + ".dll");
                if (File.Exists(candidate))
                {
                    return ctx.LoadFromAssemblyPath(candidate);
                }
            }
            return null;
        };

        var assembly = context.LoadFromAssemblyPath(dllPath);
        var types = LoadTypes(assembly);
        var selected = types
            .Where(t => filter.IsMatch(t.FullName ?? string.Empty))
            .OrderBy(t => t.FullName, StringComparer.Ordinal)
            .ToList();

        var sb = new StringBuilder();
        foreach (var type in selected)
        {
            if (namesOnly)
            {
                sb.AppendLine(type.FullName);
                continue;
            }
            AppendType(sb, type);
        }

        if (outFile != null)
        {
            File.WriteAllText(outFile, sb.ToString(), Encoding.UTF8);
        }
        else
        {
            Console.Write(sb.ToString());
        }

        Console.Error.WriteLine($"{types.Length} Typen in {args[1]}, {selected.Count} passend.");
        return 0;
    }

    private static Type[] LoadTypes(Assembly assembly)
    {
        try
        {
            return assembly.GetTypes();
        }
        catch (ReflectionTypeLoadException ex)
        {
            return ex.Types.Where(t => t != null).ToArray();
        }
    }

    private static void AppendType(StringBuilder sb, Type type)
    {
        var kind = type.IsEnum ? "enum" : type.IsInterface ? "interface" : type.IsValueType ? "struct" : "class";
        sb.AppendLine($"TYPE {kind} {type.FullName} : {type.BaseType?.FullName ?? "-"}");

        try
        {
            foreach (var field in type.GetFields(AllMembers))
            {
                if (field.IsLiteral)
                {
                    sb.AppendLine($"  CONST {field.FieldType.Name} {field.Name} = {field.GetRawConstantValue()}");
                    continue;
                }

                var modifier = field.IsStatic ? "static " : string.Empty;
                sb.AppendLine($"  FIELD {modifier}{field.FieldType.FullName} {field.Name}");
            }

            foreach (var property in type.GetProperties(AllMembers))
            {
                sb.AppendLine($"  PROP {property.PropertyType.FullName} {property.Name} get={property.CanRead} set={property.CanWrite}");
            }

            foreach (var method in type.GetMethods(AllMembers))
            {
                if (method.Name.StartsWith("<", StringComparison.Ordinal))
                {
                    continue;
                }

                var modifier = method.IsStatic ? "static " : string.Empty;
                var parameters = string.Join(", ", method.GetParameters().Select(p => $"{p.ParameterType.FullName} {p.Name}"));
                sb.AppendLine($"  METHOD {modifier}{method.ReturnType.FullName} {method.Name}({parameters})");
            }
        }
        catch (Exception ex)
        {
            sb.AppendLine($"  !! Mitglieder nicht lesbar: {ex.GetType().Name}: {ex.Message}");
        }

        sb.AppendLine();
    }
}